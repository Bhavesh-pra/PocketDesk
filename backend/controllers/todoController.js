const Todo = require("../models/todo");
const { scheduleReminder, cancelReminder } = require("../services/reminderService");

const errorResponse = (res, status, message) => {
  return res.status(status).json({ error: message });
};

// ── CREATE ────────────────────────────────────────────────────────────────────

const createTodo = async (req, res) => {
  try {
    const { scheduledTime, priority } = req.body;
    const text = req.body.title || req.body.text;

    if (!text || !scheduledTime) {
      return errorResponse(res, 400, "Text and scheduled time are required");
    }

    const todo = await Todo.create({
      userId: req.userId,
      text,
      scheduledTime,
      priority: priority || "medium",
    });

    // Schedule reminder — surface Redis errors to the caller so reminders are
    // never silently lost.
    const reminderResult = await scheduleReminder(todo._id, scheduledTime).catch(() => ({
      scheduled: false,
      reason: "redis_unavailable",
    }));

    if (!reminderResult.scheduled && reminderResult.reason === "redis_unavailable") {
      // Roll back the todo to keep MongoDB and BullMQ in sync
      await Todo.findByIdAndDelete(todo._id);
      return errorResponse(
        res,
        503,
        "Reminder queue is unavailable. Todo was not saved. Please try again later."
      );
    }

    res.status(201).json({
      ...todo.toObject(),
      reminderScheduled: reminderResult.scheduled,
    });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Failed to create todo");
  }
};

// ── LIST ──────────────────────────────────────────────────────────────────────

const getTodos = async (req, res) => {
  try {
    const todos = await Todo.find({ userId: req.userId }).sort({ scheduledTime: 1 });
    res.json(todos);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Failed to fetch todos");
  }
};

// ── UPDATE (reschedule) ───────────────────────────────────────────────────────

const updateTodo = async (req, res) => {
  try {
    const { scheduledTime, priority } = req.body;
    const text = req.body.title || req.body.text;

    const todo = await Todo.findOne({ _id: req.params.id, userId: req.userId });
    if (!todo) return errorResponse(res, 404, "Todo not found");

    const before = {
      text: todo.text,
      priority: todo.priority,
      scheduledTime: todo.scheduledTime,
      notified: todo.notified,
      notificationError: todo.notificationError,
      notificationFailedAt: todo.notificationFailedAt,
    };
    // Apply updates
    if (text) todo.text = text;
    if (priority) todo.priority = priority;

    const timeChanged =
      scheduledTime && new Date(scheduledTime).getTime() !== new Date(todo.scheduledTime).getTime();

    if (timeChanged) {
      todo.scheduledTime = scheduledTime;
      // Reset notification state on reschedule
      todo.notified = false;
      todo.notificationFailedAt = null;
      todo.notificationError = null;
    }

    await todo.save();

    if (timeChanged && !todo.completed) {
      const reminderResult = await scheduleReminder(todo._id, scheduledTime).catch(() => ({
        reason: "redis_unavailable",
      }));
      if (reminderResult.reason === "redis_unavailable") {
        Object.assign(todo, before);
        await todo.save();
        if (!before.notified) await scheduleReminder(todo._id, before.scheduledTime).catch(() => {});
        return errorResponse(res, 503, "Reminder queue unavailable. Schedule change rolled back.");
      }
      return res.json({ ...todo.toObject(), reminderScheduled: reminderResult.scheduled });
    }

    res.json(todo);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Failed to update todo");
  }
};

// ── TOGGLE COMPLETION ─────────────────────────────────────────────────────────

const toggleTodo = async (req, res) => {
  try {
    const todo = await Todo.findOne({ _id: req.params.id, userId: req.userId });

    if (!todo) return errorResponse(res, 404, "Todo not found");

    todo.completed = !todo.completed;
    await todo.save();

    try {
      if (todo.completed) await cancelReminder(todo._id);
      else if (!todo.notified && todo.scheduledTime) {
        const result = await scheduleReminder(todo._id, todo.scheduledTime);
        if (result.reason === "redis_unavailable") throw new Error("Unavailable");
      }
    } catch {
      todo.completed = !todo.completed;
      await todo.save();
      return errorResponse(res, 503, "Reminder queue unavailable. Change rolled back.");
    }

    res.json(todo);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Toggle failed");
  }
};

// ── DELETE ────────────────────────────────────────────────────────────────────

const deleteTodo = async (req, res) => {
  try {
    const result = await Todo.deleteOne({ _id: req.params.id, userId: req.userId });

    if (result.deletedCount === 0) {
      return errorResponse(res, 404, "Todo not found");
    }

    // Cancel the pending reminder job
    // The worker checks MongoDB before sending, so a stale job cannot deliver.
    await cancelReminder(req.params.id).catch(() =>
      console.warn(JSON.stringify({ event: "reminder.cancel_failed", requestId: req.requestId }))
    );

    res.json({ message: "Todo deleted" });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    errorResponse(res, 500, "Delete failed");
  }
};

module.exports = {
  createTodo,
  getTodos,
  updateTodo,
  toggleTodo,
  deleteTodo,
};

const reminderQueue = require("../queues/reminderQueue");

const REMINDER_LEAD_MS = 60 * 60 * 1000;
const jobIdForTodo = (id) => "reminder-" + id;

async function cancelReminder(todoId) {
  const job = await reminderQueue?.getJob(jobIdForTodo(todoId));
  if (job && (await job.getState()) !== "active") await job.remove();
}

async function scheduleReminder(todoId, scheduledTime) {
  const time = scheduledTime == null ? NaN : new Date(scheduledTime).getTime();
  if (!Number.isFinite(time)) throw new RangeError("Invalid scheduled time");
  if (!reminderQueue) return { scheduled: false, reason: "redis_unavailable" };
  const jobId = jobIdForTodo(todoId);
  const existing = await reminderQueue.getJob(jobId);
  if (existing) {
    if ((await existing.getState()) === "active") throw new Error("Reminder is being delivered");
    await existing.remove();
  }
  const remaining = time - Date.now();
  if (remaining <= 0) return { scheduled: false, reason: "time_in_past" };
  // Future tasks already within the lead window receive a reminder now.
  await reminderQueue.add(
    "send-reminder",
    { todoId: String(todoId), scheduledTime: time },
    {
      jobId,
      delay: Math.max(0, remaining - REMINDER_LEAD_MS),
    }
  );
  return { scheduled: true, jobId };
}

const reconcileReminders = async () => {
  if (!reminderQueue) {
    return { checked: 0, recreated: 0, skipped: 0, errors: 0, reason: "redis_unavailable" };
  }

  const Todo = require("../models/todo");
  const cutoff = new Date();

  // Todos that still need a future reminder
  const todos = await Todo.find({
    scheduledTime: { $gt: cutoff },
    completed: false,
    notified: false,
  }).lean();

  let recreated = 0;
  let skipped = 0;
  let errors = 0;

  for (const todo of todos) {
    try {
      const jobId = jobIdForTodo(todo._id);
      const existingJob = await reminderQueue.getJob(jobId);

      if (existingJob) {
        const state = await existingJob.getState();
        const sameTime =
          !existingJob.data?.scheduledTime ||
          existingJob.data.scheduledTime === +new Date(todo.scheduledTime);
        if (state === "active" || (sameTime && ["failed", "delayed", "waiting"].includes(state))) {
          skipped++;
          continue;
        }
        // scheduleReminder replaces completed or stale jobs.
      }

      const result = await scheduleReminder(todo._id, todo.scheduledTime);
      if (result.scheduled) {
        recreated++;
        console.log(
          JSON.stringify({
            event: "reconcile.recreated",
            todoId: String(todo._id),
            jobId: result.jobId,
          })
        );
      } else {
        skipped++;
      }
    } catch (err) {
      errors++;
      console.error(
        JSON.stringify({
          event: "reconcile.error",
          todoId: String(todo._id),
          error: String(err?.message || err).slice(0, 300),
        })
      );
    }
  }

  const summary = { checked: todos.length, recreated, skipped, errors };
  console.log(JSON.stringify({ event: "reconcile.done", ...summary }));
  return summary;
};

module.exports = {
  scheduleReminder,
  cancelReminder,
  reconcileReminders,
  jobIdForTodo,
  REMINDER_LEAD_MS,
};

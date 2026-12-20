console.log("[STARTUP] reminderWorker.js loading");
const { Worker, UnrecoverableError } = require("bullmq");
const { createRedisConnection } = require("../config/redis");
const { workerOptions } = require("../config/queue");

const redis = createRedisConnection("worker:reminder-queue");
let worker = null;

if (!redis) {
  console.log("[REDIS] reminderWorker disabled — REDIS_URL not set.");
} else {
  const Todo = require("../models/todo");
  const User = require("../models/user");
  const { sendReminderEmail } = require("../services/emailService");

  const maskEmail = (email) => {
    if (!email || typeof email !== "string" || !email.includes("@")) return "***";
    const [local, domain] = email.split("@");
    const maskedLocal = local.length > 2 ? `${local[0]}***${local[local.length - 1]}` : `${local[0]}***`;
    return `${maskedLocal}@${domain}`;
  };

  worker = new Worker(
    "reminder-queue",
    async (job) => {
      const startTime = Date.now();
      const { todoId } = job.data;
      const attemptNumber = job.attemptsMade + 1;

      const logCtx = {
        queue: "reminder-queue",
        jobId: job.id,
        todoId,
        attempt: attemptNumber,
      };

      console.log(
        JSON.stringify({ event: "reminder.processing", ...logCtx, stage: "processing_started" })
      );

      // ── Atomic claim ──────────────────────────────────────────────────────
      // Use findOneAndUpdate to atomically flip notified=true only if the todo
      // is still eligible. This prevents duplicate delivery even if BullMQ
      // runs the same job twice (worker restart / at-least-once delivery).
      //
      // We set notified=true here to "claim" the slot. If email send fails
      // we will clear the flag so BullMQ can retry.
      const todo = await Todo.findOneAndUpdate(
        {
          _id: todoId,
          ...(job.data.scheduledTime ? { scheduledTime: new Date(job.data.scheduledTime) } : {}),
          completed: false,
          notified: false,
        },
        {
          $set: { notified: true, notificationFailedAt: null, notificationError: null },
        },
        { new: true }
      );

      if (!todo) {
        // Either todo was deleted, completed, or already notified — all safe to skip.
        const existing = await Todo.findById(todoId).select("completed notified").lean();

        if (!existing) {
          console.log(JSON.stringify({ event: "reminder.skip", reason: "todo_deleted", ...logCtx }));
        } else if (existing.completed) {
          console.log(JSON.stringify({ event: "reminder.skip", reason: "todo_completed", ...logCtx }));
        } else if (existing.notified) {
          console.log(JSON.stringify({ event: "reminder.skip", reason: "already_notified", ...logCtx }));
        }
        return; // Not an error — job succeeds silently
      }

      try {
        const user = await User.findById(todo.userId).select("email").lean();
        if (!user) throw new UnrecoverableError("User not found — permanent failure");
        await sendReminderEmail(user.email, todo.text, todo.scheduledTime);
        const durationMs = Date.now() - startTime;
        console.log(
          JSON.stringify({
            event: "reminder.sent",
            ...logCtx,
            to: maskEmail(user.email),
            stage: "email_sent",
            durationMs,
          })
        );
      } catch (emailErr) {
        const durationMs = Date.now() - startTime;
        // Roll back the claim so the job can be retried
        await Todo.updateOne(
          { _id: todoId, scheduledTime: todo.scheduledTime, notified: true },
          {
            $set: {
              notified: false,
              notificationFailedAt: new Date(),
              notificationError:
                emailErr instanceof UnrecoverableError
                  ? "user_not_found"
                  : String(emailErr?.message || emailErr).slice(0, 500),
            },
          }
        );

        if (emailErr instanceof UnrecoverableError) throw emailErr;
        if (emailErr.permanent) {
          // Permanent failure — do not retry; rethrow so BullMQ moves to failed
          console.error(
            JSON.stringify({
              event: "reminder.permanent_failure",
              ...logCtx,
              stage: "failed_permanent",
              durationMs,
              error: emailErr.name,
            })
          );
          throw new UnrecoverableError(emailErr.message);
        }

        // Transient failure — rethrow so BullMQ retries with backoff
        console.warn(
          JSON.stringify({
            event: "reminder.transient_failure",
            ...logCtx,
            stage: "failed_transient",
            durationMs,
            error: emailErr?.name,
          })
        );
        throw emailErr;
      }
    },
    { connection: redis, ...workerOptions }
  );

  worker.on("completed", (job) =>
    console.log(
      JSON.stringify({
        event: "queue.job.completed",
        queue: "reminder-queue",
        jobId: job.id,
        todoId: job.data?.todoId,
      })
    )
  );

  worker.on("failed", (job, error) =>
    console.error(
      JSON.stringify({
        event: "queue.job.failed",
        queue: "reminder-queue",
        jobId: job?.id,
        todoId: job?.data?.todoId,
        attempt: job?.attemptsMade,
        error: error?.name,
      })
    )
  );

  worker.on("error", (error) =>
    console.error(
      JSON.stringify({
        event: "queue.worker.error",
        queue: "reminder-queue",
        error: error?.name,
      })
    )
  );

  console.log("🔥 Reminder worker running");
}

module.exports = worker;

/**
 * tests/reminderService.test.js
 *
 * Unit tests for the centralized reminder scheduling service.
 * All external dependencies (BullMQ queue, MongoDB) are mocked.
 *
 * Strategy: use manual module re-requires with jest.isolateModules() to get
 * a fresh module instance for each test group without hitting jest.resetModules
 * ordering issues.
 */

// ── Helpers ───────────────────────────────────────────────────────────────────

const FUTURE_TIME = () => new Date(Date.now() + 5 * 60 * 60 * 1000); // +5h
const SOON_TIME = () => new Date(Date.now() + 30 * 60 * 1000); // +30min (reminder past)
const TODO_ID = "507f1f77bcf86cd799439011";

// Build an isolated reminderService with a given mock queue
const buildService = (mockQueue) => {
  let svc;
  jest.isolateModules(() => {
    jest.doMock("../queues/reminderQueue", () => mockQueue);
    jest.doMock("../models/todo", () => ({ find: jest.fn() }));
    svc = require("../services/reminderService");
  });
  return svc;
};

// ── scheduleReminder ──────────────────────────────────────────────────────────

describe("scheduleReminder", () => {
  it("schedules a job with a stable job ID when delay > 0", async () => {
    const mockQueue = {
      add: jest.fn().mockResolvedValue({ id: "job-123" }),
      getJob: jest.fn().mockResolvedValue(null),
    };
    const svc = buildService(mockQueue);

    const result = await svc.scheduleReminder(TODO_ID, FUTURE_TIME());

    expect(result.scheduled).toBe(true);
    expect(result.jobId).toBe(`reminder-${TODO_ID}`);
    expect(mockQueue.add).toHaveBeenCalledWith(
      "send-reminder",
      { todoId: TODO_ID, scheduledTime: expect.any(Number) },
      expect.objectContaining({ jobId: `reminder-${TODO_ID}`, delay: expect.any(Number) })
    );
  });

  it("does not schedule when scheduledTime is in the past (delay ≤ 0)", async () => {
    const mockQueue = {
      add: jest.fn(),
      getJob: jest.fn().mockResolvedValue(null),
    };
    const svc = buildService(mockQueue);
    const pastTime = new Date(Date.now() - 60_000);

    const result = await svc.scheduleReminder(TODO_ID, pastTime);

    expect(result.scheduled).toBe(false);
    expect(result.reason).toBe("time_in_past");
    expect(mockQueue.add).not.toHaveBeenCalled();
  });

  it("schedules immediately when a future task is less than 1h away", async () => {
    const mockQueue = { add: jest.fn(), getJob: jest.fn().mockResolvedValue(null) };
    const svc = buildService(mockQueue);

    const result = await svc.scheduleReminder(TODO_ID, SOON_TIME());

    expect(result.scheduled).toBe(true);
    expect(mockQueue.add.mock.calls[0][2].delay).toBe(0);
  });

  it("cancels the old reminder when moved into the past", async () => {
    const old = { getState: async () => "delayed", remove: jest.fn() };
    const queue = { getJob: async () => old, add: jest.fn() };
    const svc = buildService(queue);
    await svc.scheduleReminder(TODO_ID, new Date(0));
    expect(old.remove).toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
    await expect(svc.scheduleReminder(TODO_ID, "invalid")).rejects.toThrow(RangeError);
  });

  it("returns redis_unavailable when queue is null", async () => {
    const svc = buildService(null);

    const result = await svc.scheduleReminder(TODO_ID, FUTURE_TIME());

    expect(result.scheduled).toBe(false);
    expect(result.reason).toBe("redis_unavailable");
  });

  it("removes existing delayed job before adding new one (reschedule scenario)", async () => {
    const mockExistingJob = {
      getState: jest.fn().mockResolvedValue("delayed"),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const mockQueue = {
      add: jest.fn().mockResolvedValue({ id: "job-456" }),
      getJob: jest.fn().mockResolvedValue(mockExistingJob),
    };
    const svc = buildService(mockQueue);

    await svc.scheduleReminder(TODO_ID, FUTURE_TIME());

    expect(mockExistingJob.remove).toHaveBeenCalledTimes(1);
    expect(mockQueue.add).toHaveBeenCalledTimes(1);
  });

  it("uses the same stable job ID on repeated calls (deduplication key)", async () => {
    const mockQueue = {
      add: jest.fn().mockResolvedValue({ id: "job-789" }),
      getJob: jest.fn().mockResolvedValue(null),
    };
    const svc = buildService(mockQueue);

    await svc.scheduleReminder(TODO_ID, FUTURE_TIME());
    await svc.scheduleReminder(TODO_ID, FUTURE_TIME());

    const calls = mockQueue.add.mock.calls;
    expect(calls[0][2].jobId).toBe(`reminder-${TODO_ID}`);
    expect(calls[1][2].jobId).toBe(`reminder-${TODO_ID}`);
  });
});

// ── cancelReminder ────────────────────────────────────────────────────────────

describe("cancelReminder", () => {
  it("removes a delayed job by todoId", async () => {
    const mockJob = {
      getState: jest.fn().mockResolvedValue("delayed"),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const mockQueue = { add: jest.fn(), getJob: jest.fn().mockResolvedValue(mockJob) };
    const svc = buildService(mockQueue);

    await svc.cancelReminder(TODO_ID);

    expect(mockJob.remove).toHaveBeenCalledTimes(1);
  });

  it("is a no-op when the job does not exist", async () => {
    const mockQueue = { add: jest.fn(), getJob: jest.fn().mockResolvedValue(null) };
    const svc = buildService(mockQueue);

    await expect(svc.cancelReminder(TODO_ID)).resolves.toBeUndefined();
  });

  it("is a no-op when Redis is unavailable", async () => {
    const svc = buildService(null);
    await expect(svc.cancelReminder(TODO_ID)).resolves.toBeUndefined();
  });

  it("does not remove an active job (being processed)", async () => {
    const mockJob = {
      getState: jest.fn().mockResolvedValue("active"),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    const mockQueue = { add: jest.fn(), getJob: jest.fn().mockResolvedValue(mockJob) };
    const svc = buildService(mockQueue);

    await svc.cancelReminder(TODO_ID);

    expect(mockJob.remove).not.toHaveBeenCalled();
  });
});

// ── reconcileReminders ────────────────────────────────────────────────────────

describe("reconcileReminders", () => {
  it("returns redis_unavailable when queue is null", async () => {
    const svc = buildService(null);
    const result = await svc.reconcileReminders();
    expect(result.reason).toBe("redis_unavailable");
  });

  it("recreates missing jobs for eligible todos", async () => {
    const futureTodos = [
      {
        _id: "507f1f77bcf86cd799439017",
        scheduledTime: FUTURE_TIME(),
        completed: false,
        notified: false,
      },
    ];

    let svc;
    jest.isolateModules(() => {
      const mockQueue = {
        add: jest.fn().mockResolvedValue({ id: "job-recon" }),
        getJob: jest.fn().mockResolvedValue(null),
      };
      jest.doMock("../queues/reminderQueue", () => mockQueue);
      jest.doMock("../models/todo", () => ({
        find: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(futureTodos) }),
      }));
      svc = require("../services/reminderService");
    });

    const result = await svc.reconcileReminders();

    expect(result.recreated).toBe(1);
    expect(result.skipped).toBe(0);
    expect(result.checked).toBe(1);
  });

  it("skips todos that already have an active delayed job", async () => {
    const futureTodos = [
      {
        _id: "507f1f77bcf86cd799439018",
        scheduledTime: FUTURE_TIME(),
        completed: false,
        notified: false,
      },
    ];
    const mockExistingJob = { getState: jest.fn().mockResolvedValue("delayed") };

    let svc;
    jest.isolateModules(() => {
      const mockQueue = {
        add: jest.fn(),
        getJob: jest.fn().mockResolvedValue(mockExistingJob),
      };
      jest.doMock("../queues/reminderQueue", () => mockQueue);
      jest.doMock("../models/todo", () => ({
        find: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(futureTodos) }),
      }));
      svc = require("../services/reminderService");
    });

    const result = await svc.reconcileReminders();

    expect(result.skipped).toBe(1);
    expect(result.recreated).toBe(0);
  });
});

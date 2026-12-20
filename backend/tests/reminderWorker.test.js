/**
 * tests/reminderWorker.test.js
 *
 * Unit tests for the reminder worker's processor function.
 *
 * The processor callback is extracted via a mock Worker constructor so
 * it can be tested in isolation without touching Redis, MongoDB, or email.
 */

// ── Mock all dependencies BEFORE any require() ────────────────────────────────

// Mock resend before emailService is loaded (avoids API key check at module load)
jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: jest.fn() },
  })),
}));

jest.mock("bullmq", () => {
  // Capture the processor so tests can invoke it directly
  return {
    UnrecoverableError: jest.requireActual("bullmq").UnrecoverableError,
    Worker: jest.fn().mockImplementation((_queue, processor) => {
      global.__reminderProcessor__ = processor;
      return { on: jest.fn(), close: jest.fn() };
    }),
  };
});

jest.mock("../config/redis", () => ({
  createRedisConnection: jest.fn().mockReturnValue({ on: jest.fn() }),
}));

jest.mock("../config/queue", () => ({
  workerOptions: { concurrency: 1 },
}));

jest.mock("../models/todo");
jest.mock("../models/user");
jest.mock("../services/emailService");

// ── Load worker (registers processor through mocked Worker constructor) ────────
const Todo = require("../models/todo");
const User = require("../models/user");
const { sendReminderEmail } = require("../services/emailService");

beforeAll(() => {
  require("../workers/reminderWorker");
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

const makeTodo = (overrides = {}) => ({
  _id: "507f1f77bcf86cd799439011",
  userId: "507f1f77bcf86cd799439099",
  text: "Finish Sprint 4",
  scheduledTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
  completed: false,
  notified: false,
  notificationFailedAt: null,
  notificationError: null,
  ...overrides,
});

const makeUser = (overrides = {}) => ({
  _id: "507f1f77bcf86cd799439099",
  email: "test@example.com",
  ...overrides,
});

const makeJob = (data = {}) => ({
  id: "job-test-1",
  data: { todoId: "507f1f77bcf86cd799439011", ...data },
  attemptsMade: 0,
});

const stubUserLookup = (user) => {
  User.findById = jest.fn().mockReturnValue({
    select: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue(user),
    }),
  });
};

const stubTodoLookup = (todo) => {
  Todo.findById = jest.fn().mockReturnValue({
    select: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue(todo),
    }),
  });
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Reminder worker processor", () => {
  describe("Happy path", () => {
    it("sends email and leaves todo claimed (notified=true)", async () => {
      const todo = makeTodo();
      const user = makeUser();

      Todo.findOneAndUpdate = jest.fn().mockResolvedValue(todo);
      stubUserLookup(user);
      sendReminderEmail.mockResolvedValue({ id: "email-sent" });

      await global.__reminderProcessor__(makeJob());

      expect(Todo.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: "507f1f77bcf86cd799439011",
          completed: false,
          notified: false,
        }),
        expect.objectContaining({ $set: expect.objectContaining({ notified: true }) }),
        expect.anything()
      );
      expect(sendReminderEmail).toHaveBeenCalledWith(user.email, todo.text, todo.scheduledTime);
    });
  });

  describe("Skip conditions (safe no-ops)", () => {
    it("skips gracefully when todo is deleted", async () => {
      Todo.findOneAndUpdate = jest.fn().mockResolvedValue(null);
      stubTodoLookup(null); // deleted

      await expect(global.__reminderProcessor__(makeJob())).resolves.toBeUndefined();
      expect(sendReminderEmail).not.toHaveBeenCalled();
    });

    it("skips when todo is already completed", async () => {
      Todo.findOneAndUpdate = jest.fn().mockResolvedValue(null);
      stubTodoLookup({ completed: true, notified: false });

      await expect(global.__reminderProcessor__(makeJob())).resolves.toBeUndefined();
      expect(sendReminderEmail).not.toHaveBeenCalled();
    });

    it("skips when todo is already notified (duplicate delivery guard)", async () => {
      Todo.findOneAndUpdate = jest.fn().mockResolvedValue(null);
      stubTodoLookup({ completed: false, notified: true });

      await expect(global.__reminderProcessor__(makeJob())).resolves.toBeUndefined();
      expect(sendReminderEmail).not.toHaveBeenCalled();
    });
  });

  describe("User not found (permanent failure)", () => {
    it("rolls back notified flag and throws a permanent error", async () => {
      const todo = makeTodo();
      Todo.findOneAndUpdate = jest.fn().mockResolvedValueOnce(todo); // claim
      Todo.updateOne = jest.fn().mockResolvedValue({}); // rollback
      stubUserLookup(null);

      await expect(global.__reminderProcessor__(makeJob())).rejects.toThrow(
        "User not found — permanent failure"
      );
      expect(sendReminderEmail).not.toHaveBeenCalled();
      // Verify rollback was called
      expect(Todo.updateOne).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: "507f1f77bcf86cd799439011",
          scheduledTime: todo.scheduledTime,
          notified: true,
        }),
        expect.objectContaining({
          $set: expect.objectContaining({ notified: false, notificationError: "user_not_found" }),
        })
      );
    });
  });

  describe("Email failures and retry", () => {
    it("rolls back notified flag and rethrows on transient email error", async () => {
      const todo = makeTodo();
      const user = makeUser();

      Todo.findOneAndUpdate = jest.fn().mockResolvedValueOnce(todo); // claim
      Todo.updateOne = jest.fn().mockResolvedValue({}); // rollback

      stubUserLookup(user);
      sendReminderEmail.mockRejectedValue(new Error("SMTP timeout"));

      await expect(global.__reminderProcessor__(makeJob())).rejects.toThrow("SMTP timeout");

      // Verify rollback cleared the notified flag
      expect(Todo.updateOne).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: "507f1f77bcf86cd799439011",
          scheduledTime: todo.scheduledTime,
          notified: true,
        }),
        expect.objectContaining({
          $set: expect.objectContaining({
            notified: false,
            notificationError: expect.stringContaining("SMTP timeout"),
          }),
        })
      );
    });

    it("rolls back and rethrows on permanent email error (invalid address)", async () => {
      const todo = makeTodo();
      const user = makeUser({ email: "bad-address" });

      Todo.findOneAndUpdate = jest.fn().mockResolvedValueOnce(todo);
      Todo.updateOne = jest.fn().mockResolvedValue({});

      stubUserLookup(user);
      const permErr = Object.assign(new Error("Invalid recipient email: bad-address"), {
        permanent: true,
      });
      sendReminderEmail.mockRejectedValue(permErr);

      await expect(global.__reminderProcessor__(makeJob())).rejects.toThrow("Invalid recipient email");
      expect(Todo.updateOne).toHaveBeenCalled();
    });
  });

  describe("Worker restart / reprocessing idempotency", () => {
    it("second run is skipped because atomic claim blocks notified=true todos", async () => {
      const todo = makeTodo();
      const user = makeUser();

      Todo.findOneAndUpdate = jest
        .fn()
        .mockResolvedValueOnce(todo) // first run claims
        .mockResolvedValueOnce(null); // second run: already notified, returns null

      stubTodoLookup({ completed: false, notified: true });
      stubUserLookup(user);
      sendReminderEmail.mockResolvedValue({});

      // First run
      await global.__reminderProcessor__(makeJob());
      expect(sendReminderEmail).toHaveBeenCalledTimes(1);

      jest.clearAllMocks();
      sendReminderEmail.mockResolvedValue({});
      stubTodoLookup({ completed: false, notified: true });

      // Second run (restart reprocessing)
      await global.__reminderProcessor__(makeJob());
      expect(sendReminderEmail).not.toHaveBeenCalled();
    });
  });
});

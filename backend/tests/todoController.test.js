/**
 * tests/todoController.test.js
 *
 * Integration-style tests for the todo controller using mocked dependencies.
 * Tests API-level behaviour: 201/200 success, 503 Redis-unavailable, 404.
 */

jest.mock("../models/todo");
jest.mock("../services/reminderService");
jest.mock("../queues/reminderQueue");

const Todo = require("../models/todo");
const { scheduleReminder, cancelReminder } = require("../services/reminderService");
const reminderQueue = require("../queues/reminderQueue");

// Minimal Express-like request/response mocks
const mockReq = (overrides = {}) => ({
  userId: "507f1f77bcf86cd799439099",
  body: {
    text: "Write Sprint 4 tests",
    scheduledTime: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
    priority: "high",
  },
  params: {},
  ...overrides,
});

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

// Load controller after mocks are set
let todoController;
beforeAll(() => {
  todoController = require("../controllers/todoController");
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ── createTodo ─────────────────────────────────────────────────────────────────

describe("createTodo", () => {
  it("creates a todo and schedules a reminder", async () => {
    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      text: "Write Sprint 4 tests",
      scheduledTime: mockReq().body.scheduledTime,
      toObject: jest.fn().mockReturnValue({ _id: "507f1f77bcf86cd799439011" }),
    };

    Todo.create = jest.fn().mockResolvedValue(fakeTodo);
    scheduleReminder.mockResolvedValue({ scheduled: true, jobId: "reminder:507f1f77bcf86cd799439011" });

    const req = mockReq();
    const res = mockRes();

    await todoController.createTodo(req, res);

    expect(Todo.create).toHaveBeenCalledWith(
      expect.objectContaining({ text: req.body.text, userId: req.userId })
    );
    expect(scheduleReminder).toHaveBeenCalledWith(fakeTodo._id, req.body.scheduledTime);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reminderScheduled: true }));
  });

  it("returns 503 and rolls back todo when Redis is unavailable", async () => {
    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      toObject: jest.fn(),
    };

    Todo.create = jest.fn().mockResolvedValue(fakeTodo);
    Todo.findByIdAndDelete = jest.fn().mockResolvedValue({});
    scheduleReminder.mockResolvedValue({ scheduled: false, reason: "redis_unavailable" });

    const req = mockReq();
    const res = mockRes();

    await todoController.createTodo(req, res);

    expect(Todo.findByIdAndDelete).toHaveBeenCalledWith(fakeTodo._id);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining("unavailable") })
    );
  });

  it("returns 400 when text is missing", async () => {
    const req = mockReq({ body: { scheduledTime: new Date().toISOString() } });
    const res = mockRes();

    await todoController.createTodo(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Todo.create).not.toHaveBeenCalled();
  });
});

// ── deleteTodo ─────────────────────────────────────────────────────────────────

describe("deleteTodo", () => {
  it("deletes a todo and cancels its reminder", async () => {
    Todo.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });
    cancelReminder.mockResolvedValue(undefined);

    const req = mockReq({ params: { id: "507f1f77bcf86cd799439011" } });
    const res = mockRes();

    await todoController.deleteTodo(req, res);

    expect(Todo.deleteOne).toHaveBeenCalledWith({
      _id: req.params.id,
      userId: req.userId,
    });
    expect(cancelReminder).toHaveBeenCalledWith(req.params.id);
    expect(res.json).toHaveBeenCalledWith({ message: "Todo deleted" });
  });

  it("returns 404 when todo not found", async () => {
    Todo.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 0 });

    const req = mockReq({ params: { id: "507f1f77bcf86cd799439011" } });
    const res = mockRes();

    await todoController.deleteTodo(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(cancelReminder).not.toHaveBeenCalled();
  });
});

// ── toggleTodo ─────────────────────────────────────────────────────────────────

describe("toggleTodo", () => {
  it("cancels reminder when todo is marked complete", async () => {
    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      completed: false,
      save: jest.fn().mockResolvedValue({}),
    };

    Todo.findOne = jest.fn().mockResolvedValue(fakeTodo);
    cancelReminder.mockResolvedValue(undefined);

    const req = mockReq({ params: { id: "507f1f77bcf86cd799439011" } });
    const res = mockRes();

    await todoController.toggleTodo(req, res);

    // completed flipped to true
    expect(fakeTodo.completed).toBe(true);
    expect(cancelReminder).toHaveBeenCalledWith(fakeTodo._id);
    expect(res.json).toHaveBeenCalledWith(fakeTodo);
  });

  it("does not cancel reminder when todo is un-completed", async () => {
    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      completed: true, // starts completed
      save: jest.fn().mockResolvedValue({}),
    };

    Todo.findOne = jest.fn().mockResolvedValue(fakeTodo);
    cancelReminder.mockResolvedValue(undefined);

    const req = mockReq({ params: { id: "507f1f77bcf86cd799439011" } });
    const res = mockRes();

    await todoController.toggleTodo(req, res);

    // completed flipped to false
    expect(fakeTodo.completed).toBe(false);
    // no cancel needed when un-completing
    expect(cancelReminder).not.toHaveBeenCalled();
  });

  it("returns 404 when todo not found", async () => {
    Todo.findOne = jest.fn().mockResolvedValue(null);

    const req = mockReq({ params: { id: "507f1f77bcf86cd799439011" } });
    const res = mockRes();

    await todoController.toggleTodo(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});

// ── updateTodo ─────────────────────────────────────────────────────────────────

describe("updateTodo", () => {
  it("reschedules reminder when scheduledTime changes", async () => {
    const newTime = new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString();

    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      text: "Old text",
      scheduledTime: new Date(Date.now() + 5 * 60 * 60 * 1000),
      notified: false,
      notificationFailedAt: null,
      notificationError: null,
      save: jest.fn().mockResolvedValue({}),
      toObject: jest.fn().mockReturnValue({ _id: "507f1f77bcf86cd799439011" }),
    };

    Todo.findOne = jest.fn().mockResolvedValue(fakeTodo);
    scheduleReminder.mockResolvedValue({ scheduled: true, jobId: "reminder:abc" });

    const req = mockReq({
      params: { id: "507f1f77bcf86cd799439011" },
      body: { scheduledTime: newTime },
    });
    const res = mockRes();

    await todoController.updateTodo(req, res);

    expect(scheduleReminder).toHaveBeenCalledWith(fakeTodo._id, newTime);
    expect(fakeTodo.notified).toBe(false);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ reminderScheduled: true }));
  });

  it("does not reschedule when only text changes", async () => {
    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      text: "Old text",
      scheduledTime: new Date(Date.now() + 5 * 60 * 60 * 1000),
      save: jest.fn().mockResolvedValue({}),
    };

    Todo.findOne = jest.fn().mockResolvedValue(fakeTodo);

    const req = mockReq({
      params: { id: "507f1f77bcf86cd799439011" },
      body: { text: "Updated text" },
    });
    const res = mockRes();

    await todoController.updateTodo(req, res);

    expect(scheduleReminder).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(fakeTodo);
  });

  it("returns 503 when rescheduling fails due to Redis unavailability", async () => {
    const newTime = new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString();
    const fakeTodo = {
      _id: "507f1f77bcf86cd799439011",
      scheduledTime: new Date(Date.now() + 5 * 60 * 60 * 1000),
      save: jest.fn().mockResolvedValue({}),
    };

    Todo.findOne = jest.fn().mockResolvedValue(fakeTodo);
    scheduleReminder.mockResolvedValue({ scheduled: false, reason: "redis_unavailable" });

    const req = mockReq({
      params: { id: "507f1f77bcf86cd799439011" },
      body: { scheduledTime: newTime },
    });
    const res = mockRes();

    await todoController.updateTodo(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
  });
});

it("removes a newly created todo when queue insertion throws", async () => {
  Todo.create = jest.fn().mockResolvedValue({ _id: "id" });
  Todo.findByIdAndDelete = jest.fn();
  scheduleReminder.mockRejectedValueOnce(new Error("offline"));
  const res = mockRes();
  await todoController.createTodo(mockReq(), res);
  expect(Todo.findByIdAndDelete).toHaveBeenCalledWith("id");
  expect(res.status).toHaveBeenCalledWith(503);
});

it("reschedules a reopened task", async () => {
  const todo = {
    _id: "id",
    completed: true,
    scheduledTime: mockReq().body.scheduledTime,
    save: jest.fn(),
  };
  Todo.findOne = jest.fn().mockResolvedValue(todo);
  scheduleReminder.mockResolvedValueOnce({ scheduled: true });
  await todoController.toggleTodo(mockReq(), mockRes());
  expect(scheduleReminder).toHaveBeenCalledWith("id", todo.scheduledTime);
  expect(todo.completed).toBe(false);
});

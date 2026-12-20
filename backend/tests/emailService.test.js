/**
 * tests/emailService.test.js
 *
 * Unit tests for the email service.
 */

jest.mock("resend");

const { Resend } = require("resend");

let emailService;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();

  jest.mock("resend", () => {
    const mockSend = jest.fn();
    return {
      Resend: jest.fn().mockImplementation(() => ({
        emails: { send: mockSend },
      })),
      __mockSend: mockSend,
    };
  });

  emailService = require("../services/emailService");
});

const getResendSendMock = () => {
  const { Resend: MockResend } = require("resend");
  const instance = MockResend.mock.instances[0];
  return instance.emails.send;
};

describe("sendReminderEmail", () => {
  it("sends email successfully and returns data", async () => {
    jest.resetModules();
    const mockSend = jest.fn().mockResolvedValue({ data: { id: "sent-1" }, error: null });
    jest.mock("resend", () => ({
      Resend: jest.fn().mockImplementation(() => ({
        emails: { send: mockSend },
      })),
    }));

    const { sendReminderEmail } = require("../services/emailService");
    const result = await sendReminderEmail("user@example.com", "Review PR", new Date());
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0].to).toEqual(["user@example.com"]);
  });

  it("throws on invalid/empty email address", async () => {
    jest.resetModules();
    jest.mock("resend", () => ({
      Resend: jest.fn().mockImplementation(() => ({
        emails: { send: jest.fn() },
      })),
    }));

    const { sendReminderEmail } = require("../services/emailService");
    await expect(sendReminderEmail("not-an-email", "task", new Date())).rejects.toThrow(
      "Invalid recipient email"
    );
  });

  it("marks email validation error as permanent", async () => {
    jest.resetModules();
    jest.mock("resend", () => ({
      Resend: jest.fn().mockImplementation(() => ({
        emails: { send: jest.fn() },
      })),
    }));

    const { sendReminderEmail } = require("../services/emailService");
    try {
      await sendReminderEmail("", "task", new Date());
      fail("should have thrown");
    } catch (err) {
      expect(err.permanent).toBe(true);
    }
  });

  it("throws (rethrowable) when Resend returns an error object", async () => {
    jest.resetModules();
    const mockSend = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: "Rate limit exceeded" } });

    jest.mock("resend", () => ({
      Resend: jest.fn().mockImplementation(() => ({
        emails: { send: mockSend },
      })),
    }));

    const { sendReminderEmail } = require("../services/emailService");
    await expect(
      sendReminderEmail("valid@example.com", "task", new Date())
    ).rejects.toThrow("Resend error: Rate limit exceeded");
  });

  it("does not swallow the error (old behavior check)", async () => {
    jest.resetModules();
    const mockSend = jest.fn().mockRejectedValue(new Error("network timeout"));
    jest.mock("resend", () => ({
      Resend: jest.fn().mockImplementation(() => ({
        emails: { send: mockSend },
      })),
    }));

    const { sendReminderEmail } = require("../services/emailService");
    // In the new implementation, the error bubbles up so BullMQ can retry
    await expect(
      sendReminderEmail("valid@example.com", "task", new Date())
    ).rejects.toThrow("network timeout");
  });
});

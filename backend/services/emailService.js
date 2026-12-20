const escapeHtml = require("./escapeHtml");
const { Resend } = require("resend");

/**
 * Send a reminder email via Resend.
 *
 * IMPORTANT: This function now THROWS on transient failures so BullMQ can
 * retry the job. The caller is responsible for catching permanent errors
 * (missing/invalid to-address) and NOT re-throwing them.
 *
 * @throws {Error} When Resend returns a non-OK response (transient failure).
 */
const sendReminderEmail = async (to, taskText, time) => {
  if (!to || typeof to !== "string" || !to.includes("@")) {
    // Permanent failure — invalid address, no point retrying
    throw Object.assign(new Error(`Invalid recipient email`), {
      permanent: true,
    });
  }

  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.RESEND_FROM || "PocketDesk <reminders@pocketdesk.in>",
    to: [to],
    subject: "⏰ Task Reminder",
    html: `
      <h2>⏰ Time to Start Your Task</h2>
      <p><b>${escapeHtml(taskText)}</b></p>
      <p>Scheduled at: ${new Date(time).toLocaleString()}</p>
    `,
  });

  if (error) {
    // Resend SDK returns error objects instead of throwing for some failures.
    // Wrap it so BullMQ sees a proper Error and can retry.
    const err = new Error(`Resend error: ${error.message || JSON.stringify(error)}`);
    err.resendError = error;
    err.permanent = [400, 401, 403, 422].includes(error.statusCode);
    throw err;
  }

  return data;
};

module.exports = { sendReminderEmail };

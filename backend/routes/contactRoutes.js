const escapeHtml = require("../services/escapeHtml");
const express = require("express");
const router = express.Router();
const { Resend } = require("resend");
const { validateContact, errorResponse } = require("../middleware/validationMiddleware");

router.post("/", validateContact, async (req, res) => {
  try {
    const { name, email, message } = req.body;

    const htmlMessage = `
      <h3>New Contact Form Submission</h3>
      <p><b>Name:</b> ${escapeHtml(name)}</p>
      <p><b>Email:</b> ${escapeHtml(email)}</p>
      <p><b>Message:</b><br/>${escapeHtml(message)}</p>
    `;

    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.RESEND_FROM || "PocketDesk Contact <onboarding@resend.dev>",
      to: process.env.CONTACT_EMAIL,
      subject: "New Contact Message",
      replyTo: email,
      html: htmlMessage,
    });

    if (error) throw new Error("Delivery failed");
    res.status(200).json({ message: "Contact message sent successfully" });
  } catch (error) {
    console.error("Contact form error: ");
    errorResponse(res, 500, "Failed to send message");
  }
});

module.exports = router;

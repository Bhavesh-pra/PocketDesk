const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { requireAdmin } = require("../middleware/rbacMiddleware");
const { validateTodo, validateObjectId } = require("../middleware/validationMiddleware");

const {
  createTodo,
  getTodos,
  updateTodo,
  toggleTodo,
  deleteTodo,
} = require("../controllers/todoController");

const { reconcileReminders } = require("../services/reminderService");

router.post("/create", authMiddleware, validateTodo, createTodo);
router.get("/list", authMiddleware, getTodos);
router.patch("/:id", authMiddleware, validateObjectId("id"), validateTodo, updateTodo);
router.patch("/:id/toggle", authMiddleware, validateObjectId("id"), toggleTodo);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteTodo);

// ── Admin reconciliation ──────────────────────────────────────────────────────
// POST /api/todo/admin/reconcile
// Finds todos missing their BullMQ reminder job and recreates them.
// Idempotent — safe to run multiple times. Admin-only.
router.post("/admin/reconcile", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const result = await reconcileReminders();
    res.json({ message: "Reconciliation complete", ...result });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ error: "Reconciliation failed" });
  }
});

module.exports = router;

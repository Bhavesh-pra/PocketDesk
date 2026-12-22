const express = require("express");

const router = express.Router();

const {
  signup,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");

const { validateSignup, validateLogin } = require("../middleware/validationMiddleware");

const social = require("../controllers/socialAuthController");
const authenticate = require("../middleware/authMiddleware");

router.get("/providers", social.list);
router.get("/connections", authenticate, social.list);
router.post("/oauth/:provider/start", social.start);
router.post("/oauth/:provider/link", authenticate, social.start);
router.get("/oauth/:provider/callback", social.callback);

router.post("/refresh", refresh);
router.post("/logout", logout);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:resetToken", resetPassword);
router.post("/signup", validateSignup, signup);
router.post("/login", validateLogin, login);

module.exports = router;

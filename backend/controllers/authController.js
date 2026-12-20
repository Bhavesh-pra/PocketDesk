const User = require("../models/user");

const bcrypt = require("bcryptjs");

const jwt = require("jsonwebtoken");

const generateAccessToken = (userId, role, email) => {
  return jwt.sign({ userId, role, email, kind: "access" }, process.env.JWT_SECRET, { expiresIn: "15m" });
};

const generateRefreshToken = (userId, version) => {
  return jwt.sign({ userId, version }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

const { isValidEmail, isStrongPassword } = require("../middleware/validationMiddleware");

const errorResponse = (res, status, message) => {
  return res.status(status).json({ error: message });
};

const getRefreshCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

const getRefreshClearCookieOptions = () => {
  const { maxAge, ...cookieOptions } = getRefreshCookieOptions();
  return cookieOptions;
};

// SIGNUP
const signup = async (req, res) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = email;

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return errorResponse(res, 409, "User already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
    });

    const accessToken = generateAccessToken(user._id, user.role, user.email);
    const refreshToken = generateRefreshToken(user._id, user.refreshTokenVersion);

    res.cookie("refreshToken", refreshToken, {
      ...getRefreshCookieOptions(),
    });

    res.status(201).json({
      accessToken,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    if (err.code === 11000) return errorResponse(res, 409, "User already exists");
    errorResponse(res, 500, "Signup failed");
  }
};

// LOGIN
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = email;

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return errorResponse(res, 401, "Invalid credentials");
    }

    if (!user.isActive) {
      return errorResponse(res, 403, "Account is deactivated");
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return errorResponse(res, 401, "Invalid credentials");
    }

    user.lastLogin = new Date();
    await user.save();

    const accessToken = generateAccessToken(user._id, user.role, user.email);
    const refreshToken = generateRefreshToken(user._id, user.refreshTokenVersion);

    res.cookie("refreshToken", refreshToken, {
      ...getRefreshCookieOptions(),
    });

    res.json({
      accessToken,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    console.error("Login error:");
    errorResponse(res, 500, "Login failed");
  }
};

const refresh = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;

    if (!token) {
      return errorResponse(res, 401, "No refresh token");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!Number.isSafeInteger(decoded.version)) return errorResponse(res, 401, "Invalid refresh token");
    const user = await User.findOneAndUpdate(
      { _id: decoded.userId, isActive: true, refreshTokenVersion: decoded.version },
      { $inc: { refreshTokenVersion: 1 } },
      { returnDocument: "after", projection: "email role refreshTokenVersion" }
    );
    if (!user) return errorResponse(res, 401, "Refresh token invalidated");
    const newVersion = user.refreshTokenVersion;

    const accessToken = generateAccessToken(user._id, user.role, user.email);
    const newRefreshToken = generateRefreshToken(user._id, newVersion);

    res.cookie("refreshToken", newRefreshToken, {
      ...getRefreshCookieOptions(),
    });

    res.json({ accessToken, email: user.email || "", role: user.role || "user" });
  } catch (err) {
    console.error("Refresh error:");
    errorResponse(res, 401, "Invalid refresh token");
  }
};

const logout = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      await User.findByIdAndUpdate(decoded.userId, { $inc: { refreshTokenVersion: 1 } });
    }
  } catch (err) {
    // Ignore errors
  }
  res.clearCookie("refreshToken", getRefreshClearCookieOptions());
  res.json({ message: "Logged out" });
};

const crypto = require("crypto");
const { Resend } = require("resend");

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body || {};

    if (typeof email !== "string" || !isValidEmail(email)) {
      return errorResponse(res, 400, "Email is required");
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(200).json({ message: "If an account exists, a reset email will be sent" });
    }

    const resetToken = crypto.randomBytes(20).toString("hex");
    user.resetPasswordToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    user.resetPasswordExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/reset-password?token=${resetToken}`;

    const message = `
      <h2>Password Reset Request</h2>
      <p>You requested a password reset. Click the link below to set a new password:</p>
      <a href="${resetUrl}">${resetUrl}</a>
      <p>This link is valid for 10 minutes.</p>
    `;

    try {
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: process.env.RESEND_FROM || "PocketDesk <onboarding@resend.dev>",
        to: user.email,
        subject: "Password Reset Token",
        html: message,
      });
      if (error) throw new Error("Delivery failed");
    } catch (emailErr) {
      await User.updateOne(
        { _id: user._id, resetPasswordToken: user.resetPasswordToken },
        { $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } }
      );
      console.error(
        JSON.stringify({ event: "password_reset.delivery_failed", requestId: req.requestId })
      );
      return errorResponse(res, 500, "Failed to send email");
    }

    res.status(200).json({ message: "If an account exists, a reset email will be sent" });
  } catch (err) {
    console.error("Forgot password error:");
    errorResponse(res, 500, "Failed to process request");
  }
};

const resetPassword = async (req, res) => {
  try {
    const resetPasswordToken = crypto.createHash("sha256").update(req.params.resetToken).digest("hex");

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return errorResponse(res, 400, "Invalid or expired token");
    }

    const { password } = req.body || {};

    if (typeof password !== "string" || !password) {
      return errorResponse(res, 400, "Please provide a new password");
    }

    if (!isStrongPassword(password)) {
      return errorResponse(
        res,
        400,
        "Password must be at least 8 characters with uppercase, lowercase, and number"
      );
    }

    const isSamePassword = await bcrypt.compare(password, user.password);
    if (isSamePassword) {
      return errorResponse(res, 400, "New password cannot be the same as current password");
    }

    user.password = await bcrypt.hash(password, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.refreshTokenVersion += 1;
    await user.save();

    const accessToken = generateAccessToken(user._id, user.role, user.email);
    const refreshToken = generateRefreshToken(user._id, user.refreshTokenVersion);

    res.cookie("refreshToken", refreshToken, {
      ...getRefreshCookieOptions(),
    });

    res
      .status(200)
      .json({ accessToken, email: user.email, role: user.role, message: "Password reset successful" });
  } catch (err) {
    console.error("Reset password error:");
    errorResponse(res, 500, "Failed to reset password");
  }
};

module.exports = {
  signup,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
};

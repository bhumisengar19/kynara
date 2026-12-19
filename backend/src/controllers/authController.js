import User from "../models/User.js";
import bcrypt from "bcryptjs";

import jwt from "jsonwebtoken";
import crypto from "crypto";
import { sendPasswordResetEmail } from "../utils/emailService.js";
import logger from "../utils/logger.js";

// 🔐 Generate JWT
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Enforce strong passwords on registration and password reset
const validateStrongPassword = (password) => {
  if (!password || password.length < 8) {
    return "Password must be at least 8 characters long";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must contain at least one lowercase letter";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must contain at least one number";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must contain at least one special character";
  }
  return null;
};

// ================= REGISTER =================
export const register = async (req, res) => {
  try {
    const { name, email, password, dob } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const newUser = await User.create({
      name,
      email,
      password,
      dob: dob ? new Date(dob) : undefined
    });

    const token = generateToken(newUser._id);

    res.status(201).json({
      token,
      user: {
        id: newUser._id,
        email: newUser.email,
        name: newUser.name,
        dob: newUser.dob,
        profilePictureUrl: newUser.profilePictureUrl
      },
    });

  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ message: "Server error: " + error.message });
  }
};

// ================= LOGIN =================
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = generateToken(user._id);

    res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        dob: user.dob,
        profilePictureUrl: user.profilePictureUrl
      },
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ================= FORGOT PASSWORD =================
export const forgotPassword = async (req, res) => {
  const { email } = req.body || {};
  if (!email || typeof email !== "string") {
    return res.status(400).json({ message: "Email is required" });
  }

  const genericMessage = "If an account with that email exists, a password reset link has been sent.";

  try {
    const user = await User.findOne({ email: email.trim() });

    if (!user) {
      // Prevent account enumeration with identical 200 response
      return res.status(200).json({ success: true, data: genericMessage });
    }

    // Generate cryptographically secure token and store only its SHA-256 hash
    const resetToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000; // 15 minutes

    await user.save();

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    try {
      await sendPasswordResetEmail({ to: user.email, resetUrl });
    } catch (emailErr) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save();
      logger.error({ errMessage: emailErr.message }, "forgot_password_email_failed");
      return res.status(500).json({ message: "Email could not be sent" });
    }

    const responsePayload = { success: true, data: genericMessage };
    if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
      responsePayload.resetUrl = resetUrl;
    }

    return res.status(200).json(responsePayload);
  } catch (error) {
    logger.error({ errMessage: error.message }, "forgot_password_error");
    return res.status(500).json({ message: "Email could not be sent" });
  }
};

// ================= RESET PASSWORD =================
export const resetPassword = async (req, res) => {
  try {
    const rawToken = req.params.resetToken;
    if (!rawToken || typeof rawToken !== "string") {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }

    const resetPasswordToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }

    const passwordError = validateStrongPassword(req.body?.password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    // Set new password (hashed by User pre-save hook) and invalidate token
    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;

    await user.save();

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        dob: user.dob,
        profilePictureUrl: user.profilePictureUrl
      }
    });
  } catch (error) {
    logger.error({ errMessage: error.message }, "reset_password_error");
    return res.status(500).json({ message: "Server error" });
  }
};

// ================= UPDATE PROFILE =================
export const updateProfile = async (req, res) => {
  try {
    const { name, dob } = req.body;
    
    // The auth middleware guarantees req.user exists
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (name) user.name = name;
    if (dob) user.dob = new Date(dob);
    
    // If a file was uploaded by multer, its path is in req.file.path
    if (req.file) {
      // Create full URL (assuming a static route serves /uploads)
      user.profilePictureUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
    }

    await user.save();

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        dob: user.dob,
        profilePictureUrl: user.profilePictureUrl
      }
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

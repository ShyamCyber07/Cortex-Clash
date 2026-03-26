const express = require('express');
const router = express.Router();
const User = require('../models/User');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');
const passport = require('passport');
const jwt = require('jsonwebtoken');

// POST /api/v1/auth/verify-email — Step 1: check email exists
router.post('/verify-email', async (req, res, next) => {
    try {
        const user = await User.findOne({ email: req.body.email?.toLowerCase() });
        if (!user) return res.status(404).json({ message: 'No account found with that email' });
        res.status(200).json({ message: 'Email verified' });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/verify-identity — Step 2: verify security answers, return reset token
router.post('/verify-identity', async (req, res, next) => {
    try {
        const { email, username, month, wins } = req.body;

        const user = await User.findOne({ email: email?.toLowerCase() });
        if (!user) return res.status(404).json({ message: 'Account not found' });

        const errors = [];

        // Check username (case-insensitive)
        if (user.username.toLowerCase() !== username?.toLowerCase()?.trim()) {
            errors.push('username');
        }

        // Check account creation month
        const createdMonth = new Date(user.createdAt)
            .toLocaleString('en-US', { month: 'long' })
            .toLowerCase();
        if (createdMonth !== month?.toLowerCase()?.trim()) {
            errors.push('month');
        }

        // Check wins — allow ±2 tolerance
        const userWins = user.stats?.wins ?? 0;
        const submittedWins = parseInt(wins) || 0;
        if (Math.abs(userWins - submittedWins) > 2) {
            errors.push('wins');
        }

        if (errors.length > 0) {
            return res.status(400).json({ message: 'One or more answers are incorrect. Please try again.' });
        }

        // All correct — issue a short-lived reset token
        const resetToken = user.getResetPasswordToken();
        await user.save({ validateBeforeSave: false });

        res.status(200).json({ resetToken });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/forgot-password (kept for backwards compat, now unused by frontend)
router.post("/forgot-password", async (req, res, next) => {
  try {
    console.log("=== FORGOT PASSWORD HIT ===");

    const user = await User.findOne({ email: req.body.email });
    console.log("User:", user);

    if (!user) {
      console.log("User not found, returning generic response");
      // Don't reveal whether email exists
      return res.status(200).json({ message: "Password reset link sent to your email." });
    }

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    console.log("Token:", resetToken);

    // App uses HashRouter so the URL must include /#/
    const resetUrl = `${process.env.CLIENT_URL}/#/reset-password/${resetToken}`;
    console.log("Reset URL:", resetUrl);

    console.log("Calling sendEmail...");

    await sendEmail({
      email: user.email,
      subject: "CortexClash — Password Reset Request",
      message: `You requested a password reset. Visit this link to reset your password (expires in 10 minutes):\n\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:32px;border-radius:12px;">
          <h2 style="color:#818cf8;margin-bottom:8px;">CortexClash</h2>
          <h3 style="margin-bottom:16px;">Password Reset Request</h3>
          <p style="color:#94a3b8;margin-bottom:24px;">Click the button below to reset your password. This link expires in <strong>10 minutes</strong>.</p>
          <a href="${resetUrl}" style="display:inline-block;background:linear-gradient(to right,#6366f1,#8b5cf6);color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;margin-bottom:24px;">Reset Password</a>
          <p style="color:#64748b;font-size:13px;">Or copy this link:<br/><a href="${resetUrl}" style="color:#818cf8;">${resetUrl}</a></p>
          <p style="color:#475569;font-size:12px;margin-top:24px;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    console.log("Email function DONE");

    res.status(200).json({ message: "Password reset link sent to your email." });

  } catch (err) {
    console.error("ERROR IN FORGOT PASSWORD:", err);
    // Clear the token if email failed so user can retry
    if (err.message && err.message.includes('email')) {
      try {
        const failedUser = await User.findOne({ email: req.body.email });
        if (failedUser) {
          failedUser.resetPasswordToken = undefined;
          failedUser.resetPasswordExpire = undefined;
          await failedUser.save({ validateBeforeSave: false });
        }
      } catch (_) {}
    }
    next(err);
  }
});

// POST /api/v1/auth/reset-password/:token
router.post('/reset-password/:token', async (req, res, next) => {
    try {
        // Hash token from url
        const resetPasswordToken = crypto
            .createHash('sha256')
            .update(req.params.token)
            .digest('hex');

        // Find user by valid token and expiry
        const user = await User.findOne({
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() },
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired token' });
        }

        // Update password (triggers hashing in pre-save middleware)
        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;

        await user.save();

        res.status(200).json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/auth/google
router.get(
    '/google',
    passport.authenticate('google', { scope: ['profile', 'email'] })
);

// GET /api/v1/auth/google/callback
router.get(
    '/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: `${process.env.FRONTEND_URL}/#/login?error=google` }),
    (req, res) => {
        console.log("Google callback hit for user:", req.user?.email);

        const token = jwt.sign({ id: req.user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

        const userData = encodeURIComponent(JSON.stringify({
            _id: req.user._id,
            username: req.user.username,
            email: req.user.email,
            role: req.user.role,
            stats: req.user.stats,
            avatar: req.user.avatar
        }));

        // HashRouter requires /#/ prefix — pass both token and user data as query params
        res.redirect(`${process.env.FRONTEND_URL}/#/auth/callback?token=${token}&user=${userData}`);
    }
);

module.exports = router;

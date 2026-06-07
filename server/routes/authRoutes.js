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

// POST /api/v1/auth/forgot-password
router.post("/forgot-password", async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email?.toLowerCase() });

    if (!user) {
      // Don't reveal whether email exists
      return res.status(200).json({ message: "If an account with that email exists, an OTP has been sent." });
    }

    const otp = user.getResetPasswordOTP();
    await user.save({ validateBeforeSave: false });

    await sendEmail({
      email: user.email,
      subject: "CortexClash — Password Reset OTP",
      message: `You requested a password reset. Your OTP is: ${otp}\n\nIt expires in 10 minutes.\n\nIf you did not request this, ignore this email.`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:32px;border-radius:12px;">
          <h2 style="color:#818cf8;margin-bottom:8px;">CortexClash</h2>
          <h3 style="margin-bottom:16px;">Password Reset OTP</h3>
          <p style="color:#94a3b8;margin-bottom:24px;">Use the following 6-digit OTP to reset your password. It expires in <strong>10 minutes</strong>.</p>
          <div style="display:inline-block;background:#1e293b;border:2px dashed #6366f1;color:#fff;padding:16px 32px;border-radius:8px;font-size:24px;letter-spacing:4px;font-weight:700;margin-bottom:24px;">${otp}</div>
          <p style="color:#475569;font-size:12px;margin-top:24px;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    res.status(200).json({ message: "If an account with that email exists, an OTP has been sent." });

  } catch (err) {
    console.error("ERROR IN FORGOT PASSWORD:", err);
    if (err.message && err.message.includes('email')) {
      try {
        const failedUser = await User.findOne({ email: req.body.email?.toLowerCase() });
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

// POST /api/v1/auth/verify-otp
router.post('/verify-otp', async (req, res, next) => {
    try {
        const { email, otp } = req.body;
        
        if (!email || !otp) {
            return res.status(400).json({ message: 'Email and OTP are required' });
        }

        const resetPasswordToken = crypto
            .createHash('sha256')
            .update(otp)
            .digest('hex');

        const user = await User.findOne({
            email: email.toLowerCase(),
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() },
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        res.status(200).json({ success: true, message: 'OTP verified successfully' });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/reset-password
router.post('/reset-password', async (req, res, next) => {
    try {
        const { email, otp, password } = req.body;

        if (!email || !otp || !password) {
            return res.status(400).json({ message: 'Email, OTP, and new password are required' });
        }

        const resetPasswordToken = crypto
            .createHash('sha256')
            .update(otp)
            .digest('hex');

        const user = await User.findOne({
            email: email.toLowerCase(),
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() },
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        user.password = password;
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

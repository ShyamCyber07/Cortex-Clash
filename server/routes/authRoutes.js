const express = require('express');
const router = express.Router();
const User = require('../models/User');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');
const passport = require('passport');
const jwt = require('jsonwebtoken');

// POST /api/v1/auth/forgot-password
router.post("/forgot-password", async (req, res, next) => {
  try {
    console.log("FORGOT PASSWORD ROUTE HIT");
    console.log("Request email:", req.body.email);

    const user = await User.findOne({ email: req.body.email });

    if (!user) {
      console.log("User not found");
      return res.status(404).json({ message: "User not found" });
    }

    console.log("User found:", user.email);

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    console.log("Reset token generated:", resetToken);

    const resetUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
    console.log("Reset URL:", resetUrl);

    const message = `Reset your password: ${resetUrl}`;

    console.log("Before sending email");

    await sendEmail({
      email: user.email,
      subject: "Password Reset",
      message,
    });

    console.log("After sending email");

    res.status(200).json({ message: "Email sent successfully" });

  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);
    next(error);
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
    passport.authenticate('google', { session: false, failureRedirect: '/#/login?error=true' }),
    (req, res) => {
        console.log("Google callback hit");
        // Generate token
        const token = jwt.sign({ id: req.user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
        
        const userData = {
            _id: req.user._id,
            username: req.user.username,
            email: req.user.email,
            role: req.user.role,
            stats: req.user.stats,
            avatar: req.user.avatar
        };

        res.redirect(`${process.env.FRONTEND_URL}/dashboard?token=${token}`);
    }
);

module.exports = router;

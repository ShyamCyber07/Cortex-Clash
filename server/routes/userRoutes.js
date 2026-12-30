const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


router.post('/register', async (req, res, next) => {
    const { username, email, password } = req.body || {};
    if (!username || !email || !password) {
        return res.status(400).json({ message: 'Username, email and password are required' });
    }
    if (typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    try {
        const emailLower = email.toLowerCase();
        const userExists = await User.findOne({ email: emailLower });
        if (userExists) return res.status(400).json({ message: 'User already exists' });

        // In development without SMTP configured, auto-verify so the app
        // is usable locally; production keeps the email OTP flow.
        const devAutoVerify = process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST && !process.env.RESEND_API_KEY;
        const user = await User.create({
            username,
            email: emailLower,
            password,
            isVerified: devAutoVerify,
            isProfileComplete: false
        });

        // Generate and save verification OTP
        const otp = user.getEmailVerificationOTP();
        await user.save();

        // Send email with OTP
        const sendEmail = require('../utils/sendEmail');
        try {
            await sendEmail({
                email: user.email,
                subject: 'CortexClash — Email Verification OTP',
                message: `Welcome to CortexClash! Your email verification OTP is: ${otp}\n\nIt expires in 1 hour.`,
                html: `
                    <div style="font-family:sans-serif;padding:24px;background:#0b0d0a;color:#fff;border-radius:12px;max-width:600px;margin:0 auto;border:1px solid #282e24;">
                        <h2 style="color:#b4ec3a;margin-bottom:8px;">CortexClash</h2>
                        <h3 style="margin-bottom:16px;">Email Verification OTP</h3>
                        <p style="color:#a3ac99;margin-bottom:24px;">Thank you for signing up for CortexClash. Use the following 6-digit OTP to verify your email address. It expires in <strong>1 hour</strong>.</p>
                        <div style="display:inline-block;background:#161a14;border:2px dashed #9bdc22;color:#fff;padding:16px 32px;border-radius:8px;font-size:24px;letter-spacing:4px;font-weight:700;margin-bottom:24px;">${otp}</div>
                        <p style="color:#626b5a;font-size:12px;">If you did not create an account, you can safely ignore this email.</p>
                    </div>
                `
            });
        } catch (emailErr) {
            console.error('[Verification Email Error]', emailErr.message);
        }

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

        res.status(201).json({
            _id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
            isVerified: user.isVerified,
            isProfileComplete: user.isProfileComplete,
            stats: user.stats,
            token
        });
    } catch (error) {
        next(error);
    }
});


router.post('/login', async (req, res, next) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required' });
    }
    try {
        const emailLower = email.toLowerCase();
        console.log(`[LOGIN ATTEMPT] Email: ${emailLower}`);

        const user = await User.findOne({ email: emailLower });

        if (!user) {
            console.log(`[LOGIN FAIL] User not found: ${emailLower}`);
            return res.status(401).json({ message: 'Invalid email or password' });
        }


        const isMatch = await user.matchPassword(password);
        console.log(`[LOGIN CHECK] Password match for ${emailLower}: ${isMatch}`);

        if (isMatch) {
            const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
            res.json({
                _id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                isVerified: user.isVerified,
                isProfileComplete: user.isProfileComplete,
                stats: user.stats,
                token
            });
        } else {
            console.log(`[LOGIN FAIL] Password mismatch for: ${emailLower}`);
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        console.error(`[LOGIN ERROR] ${error.message}`);
        next(error);
    }
});

const { protect, admin } = require('../middleware/authMiddleware');




router.get('/', protect, admin, async (req, res, next) => {
    try {
        const users = await User.find({}).select('-password');
        res.json(users);
    } catch (err) {
        next(err);
    }
});




router.put('/:id/role', protect, admin, async (req, res, next) => {
    try {
        if (req.user._id.toString() === req.params.id) {
            return res.status(400).json({ message: 'You cannot modify your own admin role.' });
        }
        if (req.user.email !== 'cortexclashservice@gmail.com') {
            return res.status(403).json({ message: 'Only the main admin is authorized to modify user roles.' });
        }
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.role = req.body.role || user.role;
        await user.save();
        res.json({ message: 'User role updated', user });
    } catch (err) {
        next(err);
    }
});




router.get('/flagged', protect, admin, async (req, res, next) => {
    try {
        
        const users = await User.find({
            $or: [
                { 'integrity.isFlagged': true },
                { 'integrity.suspicionScore': { $gt: 20 } } 
            ]
        }).select('-password').sort({ 'integrity.suspicionScore': -1 });

        res.json(users);
    } catch (err) {
        next(err);
    }
});

const crypto = require('crypto');

// POST /api/v1/users/verify-email
router.post('/verify-email', protect, async (req, res, next) => {
    try {
        const { otp } = req.body;
        if (!otp) {
            return res.status(400).json({ message: 'OTP code is required' });
        }

        const hashedOtp = crypto
            .createHash('sha256')
            .update(otp)
            .digest('hex');

        if (req.user.verificationOTP !== hashedOtp || req.user.verificationOTPExpires < Date.now()) {
            return res.status(400).json({ message: 'Invalid or expired verification OTP' });
        }

        req.user.isVerified = true;
        req.user.verificationOTP = undefined;
        req.user.verificationOTPExpires = undefined;
        await req.user.save();

        res.status(200).json({
            success: true,
            message: 'Email verified successfully',
            user: {
                _id: req.user._id,
                username: req.user.username,
                email: req.user.email,
                role: req.user.role,
                isVerified: req.user.isVerified,
                isProfileComplete: req.user.isProfileComplete,
                stats: req.user.stats,
                fullName: req.user.fullName,
                phoneNumber: req.user.phoneNumber,
                bio: req.user.bio,
                avatar: req.user.avatar
            }
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/users/resend-verification
router.post('/resend-verification', protect, async (req, res, next) => {
    try {
        const otp = req.user.getEmailVerificationOTP();
        await req.user.save();

        const sendEmail = require('../utils/sendEmail');
        try {
            await sendEmail({
                email: req.user.email,
                subject: 'CortexClash — Email Verification OTP',
                message: `Your email verification OTP is: ${otp}\n\nIt expires in 1 hour.`,
                html: `
                    <div style="font-family:sans-serif;padding:24px;background:#0b0d0a;color:#fff;border-radius:12px;max-width:600px;margin:0 auto;border:1px solid #282e24;">
                        <h2 style="color:#b4ec3a;margin-bottom:8px;">CortexClash</h2>
                        <h3 style="margin-bottom:16px;">Email Verification OTP</h3>
                        <p style="color:#a3ac99;margin-bottom:24px;">Use the following 6-digit OTP to verify your email address. It expires in <strong>1 hour</strong>.</p>
                        <div style="display:inline-block;background:#161a14;border:2px dashed #9bdc22;color:#fff;padding:16px 32px;border-radius:8px;font-size:24px;letter-spacing:4px;font-weight:700;margin-bottom:24px;">${otp}</div>
                    </div>
                `
            });
        } catch (emailErr) {
            console.error('[Verification Email Error]', emailErr.message);
        }

        res.status(200).json({ success: true, message: 'Verification OTP resent to your email' });
    } catch (err) {
        next(err);
    }
});

// PUT /api/v1/users/profile
router.get('/profile', protect, async (req, res) => {
    const u = req.user;
    res.json({
        _id: u._id,
        username: u.username,
        email: u.email,
        role: u.role,
        isVerified: u.isVerified,
        isProfileComplete: u.isProfileComplete,
        fullName: u.fullName,
        phoneNumber: u.phoneNumber,
        avatar: u.avatar,
        stats: u.stats,
    });
});

router.put('/profile', protect, async (req, res, next) => {
    try {
        const { fullName, phoneNumber, bio, avatar } = req.body;

        if (!fullName || !fullName.trim()) {
            return res.status(400).json({ message: 'Full name is required' });
        }
        if (!phoneNumber || !phoneNumber.trim()) {
            return res.status(400).json({ message: 'Phone number is required' });
        }

        req.user.fullName = fullName.trim();
        req.user.phoneNumber = phoneNumber.trim();
        if (bio !== undefined) req.user.bio = bio;
        if (avatar !== undefined) req.user.avatar = avatar;

        req.user.isProfileComplete = true;
        await req.user.save();

        res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
            user: {
                _id: req.user._id,
                username: req.user.username,
                email: req.user.email,
                role: req.user.role,
                isVerified: req.user.isVerified,
                isProfileComplete: req.user.isProfileComplete,
                stats: req.user.stats,
                fullName: req.user.fullName,
                phoneNumber: req.user.phoneNumber,
                bio: req.user.bio,
                avatar: req.user.avatar
            }
        });
    } catch (err) {
        next(err);
    }
});


module.exports = router;

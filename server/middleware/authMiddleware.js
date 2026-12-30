const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) {
            res.status(401);
            throw new Error("Not authorized");
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id);

        if (!req.user) {
            res.status(401);
            throw new Error("Not authorized, user not found");
        }

        // Verification & Profile completion checks
        const isVerificationRoute = req.originalUrl.includes('/verify-email') || req.originalUrl.includes('/resend-verification');
        const isProfileRoute = req.originalUrl.includes('/profile');

        const isProfileFetch = isProfileRoute && req.method === 'GET';
        if (req.user.isVerified === false && !isVerificationRoute && !isProfileFetch) {
            return res.status(403).json({ message: 'Please verify your email address.' });
        }

        if (req.user.isVerified !== false && req.user.isProfileComplete === false && !isProfileRoute && !isVerificationRoute) {
            return res.status(403).json({ message: 'Please complete your profile details.' });
        }

        next();
    } catch (err) {
        next(err);
    }
};

const admin = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(401).json({ message: 'Not authorized as an admin' });
    }
};

const organizer = (req, res, next) => {
    if (req.user && (req.user.role === 'organizer' || req.user.role === 'admin')) {
        next();
    } else {
        res.status(401).json({ message: 'Not authorized as an organizer' });
    }
};

const optionalProtect = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const user = await User.findById(decoded.id);
                if (user) {
                    req.user = user;
                }
            } catch (err) {
                // Token verification failed or user not found, proceed as guest
            }
        }
        next();
    } catch (err) {
        next(err);
    }
};

module.exports = { protect, admin, organizer, optionalProtect };

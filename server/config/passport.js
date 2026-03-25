const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const crypto = require('crypto');

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID || 'dummy-client-id',
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'dummy-client-secret',
            callbackURL: '/api/v1/auth/google/callback',
        },
        async (accessToken, refreshToken, profile, done) => {
            try {
                // Check if user already exists in DB
                let user = await User.findOne({ email: profile.emails[0].value.toLowerCase() });

                if (user) {
                    return done(null, user);
                }

                // If not, create a new user
                const randomPassword = crypto.randomBytes(20).toString('hex');
                const username = profile.displayName.replace(/\s+/g, '') + Math.floor(Math.random() * 10000);
                
                user = await User.create({
                    username: username,
                    email: profile.emails[0].value.toLowerCase(),
                    password: randomPassword,
                    avatar: profile.photos[0].value || '',
                });

                done(null, user);
            } catch (err) {
                console.error(err);
                done(err, null);
            }
        }
    )
);

module.exports = passport;

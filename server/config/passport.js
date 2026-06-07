const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const crypto = require('crypto');

console.log("Google Callback URL:", process.env.GOOGLE_CALLBACK_URL);
console.log("Google Client ID:", process.env.GOOGLE_CLIENT_ID ? "Loaded" : "Missing");

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: process.env.GOOGLE_CALLBACK_URL,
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
                    isVerified: true,
                    isProfileComplete: false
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

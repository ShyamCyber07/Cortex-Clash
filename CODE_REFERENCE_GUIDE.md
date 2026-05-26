# Exact Code Reference & Configuration Locations

## How Environment Variables Flow Through Your App

```
[Render Dashboard Env Vars]
        ↓
[server/.env or process.env]
        ↓
[Backend Configuration & Routes]
        ↓
[CORS Headers, OAuth Redirects, Socket.io]
        ↓
[Frontend receives correct URLs]
```

---

## Backend Code Review (What's Already Correct)

### File 1: server/index.js
**Location:** Lines 52-69
**What it does:** CORS configuration

```javascript
const clientUrl = process.env.CLIENT_URL ? process.env.CLIENT_URL.replace(/\/$/, "") : "";
const allowedOrigins = [
    "http://localhost:5173",
    "https://cortex-clash.vercel.app",
    clientUrl
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            if (!origin) return callback(null, true);
            
            if (allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                console.warn(`Blocked CORS for origin: ${origin}`);
                callback(new Error("Not allowed by CORS"));
            }
        },
        credentials: true
    })
);
```

**What you need:**
- ✅ Already correct! Set `CLIENT_URL=https://cortex-clash.vercel.app` on Render
- ✅ Already allows localhost for dev
- ✅ Already allows Vercel domain

---

### File 2: server/socket.js
**Location:** Lines 1-10
**What it does:** WebSocket CORS configuration

```javascript
let io;

module.exports = {
    init: (httpServer) => {
        io = require('socket.io')(httpServer, {
            cors: {
                origin: process.env.CLIENT_URL || '*',
                methods: ["GET", "POST"]
            }
        });
        // ... rest of socket code
    }
};
```

**What you need:**
- ✅ Already correct! Uses `CLIENT_URL` environment variable
- ✅ Will automatically work once `CLIENT_URL` is set on Render

---

### File 3: server/config/passport.js
**Location:** Lines 6-14
**What it does:** Google OAuth strategy configuration

```javascript
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

console.log("Google Callback URL:", process.env.GOOGLE_CALLBACK_URL);
console.log("Google Client ID:", process.env.GOOGLE_CLIENT_ID ? "Loaded" : "Missing");

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: process.env.GOOGLE_CALLBACK_URL,
        },
        // ... rest of strategy
    )
);
```

**What you need:**
- Set on Render: `GOOGLE_CALLBACK_URL=https://cortex-clash.onrender.com/api/v1/auth/google/callback`
- Set on Render: `GOOGLE_CLIENT_ID=[your id]`
- Set on Render: `GOOGLE_CLIENT_SECRET=[your secret]`

---

### File 4: server/routes/authRoutes.js
**Location:** Lines 160-183
**What it does:** Google OAuth endpoints and redirects

```javascript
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

        // HashRouter requires /#/ prefix
        res.redirect(`${process.env.FRONTEND_URL}/#/auth/callback?token=${token}&user=${userData}`);
    }
);
```

**What you need:**
- Set on Render: `FRONTEND_URL=https://cortex-clash.vercel.app`
- ✅ Uses this for both failure and success redirects
- ✅ Already uses `JWT_SECRET` for token

---

### File 5: server/routes/authRoutes.js (Password Reset)
**Location:** Lines 75-100
**What it does:** Password reset email URL

```javascript
// In forgot-password route:
const resetUrl = `${process.env.CLIENT_URL}/#/reset-password/${resetToken}`;

// Send email with this URL
await sendEmail({
    email: user.email,
    subject: "CortexClash — Password Reset Request",
    message: `You requested a password reset. Visit this link: ${resetUrl}`,
    html: `<a href="${resetUrl}">Reset Password</a>`
});
```

**What you need:**
- Set on Render: `CLIENT_URL=https://cortex-clash.vercel.app`
- ✅ This ensures password reset emails have the correct URL

---

### File 6: server/config/index.js
**Location:** Lines 12
**What it does:** Central config export

```javascript
const config = {
    env: process.env.NODE_ENV || 'development',
    port: process.env.PORT || 5000,
    mongoUri: process.env.MONGO_URI,
    jwtSecret: process.env.JWT_SECRET,
    mlServiceUrl: process.env.ML_SERVICE_URL,
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    apiVersion: 'v1'
};
```

**What you need:**
- ✅ Already has fallback for localhost development
- Set on Render: `CLIENT_URL=https://cortex-clash.vercel.app`

---

## Frontend Code Review (What's Already Correct)

### File 1: client/.env.production
**What it does:** Production environment configuration

```env
VITE_API_URL=https://cortex-clash.onrender.com
```

**Current Status:** ✅ CORRECT - Points to Render backend

---

### File 2: client/src/context/SocketContext.jsx
**Uses:** `import.meta.env.VITE_API_URL`
**What it does:** Establishes WebSocket connection

```javascript
const newSocket = io(import.meta.env.VITE_API_URL);
```

**Current Status:** ✅ CORRECT - Will connect to Render backend

---

### File 3: All API Calls Throughout Frontend
**Pattern:** `fetch(\`${import.meta.env.VITE_API_URL}/api/v1/...\`)`

Examples:
- `${import.meta.env.VITE_API_URL}/api/v1/users/login`
- `${import.meta.env.VITE_API_URL}/api/v1/games`
- `${import.meta.env.VITE_API_URL}/api/v1/leaderboard`

**Current Status:** ✅ CORRECT - All use environment variable

---

## Environment Variables You Need to Set

### On Render Dashboard

Go to: **Your App → Settings → Environment**

| Variable | Value | Example |
|----------|-------|---------|
| `CLIENT_URL` | Frontend URL | `https://cortex-clash.vercel.app` |
| `FRONTEND_URL` | Frontend URL | `https://cortex-clash.vercel.app` |
| `GOOGLE_CALLBACK_URL` | Backend callback | `https://cortex-clash.onrender.com/api/v1/auth/google/callback` |
| `GOOGLE_CLIENT_ID` | From Google Console | `xxxxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | From Google Console | `GOCSPX-xxxxx` |
| `PORT` | Backend port | `5000` |
| `NODE_ENV` | Environment | `production` |
| `MONGO_URI` | MongoDB URL | `mongodb+srv://...` |
| `JWT_SECRET` | Secret key | `your-secure-key-here` |
| `ML_SERVICE_URL` | ML service | `https://...` |

### In Google Cloud Console

**Authorized redirect URIs:**
```
https://cortex-clash.onrender.com/api/v1/auth/google/callback
```

**Authorized JavaScript origins:**
```
https://cortex-clash.vercel.app
http://localhost:5173
```

### For Local Development

**server/.env:**
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/cortex_clash
JWT_SECRET=dev-secret-key
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
GOOGLE_CLIENT_ID=[your-id]
GOOGLE_CLIENT_SECRET=[your-secret]
GOOGLE_CALLBACK_URL=http://localhost:5000/api/v1/auth/google/callback
ML_SERVICE_URL=http://localhost:8000
```

**client/.env:**
```env
VITE_API_URL=http://localhost:5000
```

---

## Data Flow Examples

### Example 1: User Registers

```
1. User visits https://cortex-clash.vercel.app
2. Enters email/password
3. Frontend sends: POST https://cortex-clash.onrender.com/api/v1/users/register
4. (Uses VITE_API_URL from .env.production)
5. Backend receives, creates user
6. Returns success response
```

### Example 2: Google Login

```
1. User clicks "Login with Google"
2. Frontend redirects to: https://cortex-clash.onrender.com/api/v1/auth/google
3. Backend initiates Google OAuth flow
4. User authorizes on Google
5. Google redirects to: https://cortex-clash.onrender.com/api/v1/auth/google/callback
   (This URL is registered in Google Cloud Console)
6. Backend verifies, creates JWT token
7. Backend redirects to: https://cortex-clash.vercel.app/#/auth/callback?token=xxx&user=xxx
   (Uses FRONTEND_URL env variable)
8. Frontend captures token, stores in localStorage
9. Frontend redirects to dashboard
```

### Example 3: Socket.io Connection

```
1. User connects to app
2. SocketContext.jsx initializes: io(import.meta.env.VITE_API_URL)
3. Frontend connects to: https://cortex-clash.onrender.com
4. Backend accepts connection with CORS from: https://cortex-clash.vercel.app
   (Checks CLIENT_URL env variable)
5. Real-time events can flow both ways
```

### Example 4: Password Reset

```
1. User clicks "Forgot Password"
2. Backend generates reset token
3. Sends email with link: https://cortex-clash.vercel.app/#/reset-password/{token}
   (Uses CLIENT_URL env variable)
4. User clicks link in email
5. Frontend contacts: https://cortex-clash.onrender.com/api/v1/auth/reset-password/{token}
6. Backend verifies, resets password
```

---

## Troubleshooting Checklist

### Check Backend is Running
```bash
curl https://cortex-clash.onrender.com/api/v1/health
# Should return: {"status":"ok"}
```

### Check CORS is Working
```bash
curl -v -H "Origin: https://cortex-clash.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  https://cortex-clash.onrender.com/api/v1/users/login
# Should see: Access-Control-Allow-Origin: https://cortex-clash.vercel.app
```

### Check Environment Variables on Render
```bash
# These should appear in Render logs on app startup:
# "Google Callback URL: https://cortex-clash.onrender.com/api/v1/auth/google/callback"
# "Google Client ID: Loaded"
```

### Check Frontend is Using Correct API URL
1. Open https://cortex-clash.vercel.app
2. Open DevTools → Network tab
3. Make a request (login, etc.)
4. Should see requests going to `https://cortex-clash.onrender.com`
5. Not going to `localhost` or old GitHub Pages URL

---

## File Locations Summary

```
cortex-clash/
├── server/
│   ├── index.js                    ← CORS configuration (Line 52-69)
│   ├── socket.js                   ← Socket.io CORS (Line 7)
│   ├── config/
│   │   ├── index.js                ← Config export (Line 12)
│   │   └── passport.js             ← OAuth setup (Line 6-14)
│   ├── routes/
│   │   └── authRoutes.js           ← OAuth & redirects (Line 160-183)
│   └── .env                        ← Env variables (LOCAL ONLY)
│
├── client/
│   ├── .env.production             ← Production config (Already correct!)
│   └── src/
│       ├── context/SocketContext.jsx   ← Socket connection
│       └── pages/
│           └── [Various pages with API calls using import.meta.env.VITE_API_URL]
│
└── VERCEL_RENDER_DEPLOYMENT_FIX.md ← Main deployment guide
```

---

## Key Takeaway

✅ **Your code is already correctly structured for deployment**

All you need to do:

1. **Set environment variables on Render** (most important!)
2. **Configure Google Cloud Console**
3. **Test the deployment**

No code changes needed. The application uses environment variables throughout.

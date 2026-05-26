# Environment Variables Configuration Reference

## Current Setup

| Component | URL | Type |
|-----------|-----|------|
| Frontend | `https://cortex-clash.vercel.app` | Vercel (Deployed) |
| Backend | `https://cortex-clash.onrender.com` | Render (Deployed) |
| Old URL | `https://shyamcyber07.github.io/Cortex-Clash` | GitHub Pages (REMOVE) |

---

## Render Backend Environment Variables

**Location:** https://render.com → Your App → Settings → Environment Variables

### REQUIRED - Set These Now

```
CLIENT_URL=https://cortex-clash.vercel.app
FRONTEND_URL=https://cortex-clash.vercel.app
GOOGLE_CALLBACK_URL=https://cortex-clash.onrender.com/api/v1/auth/google/callback
GOOGLE_CLIENT_ID=YOUR_CLIENT_ID_FROM_GOOGLE_CONSOLE
GOOGLE_CLIENT_SECRET=YOUR_CLIENT_SECRET_FROM_GOOGLE_CONSOLE
```

### REQUIRED - Already Should Be Set

These should already exist on Render. Verify they're correct:

```
MONGO_URI=mongodb+srv://[user]:[pass]@[cluster].mongodb.net/cortex_clash
JWT_SECRET=[your_secure_secret_key]
ML_SERVICE_URL=[your_ml_service_url_or_localhost_for_dev]
PORT=5000
NODE_ENV=production
```

### Optional - Keep As Is

```
LOG_LEVEL=info
SESSION_SECRET=[whatever_you_have]
```

---

## Vercel Frontend Environment Variables

**Location:** https://vercel.com → Your Project → Settings → Environment Variables

### Set This

```
VITE_API_URL=https://cortex-clash.onrender.com
```

Or if using `.env.production` file (already set in your repo):

```env
VITE_API_URL=https://cortex-clash.onrender.com
```

---

## Local Development (.env files)

### server/.env (Local Only - Don't Commit)

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/cortex_clash
JWT_SECRET=dev-secret-key-12345
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
GOOGLE_CLIENT_ID=YOUR_CLIENT_ID_FROM_GOOGLE_CONSOLE
GOOGLE_CLIENT_SECRET=YOUR_CLIENT_SECRET_FROM_GOOGLE_CONSOLE
GOOGLE_CALLBACK_URL=http://localhost:5000/api/v1/auth/google/callback
ML_SERVICE_URL=http://localhost:8000
```

### client/.env (Local Only - Don't Commit)

```env
VITE_API_URL=http://localhost:5000
```

---

## Google Cloud Console Configuration

**Location:** https://console.cloud.google.com → APIs & Services → Credentials → Your OAuth Client

### Authorized JavaScript Origins

Add these two:
```
https://cortex-clash.vercel.app
http://localhost:5173
```

### Authorized Redirect URIs

Add these two:
```
https://cortex-clash.onrender.com/api/v1/auth/google/callback
http://localhost:5000/api/v1/auth/google/callback
```

---

## How Each Variable Is Used

### CLIENT_URL

**Used by:** Backend for CORS, Socket.io, password reset emails

**Used in files:**
- `server/index.js` (line 52)
- `server/socket.js` (line 7)
- `server/routes/authRoutes.js` (line 84)
- `server/config/index.js` (line 12)
- `server/socket.js` (line 7)

**What it should be:**
- Production: `https://cortex-clash.vercel.app`
- Development: `http://localhost:5173`

---

### FRONTEND_URL

**Used by:** Backend for OAuth redirects (success and failure)

**Used in files:**
- `server/routes/authRoutes.js` (lines 167, 183)

**What it should be:**
- Production: `https://cortex-clash.vercel.app`
- Development: `http://localhost:5173`

**Example redirects:**
- Success: `https://cortex-clash.vercel.app/#/auth/callback?token=xxx&user=xxx`
- Failure: `https://cortex-clash.vercel.app/#/login?error=google`

---

### GOOGLE_CALLBACK_URL

**Used by:** Passport Google OAuth strategy configuration

**Used in files:**
- `server/config/passport.js` (line 14)

**What it should be:**
- Production: `https://cortex-clash.onrender.com/api/v1/auth/google/callback`
- Development: `http://localhost:5000/api/v1/auth/google/callback`

**Must match exactly:** What you registered in Google Cloud Console

---

### GOOGLE_CLIENT_ID

**Used by:** Passport Google OAuth strategy

**Used in files:**
- `server/config/passport.js` (line 12)

**What it should be:** Your Client ID from Google Cloud Console
- Looks like: `123456789-abcdefg.apps.googleusercontent.com`

**Where to get:** Google Cloud Console → Credentials → Your OAuth Client

---

### GOOGLE_CLIENT_SECRET

**Used by:** Passport Google OAuth strategy

**Used in files:**
- `server/config/passport.js` (line 13)

**What it should be:** Your Client Secret from Google Cloud Console
- Looks like: `GOCSPX-1234567890abcdef`

**Where to get:** Google Cloud Console → Credentials → Your OAuth Client

---

### VITE_API_URL (Frontend)

**Used by:** All frontend API calls and Socket.io

**Used in files:**
- `client/.env.production`
- `client/src/context/SocketContext.jsx`
- `client/src/pages/*.jsx` (all API calls)

**What it should be:**
- Production: `https://cortex-clash.onrender.com`
- Development: `http://localhost:5000`

**Example API calls:**
- `${import.meta.env.VITE_API_URL}/api/v1/users/login`
- `${import.meta.env.VITE_API_URL}/api/v1/games`

---

## Environment Variable Checklist

### Render Dashboard

- [ ] `CLIENT_URL` = `https://cortex-clash.vercel.app` (no trailing slash)
- [ ] `FRONTEND_URL` = `https://cortex-clash.vercel.app` (no trailing slash)
- [ ] `GOOGLE_CALLBACK_URL` = `https://cortex-clash.onrender.com/api/v1/auth/google/callback`
- [ ] `GOOGLE_CLIENT_ID` = `[copied from Google Console]`
- [ ] `GOOGLE_CLIENT_SECRET` = `[copied from Google Console]`
- [ ] `MONGO_URI` = `[your MongoDB connection string]`
- [ ] `JWT_SECRET` = `[your secure secret]`
- [ ] `ML_SERVICE_URL` = `[your ML service URL]`
- [ ] `PORT` = `5000`
- [ ] `NODE_ENV` = `production`

### Vercel Dashboard

- [ ] `VITE_API_URL` = `https://cortex-clash.onrender.com`

### Google Cloud Console

- [ ] Authorized JavaScript origins includes `https://cortex-clash.vercel.app`
- [ ] Authorized JavaScript origins includes `http://localhost:5173`
- [ ] Authorized redirect URIs includes `https://cortex-clash.onrender.com/api/v1/auth/google/callback`
- [ ] Authorized redirect URIs includes `http://localhost:5000/api/v1/auth/google/callback`

### Local Development

- [ ] `server/.env` exists with all dev values
- [ ] `client/.env` exists with dev API URL
- [ ] Both `.env` files are in `.gitignore` (don't commit!)

---

## Testing Each Configuration

### Test Backend is Running
```bash
curl https://cortex-clash.onrender.com/api/v1/health
# Expected: {"status":"ok"}
```

### Test CORS Configuration
```bash
curl -H "Origin: https://cortex-clash.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -X OPTIONS https://cortex-clash.onrender.com/api/v1/users/login
# Expected: Response includes Access-Control-Allow-Origin header
```

### Test API Connection from Frontend
1. Open https://cortex-clash.vercel.app
2. Open DevTools → Network tab
3. Try to login
4. Check: Are requests going to `cortex-clash.onrender.com`? ✓
5. Check: Are there CORS errors? ✗

### Test Google OAuth
1. Open https://cortex-clash.vercel.app
2. Click "Login with Google"
3. Check: Redirects to Google login? ✓
4. Check: Does NOT redirect to GitHub Pages? ✗
5. After approval, redirects to `cortex-clash.vercel.app/#/auth/callback`? ✓

### Test Password Reset
1. Try "Forgot Password"
2. Check: Email is sent? ✓
3. Check: Reset link in email goes to `cortex-clash.vercel.app`? ✓
4. Check: NOT to GitHub Pages? ✗

---

## Common Mistakes to Avoid

| Mistake | Problem | Solution |
|---------|---------|----------|
| Trailing slash in URL (e.g., `https://cortex-clash.vercel.app/`) | CORS mismatch | Remove trailing slash |
| Mixed case (e.g., `Https://` or `HTTPS://`) | URL mismatch | Use lowercase `https://` |
| Old GitHub URL still set | OAuth redirects to old URL | Delete old env vars, verify it's gone |
| Typo in callback URL | "Redirect URI mismatch" error | Double-check letter by letter |
| Missing GOOGLE_CLIENT_ID | "Invalid Client ID" error | Verify env var is set on Render |
| Not saving changes on Google Console | Old settings still used | Click "Save" and wait 30 seconds |
| Old environment variables still on Render | Conflicts with new ones | Delete old vars if they exist |

---

## Need to Update Vercel Environment Variables?

If you need to change the frontend API URL on Vercel:

1. Go to https://vercel.com
2. Select your project
3. Go to **Settings → Environment Variables**
4. Find `VITE_API_URL`
5. Edit or delete and re-add it
6. Click **Save**
7. Vercel will automatically redeploy
8. Wait for deployment to finish (green checkmark)

---

## Need to Update Render Environment Variables?

1. Go to https://render.com
2. Select your app
3. Go to **Settings → Environment**
4. Edit the variable
5. Click **Save**
6. Render will automatically redeploy
7. Check **Events** tab to see deployment progress
8. Wait for "Deploy complete" message

---

## Final Verification

Once everything is set:

1. ✅ Can access https://cortex-clash.vercel.app
2. ✅ Backend shows as running on Render
3. ✅ Click "Login with Google" → redirects to Google
4. ✅ NO redirects to GitHub Pages URL
5. ✅ After OAuth approval → redirects to `/auth/callback`
6. ✅ Successfully logged in
7. ✅ Dashboard loads without errors
8. ✅ No "Failed to connect server" errors
9. ✅ Network tab shows requests to `cortex-clash.onrender.com`

**If all ✅ checks pass, you're done!**

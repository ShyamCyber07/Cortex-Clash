# Vercel + Render Deployment Fix Guide

## Problem Summary
- Google login redirects to old GitHub Pages URL
- "Failed to connect server" errors
- Need to update all URLs from old GitHub Pages to Vercel frontend
- CORS/Socket.io configuration issues

## URLs
- **New Frontend:** https://cortex-clash.vercel.app
- **Backend (Render):** https://cortex-clash.onrender.com (example)
- **Old URL (GitHub Pages):** https://shyamcyber07.github.io/Cortex-Clash
- **Dev URLs:** http://localhost:5173 (frontend), http://localhost:5000 (backend)

---

## STEP 1: Frontend Configuration (.env.production)

✅ **Already Correct** - No changes needed here.

```env
VITE_API_URL=https://cortex-clash.onrender.com
```

---

## STEP 2: Backend Environment Variables (Render Dashboard)

### Go to: Render Dashboard → Your App → Environment

Add/Update these variables:

```
CLIENT_URL=https://cortex-clash.vercel.app
FRONTEND_URL=https://cortex-clash.vercel.app
GOOGLE_CALLBACK_URL=https://cortex-clash.onrender.com/api/v1/auth/google/callback
ML_SERVICE_URL=[Your ML service URL]
MONGO_URI=[Your MongoDB connection string]
JWT_SECRET=[Your JWT secret]
PORT=5000
NODE_ENV=production
GOOGLE_CLIENT_ID=[Your Google Client ID]
GOOGLE_CLIENT_SECRET=[Your Google Client Secret]
```

**Key Points:**
- `CLIENT_URL` and `FRONTEND_URL` should be the same (your Vercel URL)
- `GOOGLE_CALLBACK_URL` = your Render backend + `/api/v1/auth/google/callback`
- Keep existing secrets/keys unchanged

---

## STEP 3: Google Cloud Console Configuration

### Add Authorized Redirect URI:

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Select your project
3. Go to **APIs & Services → Credentials**
4. Click your OAuth 2.0 Client ID
5. Add to **Authorized redirect URIs:**
   ```
   https://cortex-clash.onrender.com/api/v1/auth/google/callback
   ```

### Add Authorized JavaScript Origins:

1. In the same OAuth client settings
2. Add to **Authorized JavaScript origins:**
   ```
   https://cortex-clash.vercel.app
   http://localhost:5173
   ```

---

## STEP 4: Backend Code Changes

No code changes needed! The backend already uses environment variables correctly.

The following files already use env variables properly:
- ✅ [server/index.js](server/index.js) - CORS configuration uses `CLIENT_URL`
- ✅ [server/socket.js](server/socket.js) - Socket.io uses `CLIENT_URL`
- ✅ [server/config/passport.js](server/config/passport.js) - Uses `GOOGLE_CALLBACK_URL`
- ✅ [server/routes/authRoutes.js](server/routes/authRoutes.js) - Uses `FRONTEND_URL` for redirects
- ✅ [server/config/index.js](server/config/index.js) - Config properly structured

---

## STEP 5: Frontend Code Changes

No code changes needed! The frontend already uses environment variables:
- ✅ [client/.env.production](client/.env.production) - Uses `VITE_API_URL`
- ✅ All API calls use `import.meta.env.VITE_API_URL`
- ✅ Socket connections use `VITE_API_URL`

---

## STEP 6: Local Development Setup (.env files)

### Backend Local Setup (server/.env)

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/cortex_clash
JWT_SECRET=your_secure_secret_key_here
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/v1/auth/google/callback
ML_SERVICE_URL=http://localhost:8000
```

### Frontend Local Setup (client/.env)

```env
VITE_API_URL=http://localhost:5000
```

---

## STEP 7: Vercel Frontend Configuration

### Vercel Environment Variables

In **Settings → Environment Variables**, add:

```
VITE_API_URL=https://cortex-clash.onrender.com
```

(Already configured in `.env.production`)

### Vercel Build Settings

- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Install Command:** `npm ci`

---

## STEP 8: Testing the Deployment

### Test 1: Backend Health Check
```bash
curl https://cortex-clash.onrender.com/api/v1/health
```

Expected response: `{"status":"ok"}`

### Test 2: CORS Configuration
```bash
curl -H "Origin: https://cortex-clash.vercel.app" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -X OPTIONS https://cortex-clash.onrender.com/api/v1/users/login
```

Should see CORS headers in response.

### Test 3: Google Login Flow
1. Visit https://cortex-clash.vercel.app
2. Click "Login with Google"
3. Should redirect to Google OAuth consent screen (not GitHub Pages URL)
4. After approval, should redirect to `https://cortex-clash.vercel.app/#/auth/callback`

### Test 4: API Connection
1. Open browser DevTools → Network tab
2. Try login
3. See requests going to `https://cortex-clash.onrender.com`
4. No "Failed to connect server" errors

---

## STEP 9: Troubleshooting

### Issue: "Failed to connect server"

**Solution:**
1. Check Render backend is running: `https://cortex-clash.onrender.com/api/v1/health`
2. Verify `VITE_API_URL` is correct in `.env.production`
3. Check browser DevTools → Network → see if requests reach backend
4. Check Render logs for errors

### Issue: Google Login Redirects to GitHub Pages

**Solution:**
1. Verify `GOOGLE_CALLBACK_URL` in Render env variables
2. Check Google Cloud Console has correct redirect URI
3. Clear browser cache/cookies
4. Test again

### Issue: CORS Errors in Console

**Solution:**
1. Verify `CLIENT_URL=https://cortex-clash.vercel.app` on Render
2. Check Render logs: `console.warn("Blocked CORS for origin: ...")`
3. Ensure Vercel URL is in allowed origins
4. Restart backend app on Render

### Issue: Socket.io Connection Failed

**Solution:**
1. Verify `CLIENT_URL` env variable set on Render
2. Check `import.meta.env.VITE_API_URL` is correct
3. Ensure WebSocket is enabled on Render (it is by default)
4. Test with: `curl https://cortex-clash.onrender.com/socket.io/`

---

## STEP 10: Deployment Checklist

### Before Deploying to Vercel:
- [ ] `.env.production` has correct `VITE_API_URL`
- [ ] Test locally with `npm run dev`
- [ ] Build locally: `npm run build`
- [ ] No hardcoded URLs in code

### Before Deploying to Render:
- [ ] All environment variables set on Render dashboard
- [ ] MongoDB URI is correct
- [ ] JWT_SECRET is secure and unique
- [ ] ML_SERVICE_URL is reachable
- [ ] Test: `curl https://cortex-clash.onrender.com/api/v1/health`

### Google Cloud Console:
- [ ] OAuth credentials created
- [ ] Authorized redirect URIs include: `https://cortex-clash.onrender.com/api/v1/auth/google/callback`
- [ ] Authorized JavaScript origins include: `https://cortex-clash.vercel.app`

---

## Quick Reference: All URLs

| Component | URL | Purpose |
|-----------|-----|---------|
| Frontend | `https://cortex-clash.vercel.app` | User-facing website |
| Backend API | `https://cortex-clash.onrender.com` | API endpoints |
| Google OAuth Callback | `https://cortex-clash.onrender.com/api/v1/auth/google/callback` | Google redirect |
| Dev Frontend | `http://localhost:5173` | Local development |
| Dev Backend | `http://localhost:5000` | Local API |

---

## Files Modified/Verified

✅ No code changes needed - all files already use environment variables correctly

**Verified Files:**
- [server/index.js](server/index.js) - Line 52-69 (CORS)
- [server/socket.js](server/socket.js) - Line 7 (Socket CORS)
- [server/config/passport.js](server/config/passport.js) - Line 14 (OAuth)
- [server/routes/authRoutes.js](server/routes/authRoutes.js) - Line 167, 183 (Redirects)
- [server/config/index.js](server/config/index.js) - Line 12 (Client URL)
- [client/.env.production](client/.env.production) - VITE_API_URL

---

## Summary

Your application is **well-configured for deployment**. The code already uses environment variables correctly. You just need to:

1. ✅ **Set environment variables on Render** - Most important step
2. ✅ **Configure Google Cloud Console** - Add correct redirect URIs
3. ✅ **Verify deployments** - Use the testing commands above
4. ✅ **Keep localhost support** - Already working for dev

No code changes needed! This is purely configuration.

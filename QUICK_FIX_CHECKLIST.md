# QUICK ACTION CHECKLIST - Fix Deployment in 10 Minutes

## Your Situation
- ✅ Frontend deployed on Vercel (https://cortex-clash.vercel.app)
- ✅ Backend deployed on Render (https://cortex-clash.onrender.com)
- ❌ Google login redirects to old GitHub Pages URL
- ❌ "Failed to connect server" errors
- ❌ Need to fix CORS and OAuth

---

## ACTION 1: Set Environment Variables on Render (3 minutes)

### Go to: https://render.com → Your App → Environment

**Add/Update these 5 variables:**

```
CLIENT_URL=https://cortex-clash.vercel.app
FRONTEND_URL=https://cortex-clash.vercel.app
GOOGLE_CALLBACK_URL=https://cortex-clash.onrender.com/api/v1/auth/google/callback
GOOGLE_CLIENT_ID=<PASTE_YOUR_ID>
GOOGLE_CLIENT_SECRET=<PASTE_YOUR_SECRET>
```

If you don't have Google Client ID/Secret, get them from ACTION 2 first.

**Keep these unchanged:**
- MONGO_URI
- JWT_SECRET
- ML_SERVICE_URL
- NODE_ENV=production
- PORT=5000

**Hit Save** → Render will redeploy automatically

---

## ACTION 2: Get Google OAuth Credentials (2 minutes)

### Go to: https://console.cloud.google.com

1. Click your OAuth 2.0 Client ID credential
2. Copy **Client ID** value (looks like: `xxxxx.apps.googleusercontent.com`)
3. Copy **Client Secret** value (looks like: `GOCSPX-xxxxx`)
4. Save these somewhere safe

---

## ACTION 3: Configure Google Cloud Console (3 minutes)

### Go to: https://console.cloud.google.com → Your OAuth Client

**Add these Authorized JavaScript Origins:**
- `https://cortex-clash.vercel.app`
- `http://localhost:5173`

**Add these Authorized Redirect URIs:**
- `https://cortex-clash.onrender.com/api/v1/auth/google/callback`
- `http://localhost:5000/api/v1/auth/google/callback`

**Hit Save**

---

## ACTION 4: Test Everything (2 minutes)

### Test 1: Backend is running
```bash
curl https://cortex-clash.onrender.com/api/v1/health
# Should see: {"status":"ok"}
```

### Test 2: Try Google Login
1. Go to https://cortex-clash.vercel.app
2. Click "Login with Google"
3. Should redirect to **Google login** (NOT GitHub Pages)
4. After approval, should see your app dashboard
5. ✅ Success!

### Test 3: Try Regular Login
1. Go to https://cortex-clash.vercel.app
2. Try to login with email/password
3. Should see requests going to `https://cortex-clash.onrender.com`
4. Should NOT see "Failed to connect server"

---

## CHECKLIST - Before You're Done

- [ ] All 5 Render env variables set (ACTION 1)
- [ ] Render app is redeploying/ready (check "Logs" tab)
- [ ] Google Client ID copied from Google Console
- [ ] Google Client Secret copied from Google Console
- [ ] Authorized JavaScript Origins updated on Google
- [ ] Authorized Redirect URIs updated on Google
- [ ] Backend health check works (curl test above)
- [ ] Google login redirects to Google (not GitHub Pages)
- [ ] Regular login works without "Failed to connect server"
- [ ] Can see requests going to `cortex-clash.onrender.com`

---

## If Something Goes Wrong

### "Failed to connect server" error

**Quick fix:**
1. Check: `VITE_API_URL=https://cortex-clash.onrender.com` in frontend
2. Check: Backend is running on Render (see green status)
3. Check: `CLIENT_URL=https://cortex-clash.vercel.app` on Render
4. Try: Hard refresh frontend (Ctrl+Shift+R)

**Debug:**
```bash
# Verify backend is up
curl https://cortex-clash.onrender.com/api/v1/health

# Check if it responds
# Should show: {"status":"ok"}
```

### Google login redirects to old URL

**Quick fix:**
1. Check: `FRONTEND_URL=https://cortex-clash.vercel.app` on Render
2. Restart app on Render (click "Restart Service")
3. Clear browser cache/cookies
4. Try login again

**Debug:**
Check Render logs for: `"Google Callback URL: https://cortex-clash.onrender.com/api/v1/auth/google/callback"`
- If it shows old URL, restart the app
- If it shows correct URL, check Google Console settings

### CORS errors in browser console

**Quick fix:**
1. Check: `CLIENT_URL=https://cortex-clash.vercel.app` on Render (exactly!)
2. Wait 30 seconds for Render to fully restart
3. Hard refresh frontend (Ctrl+Shift+R)
4. Try again

---

## Files You Need to Know About

| File | What It Does | Status |
|------|-------------|--------|
| [client/.env.production](client/.env.production) | Frontend config | ✅ Already correct |
| [server/index.js](server/index.js) | CORS config | ✅ Already uses env vars |
| [server/routes/authRoutes.js](server/routes/authRoutes.js) | OAuth redirects | ✅ Already uses env vars |
| [server/config/passport.js](server/config/passport.js) | OAuth setup | ✅ Already uses env vars |

**Bottom line:** Your code is already correct! Just set the environment variables.

---

## 🎯 Summary

**What you're fixing:**
- Google login was redirected to old GitHub Pages because `FRONTEND_URL` wasn't set
- API errors because `CLIENT_URL` wasn't set
- CORS blocking because Vercel URL wasn't recognized

**How you're fixing it:**
- Set 5 environment variables on Render
- Update Google Cloud Console URIs
- Test and verify

**What changes:** 
- **Code:** Nothing! Already uses env vars
- **Config:** Just environment variables

**Time needed:** ~10 minutes

---

## Support

See these docs for more details:
- **Full Deployment Guide:** [VERCEL_RENDER_DEPLOYMENT_FIX.md](VERCEL_RENDER_DEPLOYMENT_FIX.md)
- **Code Reference:** [CODE_REFERENCE_GUIDE.md](CODE_REFERENCE_GUIDE.md)
- **Google OAuth Setup:** [GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md)

---

**🚀 You've got this! Follow the 4 actions above and you'll be fixed.**

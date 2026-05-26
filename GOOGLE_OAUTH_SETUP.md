# Google OAuth Configuration - Step by Step

## Get Your Render Backend URL First

Before you configure Google Cloud, you need your Render backend URL.

**Steps:**
1. Go to https://render.com and sign in
2. Select your app
3. Copy the URL from the top (e.g., `https://cortex-clash.onrender.com`)
4. Use this in the steps below

---

## Step 1: Access Google Cloud Console

1. Go to https://console.cloud.google.com
2. Sign in with your Google account (the one you used to create the project)
3. Select your project from the dropdown at the top
4. If you don't have a project, click **"Create Project"** and name it "Cortex Clash"

---

## Step 2: Enable OAuth 2.0 APIs

1. In left sidebar, click **APIs & Services → Library**
2. Search for **"Google+ API"** (or "Google Identity API")
3. Click on it and click **"Enable"**
4. Wait for it to enable

---

## Step 3: Create OAuth 2.0 Credentials

1. Go to **APIs & Services → Credentials**
2. Click **"+ Create Credentials"** button
3. Select **"OAuth 2.0 Client IDs"**
4. If prompted to configure consent screen:
   - Click **"Configure Consent Screen"**
   - Choose **"External"** (if you're testing) or **"Internal"** (if enterprise)
   - Click **"Create"**

---

## Step 4: Configure OAuth Consent Screen

**If prompted to configure:**

1. **App name:** `Cortex Clash`
2. **User support email:** Your email
3. **App logo:** Optional
4. **Authorized domains:** 
   - Add: `cortex-clash.vercel.app`
   - Add: `cortex-clash.onrender.com`
5. **Developer contact info:** Your email
6. Click **"Save and Continue"**

**Scopes:**
- Default scopes are fine (email, profile)
- Click **"Save and Continue"**

**Test users:**
- Add your email
- Click **"Save and Continue"**

---

## Step 5: Create Web Application Credentials

1. Back on **Credentials** page
2. Click **"+ Create Credentials"** → **"OAuth 2.0 Client ID"**
3. **Application type:** Choose **"Web application"**
4. **Name:** `Cortex Clash Web`
5. Click **"Create"**

A popup will show your credentials:
- **Client ID:** (looks like: `xxxxx.apps.googleusercontent.com`)
- **Client Secret:** (looks like: `GOCSPX-xxxxx`)

**⚠️ Copy these values! You'll need them for Render**

---

## Step 6: Configure Authorized URIs

Still on the credentials page, click on your OAuth client to edit it.

### Add Authorized JavaScript Origins:

Click in the **"Authorized JavaScript origins"** field and add:

```
https://cortex-clash.vercel.app
http://localhost:5173
```

Click **"Add URI"** after each one.

### Add Authorized Redirect URIs:

Click in the **"Authorized redirect URIs"** field and add:

```
https://cortex-clash.onrender.com/api/v1/auth/google/callback
http://localhost:5000/api/v1/auth/google/callback
```

Click **"Add URI"** after each one.

Click **"Save"**

---

## Step 7: Set Environment Variables on Render

1. Go to https://render.com
2. Select your Cortex Clash app
3. Click **"Environment"** tab
4. Add/Update these variables:

| Key | Value |
|-----|-------|
| `GOOGLE_CLIENT_ID` | Paste your Client ID from Step 5 |
| `GOOGLE_CLIENT_SECRET` | Paste your Client Secret from Step 5 |
| `GOOGLE_CALLBACK_URL` | `https://cortex-clash.onrender.com/api/v1/auth/google/callback` |
| `CLIENT_URL` | `https://cortex-clash.vercel.app` |
| `FRONTEND_URL` | `https://cortex-clash.vercel.app` |

5. Click **"Save"**

Render will automatically redeploy your app with the new environment variables.

---

## Step 8: Test Google Login

1. Go to https://cortex-clash.vercel.app
2. Click **"Login with Google"** button
3. You should be redirected to Google's login/consent screen
4. **NOT** to the old GitHub Pages URL
5. After approving, you should be redirected back to your app
6. If successful, you're logged in!

---

## Troubleshooting Google OAuth

### Error: "Redirect URI mismatch"

**Problem:** The callback URL in your code doesn't match what you registered.

**Solution:**
1. Go to Google Cloud Console → Credentials
2. Check your registered redirect URI matches exactly:
   ```
   https://cortex-clash.onrender.com/api/v1/auth/google/callback
   ```
3. Note: Render URL might have changed. Update it if needed.
4. Re-save on Render environment variables

---

### Error: "Invalid Client ID"

**Problem:** `GOOGLE_CLIENT_ID` is not set on Render.

**Solution:**
1. Verify it's in Render environment variables
2. Make sure there are no spaces or typos
3. Check Render logs to see if it's actually loaded:
   - Look for: `"Google Client ID: Loaded"` or `"Missing"`
4. If it says "Missing", the env var wasn't set correctly

---

### Error: User is redirected to old GitHub Pages URL

**Problem:** `FRONTEND_URL` or `CLIENT_URL` is wrong.

**Solution:**
1. On Render, verify these are set correctly:
   - `FRONTEND_URL=https://cortex-clash.vercel.app`
   - `CLIENT_URL=https://cortex-clash.vercel.app`
2. Delete old env variables if they had old URLs
3. Restart the app on Render
4. Try login again

---

### Error: "CORS error" in browser console

**Problem:** Vercel URL is not allowed by backend CORS.

**Solution:**
1. On Render, ensure `CLIENT_URL=https://cortex-clash.vercel.app`
2. Check Render logs for: `Blocked CORS for origin:`
3. Make sure your Vercel URL exactly matches the deployed URL
4. Restart Render app

---

## Quick Verification Checklist

- [ ] Google Client ID obtained from Google Cloud Console
- [ ] Google Client Secret obtained from Google Cloud Console
- [ ] Added `https://cortex-clash.onrender.com/api/v1/auth/google/callback` to Authorized Redirect URIs
- [ ] Added `https://cortex-clash.vercel.app` to Authorized JavaScript Origins
- [ ] Set all 5 env variables on Render (see Step 7 table)
- [ ] Render app redeployed (check it's running)
- [ ] Can access https://cortex-clash.vercel.app
- [ ] Click "Login with Google" → redirects to Google (not GitHub Pages)
- [ ] After approval → redirects back to app (not error page)
- [ ] Successfully logged in to the app

---

## Support Resources

- [Google OAuth Documentation](https://developers.google.com/identity/protocols/oauth2)
- [Google Cloud Console](https://console.cloud.google.com)
- [Render Environment Variables](https://render.com/docs/environment-variables)
- [Vercel Environment Variables](https://vercel.com/docs/concepts/projects/environment-variables)

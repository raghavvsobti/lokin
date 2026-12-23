# Going live: server, web app, sign-in

Four accounts, all free tiers. About 30 minutes. Do them in this order.

## 1. MongoDB Atlas (the database)

1. Sign up at cloud.mongodb.com and create a free M0 cluster.
2. Database Access: add a user with a long random password.
3. Network Access: allow `0.0.0.0/0` (Render's free plan has no fixed IP).
4. Connect, Drivers: copy the `mongodb+srv://...` string and put the password in it. This is `MONGODB_URI`.

## 2. Google sign-in (Google Cloud Console)

1. console.cloud.google.com: create a project, then APIs and Services, OAuth consent screen: External, app name Betterish, your email. Add yourself as a test user while it is in testing.
2. Credentials, Create credentials, OAuth client ID, **Web application**. Authorised JavaScript origins: your Vercel address (step 4) and `http://localhost:8081`. Copy the client id: this is `GOOGLE_WEB_CLIENT_ID`.
3. Create another OAuth client ID, **Android**. Package name: `app.lokin`. SHA-1: printed in the GitHub Actions log of any APK build, step "Signing key fingerprint". It is the standard React Native debug key, so it does not change between builds.

## 3. Render (the API)

1. render.com, New, Blueprint, pick this repo. It reads `render.yaml` and creates `lokin-api` from `server/`.
2. Set the secret env vars it asks for:
   - `MONGODB_URI`: from step 1
   - `GOOGLE_CLIENT_IDS`: the web client id and the Android client id, comma separated
   - `WEB_ORIGINS`: your Vercel address, for example `https://lokin.vercel.app`
3. Deploy. Open `https://<your-service>.onrender.com/health`: it should say `{"ok":true}`. This address is `API_URL`.

The free plan sleeps after 15 minutes idle; the first request after that takes up to a minute. The app waits 20 seconds and tries again on the next sync.

## 4. Vercel (the web app)

1. vercel.com, Add New, Project, import this repo. Framework: Other. `vercel.json` sets the build.
2. Environment variables:
   - `EXPO_PUBLIC_API_URL`: `API_URL` from step 3
   - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: from step 2
3. Deploy. Put the final address into Render's `WEB_ORIGINS` and Google's authorised JavaScript origins.

## 5. The Android app

GitHub repo, Settings, Secrets and variables, Actions, **Variables** tab (not secrets, both values are public):

- `API_URL`: from step 3
- `GOOGLE_WEB_CLIENT_ID`: from step 2

The next APK build (commit message with `apk`) shows "Sign in or create an account" on the first screen and "Sync and web" in Settings.

## What syncs

Every store in the app syncs to your account, settings included, except things about one device: app lock, the notifications inbox, pings switches, search history, the sign-in mode and permissions. Records merge one by one, so edits on the phone and the web both survive; for plain settings the device that changed them last wins.

Not yet: photos, voice recordings, vault document files and other media. They stay on the phone they were added on.

# lokin API

Node 22, TypeScript, Express 5 and MongoDB (official driver). The contract is in `../docs/API.md`.

## Run locally

```bash
cd server
npm install
cp .env.example .env      # then edit it
node --env-file=.env --import tsx src/index.ts
```

Without `MONGODB_URI` (and outside production) the server uses a throwaway in-memory store, so you can try it with no database.

| Script | What it does |
| --- | --- |
| `npm run dev` | Watch mode with tsx |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run `dist/index.js` |
| `npm test` | Vitest and supertest against an in-memory database |
| `npm run typecheck` | Type-check source and tests |

## Environment

| Name | Notes |
| --- | --- |
| `MONGODB_URI` | Atlas connection string. Required when `NODE_ENV=production`; the server refuses to start without it. |
| `MONGODB_DB` | Database name, default `lokin`. |
| `GOOGLE_CLIENT_IDS` | Comma separated web and Android client ids. |
| `WEB_ORIGINS` | Comma separated browser origins allowed by CORS. Requests with no Origin (the phone app) are always allowed. |
| `R2_ACCOUNT_ID` | Your Cloudflare account id. Without it (and the two keys below), photo sync is off; everything else still works. |
| `R2_ACCESS_KEY_ID` | An R2 API token's access key id. Server only, never sent to a phone. |
| `R2_SECRET_ACCESS_KEY` | That token's secret access key. Server only, never sent to a phone. |
| `R2_BUCKET` | A private R2 bucket in that account. Default `lokin-media`. |
| `GIPHY_API_KEY` | Optional. A free GIPHY API key (developers.giphy.com, "Create an API Key", type API). Turns on the funny GIFs on Scroll lock's covers. Without it the covers show the flame and the line only. |
| `AI_ALLOWED_EMAILS` | Who may use lokinAi: account emails with commas between, or `*` for every account. Empty means nobody. Every answer spends your credit and anyone may sign up, so name people. New accounts do not prove their email, so only list addresses that already have a lokin account. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Claude for lokinAi. The model defaults to `claude-haiku-5-5`. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini for lokinAi. The model defaults to `gemini-3.8-flash`. |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` | Any service in the OpenAI chat format. Set all three (the address defaults to OpenAI). |
| `AI_PROVIDER` | `claude`, `gemini` or `openai`: which one answers when several have a key. The app can switch between them. |
| `AI_DAILY_LIMIT` | Model calls a day for one account, default 300. One message can take a few calls. The whole server stops at five times this. |
| `PORT` | Set by Render. Default 3000. |

## MongoDB Atlas

1. Create a free account and an M0 cluster at https://cloud.mongodb.com.
2. Database Access: add a user with a strong password and the `readWriteAnyDatabase` role (or `readWrite` on `lokin`).
3. Network Access: add `0.0.0.0/0` (Render free instances have no fixed IP).
4. Connect, Drivers: copy the `mongodb+srv://...` string and put your user and password in it. Use it as `MONGODB_URI`.
5. Indexes are created on startup. Nothing else to set up.

## Cloudflare R2 (photo sync)

1. Create a free Cloudflare account at https://dash.cloudflare.com, and open R2 Object Storage from the left sidebar (it asks you to "enable" R2 once; the free tier needs no card for the first 10GB).
2. Create a bucket: name it `lokin-media` (or whatever you set `R2_BUCKET` to). Leave it private; there is no "public bucket" toggle to turn on. Photos are served through short-lived signed URLs.
3. Account Home (top right of the R2 page shows your Account ID): copy it as `R2_ACCOUNT_ID`.
4. R2, Manage API Tokens, Create API Token: permission "Object Read & Write", scoped to this bucket if you like. Copy the Access Key ID as `R2_ACCESS_KEY_ID` and the Secret Access Key as `R2_SECRET_ACCESS_KEY` (shown once, so save it now).
5. Nothing else to set up; the server creates no tables here, only objects in that bucket.

## Deploy on Render

1. Push the repo to GitHub.
2. In Render choose New, Blueprint, and pick the repo. It reads `render.yaml` at the repo root. (Or create a Web Service by hand: root directory `server`, build `npm ci --include=dev && npm run build`, start `npm start`, health check `/health`.)
3. Fill in the variables marked as secrets: `MONGODB_URI`, `GOOGLE_CLIENT_IDS`, `WEB_ORIGINS`, and (for photo sync) `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
4. Deploy. Check `https://<service>.onrender.com/health` returns `{"ok":true}`.
5. Set `EXPO_PUBLIC_API_URL` in the app to that URL.

Free Render services sleep when idle, so the first request after a pause is slow.

## Google client ids

1. Open https://console.cloud.google.com, create or pick a project.
2. APIs and Services, OAuth consent screen: configure it (External is fine).
3. Credentials, Create credentials, OAuth client ID, type Web application. Add your web origin (for example `https://lokin.vercel.app`) as an authorized JavaScript origin. Copy the client id.
4. Create another OAuth client ID, type Android, with the app's package name and the SHA-1 of the signing key. Copy the client id.
5. Set `GOOGLE_CLIENT_IDS` to both ids, comma separated. The app sends the ID token it gets from Google to `POST /auth/google`.

## Notes

- Sessions are random 32 byte tokens; only their SHA-256 hash is stored. Nothing sensitive (tokens, passwords, bodies) is logged.
- Login is limited to 10 attempts per 15 minutes per IP and email, kept in memory (one instance).
- `/sync` bodies may be 8 MB; everything else 1 MB.

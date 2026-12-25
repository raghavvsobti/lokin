# Betterish API (server/)

Node 22 + TypeScript + Express + MongoDB (official `mongodb` driver). Deployed on Render from `server/`. The phone app and the web app (Expo web on Vercel) both talk to it.

Base URL: `EXPO_PUBLIC_API_URL` in the app, for example `https://lokin-api.onrender.com`.

All bodies are JSON. Errors are `{ "error": "<code>", "message": "<plain words>" }` with a 4xx or 5xx status.

## Auth

A session is an opaque random token (32 bytes, base64url) sent as `Authorization: Bearer <token>`. The server stores only its SHA-256 hash in `sessions` with `expiresAt` 90 days out, extended on use (sliding) once a day at most. Sign out deletes it.

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/auth/signup` | `{ email, password, name? }` | 201 `{ token, user }` | 400 `invalid_email`, 400 `weak_password` (under 8 chars), 409 `email_taken` |
| POST | `/auth/login` | `{ email, password }` | 200 `{ token, user }` | 401 `bad_credentials` (same message whether the email exists or not), 429 `too_many_attempts` |
| POST | `/auth/google` | `{ idToken }` | 200 `{ token, user }` | 401 `bad_google_token` |
| GET | `/auth/me` | | 200 `{ user }` | 401 `unauthorized` |
| POST | `/auth/logout` | | 204 | 401 |
| DELETE | `/account` | | 204, deletes the user, sessions and all store docs | 401 |

`user` is `{ id, email, name, google: boolean, createdAt }`. Emails are trimmed and lower-cased. Passwords are hashed with bcryptjs (cost 10). Google ID tokens are verified with `google-auth-library` against `GOOGLE_CLIENT_IDS` (comma separated: web client id and Android client id). A Google sign-in with an email that already has a password account links to it (Google verified the email). Login attempts are limited to 10 per 15 minutes per IP plus email.

## Sync

One document per user per store. The client owns merging; the server only stores whole documents with an optimistic revision.

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/sync` | | 200 `{ stores: [{ name, rev, updatedAt }] }` | 401 |
| GET | `/sync/:name` | | 200 `{ name, rev, data, updatedAt }` | 404 `not_found`, 401 |
| PUT | `/sync/:name` | `{ baseRev: number \| null, data: object }` | 200 `{ rev, updatedAt }` | 409 `conflict` with `{ rev, data, updatedAt }` (the current doc), 413 `too_large`, 400 `bad_name`, 401 |

- `:name` matches `^[a-z]{2,24}$`.
- `rev` starts at 1 and goes up by one per accepted PUT. `baseRev: null` means "I have never seen this store": accepted only when no doc exists, else 409.
- `updatedAt` is server time in ms.
- Request bodies up to 8 MB.

## Other

- `GET /health` -> 200 `{ ok: true }` (Render health check; also pings the database).
- CORS: origins in `WEB_ORIGINS` (comma separated, e.g. `https://lokin.vercel.app,http://localhost:8081`). Requests without an Origin (the phone app) are allowed.
- Security headers via `helmet`. No request bodies or tokens in logs.

## Environment (server)

| Name | Example |
| --- | --- |
| `MONGODB_URI` | `mongodb+srv://...` (MongoDB Atlas) |
| `MONGODB_DB` | `lokin` (the live database, never rename it) |
| `GOOGLE_CLIENT_IDS` | `123-web.apps.googleusercontent.com,123-android.apps.googleusercontent.com` |
| `WEB_ORIGINS` | `https://lokin.vercel.app` |
| `PORT` | set by Render |

## Collections

- `users`: `{ _id, email (unique), name, passwordHash?, googleSub? (unique sparse), createdAt }`
- `sessions`: `{ _id, tokenHash (unique), userId, createdAt, expiresAt (TTL index) }`
- `stores`: `{ _id, userId, name, rev, data, updatedAt }`, unique on `(userId, name)`

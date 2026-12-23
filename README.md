# Betterish

Your whole life, a little better. Ish.

A personal life app for Android, built with Expo and React Native.

- Design: `design/screens` (98 live artboards, light and dark)
- Scope and rules: `docs/SCOPE.md`
- Contributor guide: `CLAUDE.md`

## Run

```bash
npm install
npx expo start
```

## Android APK

GitHub Actions builds an APK only when a pushed commit message contains `apk`. The APK lands in the run's artifacts and in a GitHub release named `apk-<commit>`.

## Server

The API lives in `server/` (Node, Express, MongoDB). Contract: `docs/API.md`. Setup, environment and deploy steps (Render, MongoDB Atlas, Google client ids): `server/README.md`. Deployment is described by `render.yaml`.

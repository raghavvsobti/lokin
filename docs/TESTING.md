# Testing

Betterish is built test first. Write the failing test, watch it fail, make it pass, then refactor.

| Level | Tool | Where | Run |
| --- | --- | --- | --- |
| Unit | Jest (jest-expo) | `src/**/__tests__/*.test.ts` | `npm test` |
| Component | React Native Testing Library | `test/screens/*.test.tsx` and `src/features/**/__tests__/*.test.tsx` | `npm test` |
| e2e web | Playwright on the web export | `e2e/web/*.spec.ts` | `npm run build:web && npm run e2e` |
| e2e Android | Maestro on an emulator | `e2e/maestro/*.yaml` | CI, after an APK build |

- Render screens with `renderScreen` from `test/render.tsx`. It wraps the app's providers. `render` is async in RNTL 14, so `await` it.
- Shared mocks live in `test/setup.ts` (AsyncStorage, haptics, notifications, router).
- Seed store state in e2e with `seed(page, { <store>: {...} })` from `e2e/web/fixtures.ts`. The `app` fixture is a signed-in user with the lock off.
- Test IDs in specs (`docs/specs/*.md`) name each test. Put the ID in the test title, for example `it('TODAY-Main-03 shows an empty state', ...)`.
- `npm run verify` runs everything CI runs on the web side.
- Locally, point Playwright at an installed Chromium with `PW_CHROMIUM=<path>`.
- Never put tests in `src/app`: Expo Router turns every file there into a route.

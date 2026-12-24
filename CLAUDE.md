# Betterish

A personal life app for Android (Expo SDK 58, React Native, TypeScript, Expo Router). Read `AGENTS.md` for Expo rules and `docs/SCOPE.md` for every product rule.

## Follow the artifacts

- `design/screens/<Name>.dc.html` holds every screen as it must look, in light and dark (`<Name>Dark.dc.html`). Open them in a browser: they are live, so links, toggles and pills show each state.
- When the scope doc and an artboard disagree, the artboard wins.
- Copy is final. Use the exact words, titles and button labels from the artboard.
- People, numbers and prices on the artboards are sample data. Ship them as the first-run seed so the app looks like the design on day one.

## How the code maps to the canvas

| Canvas helper | Code |
| --- | --- |
| `head()` | `Header` (`title`, `sub`, `back={{ label, to }}`, `right`) |
| App header on tab roots | `TabHeader` (`title`, `sub`, `mid`, `right`) |
| `nav()` floating bar | `Screen tab="today"` (`today`, `people`, `health`, `learn`, `stuff`) |
| `body(x, gap)` | `Screen gap={...}` |
| `card()` | `Card` |
| `hero(card(...), LIME)` | `Hero bg={HERO.lime}` (text inside turns dark automatically) |
| `sec()` / `h2()` / `note()` | `Section` / `H2` / `Note` |
| `group(rows)` | `Group rows={[{ lead, title, sub, trail, to }]}` (`lead` = icon name or node) |
| `btn()` / `nb()` / `lnk()` | `Btn` / `NavBtn` / `IconBtn` |
| `pills()` + `pick()` | `Pills` |
| chip lists | `Chips` (multi) / `Chip` (static) |
| `seg()` | `Seg` |
| `togs()` / `checks()` | `Toggles` / `Checks` |
| `field()` / `namec()` / `labeled()` | `Field` / `NameCard` / `Labeled` |
| `track()` | `Track` |
| `av()` / `flame()` | `Avatar` / `Flame` |
| `ic(I[k])` | `Icon name="k"` (all canvas icons) or `Icon d="<path .../>"` |
| inline SVG drawings | `Art xml="..." size={...}` (copy the inner SVG from the artboard) |

Text: `T size lh w color title`. `title` switches to Gabarito (titles, big numbers). Colors are palette tokens (`ink`, `sub`, `tint`, `fill`, `line`, `card`, `paper`, `onink`, `water`, `danger`) or raw hex.

## Routes

- Every screen file is `src/app/<ArtboardName>.tsx`, for example `src/app/ManifestSession.tsx`.
- Tab roots: `Main` -> `src/app/index.tsx`, `People` -> `squad.tsx`, `Health` -> `glow.tsx`, `Cards` -> `brain.tsx`, `Things` -> `stash.tsx`.
- Today has two tops, picked in Settings (`homeTop`): Sky (default, `src/features/today/SkyTop.tsx`, artboards `design/today-sky`) and Card (the ring, artboards `Main` and `MainDark`). A change to Today must work in both.
- Squad has two tops, picked in Settings (`squadTop`): Orbit (default, `src/features/squad/OrbitStage.tsx`) and Faces (`FaceStrip`). A change to Squad must work in both. A face on a page of faces never gets its own canvas or shared value.
- Everyone is on the map (`src/features/places/where.ts`): a saved city, else a guess with a dashed ring. A guess never glows and never gets a light line. A runtime value must not be exported from `LiveMap.tsx` or `Aura.tsx`: on a device that import resolves to the platform file.
- Skia scenes on Squad and the map stop by themselves. The web has a version made of plain views or map lines.
- The day has three roads on phones, picked in Road style (`road` in `src/features/habits/look.ts`): Full road (default, `RoadFull.tsx`), Side road (`RoadTall` in `Road.tsx`) and Sky bands (`RoadBands.tsx`). Wide web runs it sideways (`RoadWide.tsx`) and professional themes use `RoadPlain.tsx`. A new ride, mark or sky from the Spark shop must draw in all of them.
- The full road draws its picture once (`FullArt.tsx`, plain SVG in tiles). Motion over it is small views that slide or fade, they rest off screen (`useZone`), and springs end (`POP`). Never repaint a page-size canvas per frame. `Screen` scrolls on the UI thread: read it with `usePageScroll`, never with a state update.
- Navigate by artboard name: `go('SupplyItem')`, `to: 'SupplyItem'` on rows and buttons, `back={{ label: 'Glow', to: 'Health' }}` on headers.
- Pass an id with `go('Person', { id })` and read it with `useLocalSearchParams`.

## State

- One persisted zustand store per feature in `src/features/<feature>/store.ts`, made with `persisted('<feature>', ...)` from `@/lib/store`. Seed it with the artboard's sample data.
- Shared: `@/lib/settings` (name, appearance, app lock), `@/lib/inbox` (notifications inbox), `@/lib/notify` (`scheduleDaily`, `usePings`).
- Never edit `src/ui`, `src/theme`, `src/lib` or `src/app/_layout.tsx` from a feature. Put feature parts in `src/features/<feature>/`.

## The name

The app was called lokin until December 2026. It is Betterish now, and the flame and its AI are Flick. Some ids keep the old name on purpose, because phones already hold them. Never rename these:

- The package id `app.lokin`, the Kotlin packages under it, the EAS slug and the widget names (`LokinShortcuts`, `LokinQuickLog`).
- Storage keys (`lokin.<store>`), SecureStore keys and keychain services, vault encryption labels, notification ids (`lokin:`) and notification channels.
- The link scheme `lokin://`, which still opens the app next to `betterish://`.
- The API host, the web host, the database and the media bucket.

Flick is drawn once, in `src/theme/flick.ts`. `node scripts/make-icons.mjs` draws every icon from it.

## Checks

- `npx tsc --noEmit` must pass.
- `npx expo export -p web` must bundle.
- Long text wraps. Nothing truncates names. Touch targets are at least 44.

## APK

CI type-checks every push. It builds an Android APK only when the pushed commit message contains `apk`, then attaches it to a GitHub release. Never put `apk` in a commit message unless an APK is wanted.

## Website download links

The website must always offer the newest app. `site/download.js` is the only place that holds download addresses.

- Every download button has `data-download="<name>"`, with a matching entry in `site/download.js`. Never write an address with a version or build number into a page.
- The page looks up the newest `apk-<commit>` release on GitHub at each visit. A new build needs no website change.
- If you change a release tag, a file name or where a workflow publishes builds, change `site/download.js` in the same commit.
- To pin a build or move to a store, set `url` for that entry.
- After a release, open the site and check that the button downloads the new build.

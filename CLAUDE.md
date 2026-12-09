# lokin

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
- Navigate by artboard name: `go('SupplyItem')`, `to: 'SupplyItem'` on rows and buttons, `back={{ label: 'Glow', to: 'Health' }}` on headers.
- Pass an id with `go('Person', { id })` and read it with `useLocalSearchParams`.

## State

- One persisted zustand store per feature in `src/features/<feature>/store.ts`, made with `persisted('<feature>', ...)` from `@/lib/store`. Seed it with the artboard's sample data.
- Shared: `@/lib/settings` (name, appearance, app lock), `@/lib/inbox` (notifications inbox), `@/lib/notify` (`scheduleDaily`, `usePings`).
- Never edit `src/ui`, `src/theme`, `src/lib` or `src/app/_layout.tsx` from a feature. Put feature parts in `src/features/<feature>/`.

## Checks

- `npx tsc --noEmit` must pass.
- `npx expo export -p web` must bundle.
- Long text wraps. Nothing truncates names. Touch targets are at least 44.

## APK

CI type-checks every push. It builds an Android APK only when the pushed commit message contains `apk`, then attaches it to a GitHub release. Never put `apk` in a commit message unless an APK is wanted.

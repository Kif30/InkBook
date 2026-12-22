# Development guide

## Workspaces

The root npm workspace owns the shared lockfile and command shortcuts. `desktop` and `website` have isolated package manifests. Run `npm ci` once at the root.

## Desktop architecture

- `desktop/src/main/` — Electron lifecycle, SQLite persistence, PDF printing, OAuth, and Drive operations.
- `desktop/src/preload/` — narrow context-isolated IPC API.
- `desktop/src/renderer/` — React app, Zustand store, editor, styles, PDF HTML generator, and Help/Note Builder UI.
- `desktop/src/shared/` — global renderer type declarations shared across renderer files.
- `desktop/assets/` — packaged app icon.
- `desktop/tests/` — database schema, font registration, PDF template, and website source checks.

Renderer code uses the preload bridge; it does not receive Node integration. Local data remains in the Electron user data directory, outside the repository.

## Website architecture

`website/src/pages` contains the static HTML pages, `website/src/styles` the shared responsive stylesheet, `website/src/utils` the page behavior, and `website/public` icons and public assets. The build script copies these into `website/dist`; do not hand-edit generated output.

## Commands

- `npm run dev --workspace inkbook` — Vite renderer dev server.
- `npm run desktop` — build and start the Electron app.
- `npm test` — desktop and site tests.
- `npm run build` / `npm run build:website` — production builds.
- `npm run package:win` — Windows installer.

Google OAuth, release hosting, and the public download manifest are configured separately. See the relevant docs before changing those integrations.

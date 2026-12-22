# InkBook

InkBook is an offline-first Windows notebook desktop app plus a standalone product website. The desktop app uses Electron, React, TypeScript, TipTap, Zustand, and SQLite. Local autosave is always enabled; optional Google Drive sync is configured separately.

## Repository layout

- `desktop/` — Electron main/preload, React renderer, app assets, tests, Python SDK, and installer config.
- `website/` — static public site source, assets, website build and preview scripts.
- `docs/` — installation, OAuth, development, release and product documentation.
- `scripts/` — workspace-level release helpers.
- `release/` — generated Windows installer output; see `release/README.md`.
- `recovery/` — local recovery backups from prior work. These may contain notebook data and are ignored by Git; do not delete them as build cleanup.

## Development setup

Install Node.js 20 or newer, then run `npm ci` at the repository root. The workspaces share the root `node_modules` and lockfile.

### Run the desktop app

In one terminal, run `npm run dev --workspace inkbook`. For the packaged desktop build, run `npm run desktop`. `npm run build` type-checks renderer and Electron code and creates `desktop/dist` and `desktop/dist-electron`.

### Run the website

Run `npm run build --workspace inkbook-website`, then `npm run preview:website` from the root. Website source is in `website/src` and `website/public`; generated static files go to the ignored `website/dist` directory.

### Tests and packaging

- `npm test` runs the desktop and website suites.
- `npm run test:all` runs tests and both builds.
- `npm run package:win` creates an NSIS installer under `release/`.
- `npm run publish:website-download` verifies `INKBOOK_DOWNLOAD_URL` over HTTPS, checks the executable header, writes the website download manifest, and rebuilds the static site.

For full setup, OAuth, deployment, and release instructions, see the guides in `docs/`.

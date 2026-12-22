# InkBook product upgrade setup

## Desktop build

- `npm ci`
- `npm run build`
- `npm test`
- `npm run package:win`

The Windows build uses the existing electron-builder NSIS pipeline. It creates a per-user installer with InkBook branding and icon, Start Menu and desktop shortcuts, and it preserves user data when the app is uninstalled. The current installer is unsigned. A clean-machine installation and startup check still needs a separate Windows VM.

## Google Drive OAuth configuration

InkBook is a public desktop OAuth client. It uses the installed-app loopback redirect and PKCE; do not create or embed a client secret. In Google Cloud:

1. Create a project, enable the Google Drive API, and configure the OAuth consent screen and test users/publishing status.
2. Create an OAuth client with application type **Desktop app**.
3. Copy its client ID (ending in `.apps.googleusercontent.com`) into a JSON file named `google-oauth-client.json` beside InkBook's local `inkbook.sqlite` database, with this shape:

```json
{"clientId":"YOUR_DESKTOP_CLIENT_ID.apps.googleusercontent.com"}
```

The client ID is public app configuration; user refresh/access tokens are encrypted using Electron `safeStorage` before they are written to the user's app data folder. InkBook requests `drive.file` and profile identity scopes. A user's Google password is never handled by InkBook.

In Storage & account, the user can connect, disconnect, choose local/Drive/both, and sync. Local autosave continues when Drive is unavailable. The sync stores the notebook library in a dedicated InkBook Drive folder. Concurrent edits preserve changed notebook versions as conflict copies. Review Google's verification/consent requirements and test with an approved OAuth project before distributing this feature. Live login, token refresh, Drive upload, offline reconnection, and conflict behavior have not been exercised without project credentials.

## Website

The standalone responsive website is in `website/`. Serve that directory with any static host. It uses an illustrated product preview; it is not a captured app screenshot. The Windows download action stays disabled until a real release manifest exists. After publishing the installer to HTTPS hosting, run `npm run publish:website-download` with `INKBOOK_DOWNLOAD_URL` set to the installer URL. This verifies the URL and executable header, writes `website/public/download.json`, and rebuilds the website:

```json
{"url":"https://downloads.example.com/InkBook-0.2.0-Windows-Setup.exe","version":"0.2.0","size":"Installer size","minimumWindows":"Windows 10 or later"}
```

Only set the URL to the actual hosted installer. Keep the manifest and release version in sync. Legal pages contain starter copy and require review before commercial publication.

## PDF export

Notebook PDF export renders every active page through Electron `printToPDF` with backgrounds enabled. The export CSS now includes all 24 non-blank notebook paper patterns, page-specific sizes, embedded handwriting fonts, and drawing layers. Print-friendly mode intentionally removes paper patterns; normal mode preserves them. Automated checks cover template CSS and page enumeration. Pixel-level PDF comparison for each pattern is still required in a normal Electron Windows runtime.

# Google OAuth and Drive setup

InkBook uses Google's installed desktop OAuth flow with PKCE, a loopback callback, and the `drive.file` scope. It does not embed a client secret or collect a Google password.

## Google Cloud project

1. Create or select a Google Cloud project.
2. Enable the Google Drive API.
3. Configure the OAuth consent screen, app name, support contact, policy links, test users, and publishing status.
4. Create an OAuth client with application type **Desktop app**.
5. Complete any Google verification required before public use of the requested scopes.

## Configure a development machine

Create `google-oauth-client.json` in the same per-user InkBook data directory as `inkbook.sqlite`:

```json
{"clientId":"YOUR_DESKTOP_CLIENT_ID.apps.googleusercontent.com"}
```

The client ID can also be supplied in `INKBOOK_GOOGLE_CLIENT_ID`. Do not store the client secret (desktop apps cannot protect one). InkBook encrypts refresh/access tokens using Electron `safeStorage` and saves them outside the project. The account can be disconnected from Storage & account settings.

## Drive behavior

InkBook creates its own Drive folder and a library JSON file. Local saving continues while offline. Once online, sync resumes automatically. Conflicting notebook changes are kept as separate conflict copies instead of silently overwriting one version.

Test sign-in, refresh/revocation, new and existing Drive files, large resumable uploads, offline/reconnect, concurrent edits, and restore with a real test project before publishing. This repository does not contain a configured client ID, and live account testing is not part of the automated suite.

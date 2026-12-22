# Install InkBook

## Windows installer

Build or download the verified installer named `InkBook-<version>-Windows-Setup.exe`, run it, and follow the per-user setup wizard. Setup can add desktop and Start Menu shortcuts. The current installer is unsigned, so Windows may display its standard publisher warning until the release is code-signed.

Uninstalling InkBook leaves the user's app data in place. The database and Google session are stored in Electron's per-user data directory. Do not delete that directory when removing the application if notebooks need to be recovered.

## First launch and local storage

InkBook saves automatically to local SQLite. No account is required. Use the app's **Back up** control to create an independent backup before changing devices or restoring data.

## Google Drive

Google sign-in is optional. A publisher or administrator must configure the Desktop OAuth client ID first; see `GOOGLE_OAUTH_SETUP.md`. The OAuth client ID is public configuration, but user tokens and databases are not. Never put tokens or user data into the installer or source repository.

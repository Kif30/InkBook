# Build and release

## Local validation

Run `npm ci`, `npm test`, `npm run build`, and `npm run build:website`. `npm run package:win` builds the Windows x64 NSIS installer with the icon and user-data-preserving uninstall configuration. The artifact is written to `release/` and ignored by Git.

## Publish an installer

1. Increment the version in `desktop/package.json` and update `website` release notes if needed.
2. Run `npm run package:win` on Windows.
3. Test install, launch, upgrade, uninstall, and data preservation on a clean Windows VM. Code-sign the installer for public distribution.
4. Upload the actual EXE to HTTPS release hosting (for example, a GitHub Release asset).
5. Set `INKBOOK_DOWNLOAD_URL` to the hosted EXE URL and run `npm run publish:website-download`. The script checks the response, size, HTTPS URL, and `MZ` executable header, writes `website/public/download.json`, and builds the website.
6. Deploy the contents of `website/dist` to the public site host.

No public release URL or site host is configured in this repository, so the website download control stays disabled until this process completes.

## Prepare GitHub Release v0.2.0

The repository does not publish releases automatically. From a clean Windows checkout:

1. Confirm the version in `desktop/package.json`, `website/src/pages/index.html`, and `website/public/download.json` (the download manifest must remain absent until the asset is uploaded and verified).
2. Build with `npm ci`, `npm test`, `npm run build`, `npm run build:website`, then `npm run package:win`.
3. Verify the installer on a clean Windows 10/11 VM: install, launch, shortcuts, restart, uninstall, and confirm the InkBook user data directory remains intact. The NSIS config explicitly sets `deleteAppDataOnUninstall: false`.
4. Hash the exact installer that will be uploaded:

   ```powershell
   Get-FileHash .\release\InkBook-0.2.0-Windows-Setup.exe -Algorithm SHA256
   ```

   Publish the returned SHA-256 alongside the asset (for example, as `SHA256SUMS.txt`). Recompute it after any rebuild.
5. Create a GitHub Release tagged `v0.2.0`, attach the installer and checksum, and use the prepared notes in `docs/RELEASE_NOTES_v0.2.0.md`. Do not claim code signing unless the shipped EXE is signed and verified.
6. Verify the uploaded asset by downloading it from the public release URL, checking its size and SHA-256 against the local file, then set `INKBOOK_DOWNLOAD_URL` to that exact HTTPS asset URL and run `npm run publish:website-download`.

## Deploy to Cloudflare Pages

1. Create a Cloudflare Pages project and connect the repository (or upload the built static output).
2. For a repository-root build, use `website` as the root directory, `npm run build` as the build command, and `dist` as the output directory. This website is static HTML/CSS/JS; no server-side environment variables are required at runtime.
3. To enable the installer link, prepare `website/public/download.json` with `npm run publish:website-download` after the hosted release asset is verified. The script reads `INKBOOK_DOWNLOAD_URL`, validates the HTTPS response and Windows executable signature, writes the manifest, and rebuilds the site. Commit/deploy that generated manifest with the site.
4. In Cloudflare Pages, add the production custom domain, follow the presented DNS record instructions, and wait for the domain and HTTPS certificate checks to pass. Do not publish a download URL before its release asset is publicly reachable and verified.
5. For each new app release, repeat installer verification and checksum generation, upload the versioned asset, update release copy, generate the website manifest with its verified URL, and redeploy `website/dist`.

## CI

The Windows GitHub Actions workflow runs desktop and website tests/builds and uploads the installer as an artifact. It does not publish to a release or website automatically and needs no publishing secrets. A release is blocked until the Electron PDF visual test passes on a supported Windows runner and the install/upgrade/data-preservation checks have been completed on a clean VM.

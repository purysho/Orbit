# Orbit — Handoff

Last updated: 19 December 2026 (authoring session in the Freecode cloud workspace; files live in this workspace, not on your computer).

## Owner upload package
- `Orbit-source.zip` (39 files, verified) contains the full GitHub-ready source — no `node_modules/`, `dist/`, `wrangler.jsonc` or `freecode.jsonc`. Extract it into the new `purysho/Orbit` repo folder and commit file by file (GitHub's web uploader cannot unpack ZIPs).
- Repo front page redesigned in the EduBoard/Mosaic shape (owner request, 19 Dec 2026): shields.io download badges with platform icons (linked to `releases/latest/download/…`), hero banner (`public/icons/social-preview.png`, also the About-panel social image), and a Screenshots table using **real captures** from `scripts/capture-screenshots.mjs` (`npm run capture:screenshots`, demo data only) in `public/screenshots/` (preview, presentation, Chinese, phone). E2E suite verified green locally (3/3) after installing Chromium deps.
- CI typecheck fixed (owner report, 19 Dec 2026): `tsc` previously printed help and exited 1 because there was no `tsconfig.json` and TypeScript was not a dependency. Added `tsconfig.json` (`tsc -p tsconfig.json`, syntax-check of the JS sources) and `typescript` to devDependencies + lockfile; `npm run typecheck`, `npm test` (14 tests) and `npm run build` all pass locally.
- E2E completed: `tests/e2e.spec.js` (demo → generate → present → finish, pause/resume, Chinese toggle, download-panel links), `playwright.config.js` serving the production `dist/` via `scripts/serve-dist.mjs` (matches Pages), and CI already installs Chromium with `--with-deps` before `npm run test:e2e`. The e2e suite could not execute in the authoring sandbox (missing OS libraries for headless Chromium, install blocked) — it must be confirmed green in GitHub Actions; that is the authoritative run. Locally: `npx playwright install --with-deps chromium && npm run test:e2e`.
- After upload: Settings → Pages → Source: **GitHub Actions**, then push `main` to deploy. Push tag `v1.0.0` to publish desktop installers. See `docs/testing.md` for the post-upload test checklist.

## Verified in this workspace
- Pairing engine unit/property tests (`tests/domain.test.js`): circle-method no-repeat cycles, odd bye/trio, determinism, exclusions incl. infeasible case, absent handling, swaps, CSV injection neutralisation, CSV import, 100-student stress. Run: `npm ci && npm test` (Vitest).
- The web app builds (`npm run build` passes in CI-style Linux run) and renders in the preview: home screen and demo-roster loading were visually confirmed. The full automated click-through (configure → generate → present → finish) could not be completed in the authoring preview because each browser check starts with fresh storage — run `npm run test:e2e` locally/CI to verify that flow, and capture real screenshots into `public/screenshots/` then.
- Download asset names are asserted equal across `public/downloads.js`, `electron-builder.yml`, the release workflow matrix, and the README table (unit test).

## Not yet verified — needs the GitHub owner
1. **Repository does not exist yet** at `github.com/purysho/Orbit` (spec lookup 19 Dec 2026 returned 404). Nothing has been pushed; credentials are not available in this workspace. To publish:
   ```bash
   gh repo create purysho/Orbit --public --source . --push   # or create it in the browser, then:
   git add -A && git commit -m "Orbit v1.0.0"
   git remote add origin https://github.com/purysho/Orbit.git
   git push -u origin main
   ```
   Then in the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**. Push to `main` deploys `https://purysho.github.io/Orbit/` via `.github/workflows/pages.yml`.
2. **First release (one click, once tagged):**
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   ```
   This runs the desktop matrix (Windows x64 NSIS, macOS arm64 + x64 DMGs on separate runners, Linux AppImage + DEB), smoke-tests each unpacked app headlessly, verifies SHA-256 checksums, refuses to overwrite an existing release, and publishes the GitHub Release with `Orbit-Windows-x64-Setup.exe`, `Orbit-macOS-arm64.dmg`, `Orbit-macOS-x64.dmg`, `Orbit-Linux-x64.AppImage`, `Orbit-Linux-x64.deb`, `SHA256SUMS.txt`. **Until this tag is pushed, every download button (site + README) returns 404** — this is expected playbook mistake #6, not a bug. After publishing, verify each URL:
   ```bash
   for f in Orbit-Windows-x64-Setup.exe Orbit-macOS-arm64.dmg Orbit-macOS-x64.dmg Orbit-Linux-x64.AppImage Orbit-Linux-x64.deb SHA256SUMS.txt; do
     curl -sI -L -o /dev/null -w "$f -> %{http_code}\n" "https://github.com/purysho/Orbit/releases/latest/download/$f"
   done
   ```
   A manual *Run workflow* on `main` builds candidate installers as artifacts only and does **not** publish a Release (by design — see `docs/release.md`).
3. **Native install/launch verification per OS** (Windows SmartScreen flow, macOS Gatekeeper/right-click-Open, Linux AppImage run) can only be done on real machines or by trusting the CI `--smoke` results recorded in the workflow run. Do not claim "verified on macOS" until someone has launched it there.
4. **Signing/notarisation**: none. Installers are unsigned (macOS ad-hoc signed per bundle). If you later buy certificates, set `CSC_LINK`/`CSC_KEY_PASSWORD`/`WIN_CSC_*` repository secrets and the same workflows will sign.

## Known limitations (honest list)
- Persistence uses `localStorage` (JSON, single key `orbit-v1`) rather than IndexedDB — simpler and adequate for ≤100 students, but there are no cross-tab locks; two tabs editing at once can overwrite each other.
- Pairing generation runs on the main thread synchronously; with exclusions and 60–100 students it is bounded (node budget) but may briefly block. A Web Worker is the documented upgrade path.
- The search distinguishes "proven infeasible" (backtracking exhausted) from "budget exhausted"; the UI surfaces the message either way and never relaxes exclusions silently.
- Timer recovery: on reload/sleep the session restores **paused** with a recovery banner — by design, so phases never auto-advance unseen.
- Accessibility: designed to WCAG 2.2 AA targets (44px targets, visible focus, aria-live phase announcements, no colour-only roles) but not certified; a manual screen-reader pass is still worthwhile.
- GitHub Pages content may be slow/unreachable from some regions; the desktop apps are the offline alternative.

## Recovery commands
- Pages blank after deploy: hard-refresh (Ctrl/Cmd+Shift+R) — Pages caches HTML for 10 min; the in-page boot fallback offers a reload link.
- Bad release: delete the GitHub Release, fix, bump version, re-tag. Never move a published `v1.0.0` tag silently.
- Rebuild locally: `npm ci && npm run build`; serve `dist/` under `/Orbit/` to reproduce Pages subpath behaviour.

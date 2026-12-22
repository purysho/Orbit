# Orbit

**New partners. New conversations. More opportunities to speak.**
Timed speaking rounds with fair, rotating partners for language classrooms — paste a roster, mark who's present, and Orbit generates the pairings. It runs entirely on your device: no account, no student devices, no internet needed during the lesson.

### ▶ [Open Orbit — live web app](https://purysho.github.io/Orbit/)

## Download

[![Download Orbit for Windows x64](https://img.shields.io/badge/Download-Windows%20x64-0067c0?style=for-the-badge)](https://github.com/purysho/Orbit/releases/latest/download/Orbit-Windows-x64-Setup.exe)
[![Download Orbit for macOS (Apple Silicon)](https://img.shields.io/badge/Download-macOS%20(Apple%20Silicon)-2f2f2f?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/purysho/Orbit/releases/latest/download/Orbit-macOS-arm64.dmg)
[![Download Orbit for macOS (Intel)](https://img.shields.io/badge/Download-macOS%20(Intel)-2f2f2f?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/purysho/Orbit/releases/latest/download/Orbit-macOS-x64.dmg)
[![Download Orbit for Linux AppImage](https://img.shields.io/badge/Download-Linux%20AppImage-fcc624?style=for-the-badge&logo=linux&logoColor=black)](https://github.com/purysho/Orbit/releases/latest/download/Orbit-Linux-x64.AppImage)
[![Download Orbit for Debian and Ubuntu](https://img.shields.io/badge/Download-Debian%20%2F%20Ubuntu-a80030?style=for-the-badge&logo=debian&logoColor=white)](https://github.com/purysho/Orbit/releases/latest/download/Orbit-Linux-x64.deb)

The Windows installer is one-click (per-user, no admin rights). macOS and Linux builds are unsigned/ad-hoc signed, so the first launch shows a warning — see [Desktop installers](#desktop-installers) below. Verify your download with the [SHA-256 checksums](https://github.com/purysho/Orbit/releases/latest/download/SHA256SUMS.txt), or browse [all releases](https://github.com/purysho/Orbit/releases).

> **Status:** the download badges go live with the first `v1.0.0` Release — push the tag and GitHub Actions builds, smoke-tests and publishes all five installers. Until then the links return 404; see [HANDOFF.md](HANDOFF.md).

Orbit helps a teacher run repeated speaking rounds with changing partners — no manually drawing names or rearranging lists. Paste a roster, choose 4 rounds of 90 seconds, preview the pairings, project them, start the timer, and rotate. Everything is stored only on your device.

![Orbit — New partners. New conversations.](public/icons/social-preview.png)

## Screenshots

Genuine captures of the built app, taken with Playwright Chromium using the fictional demo class.

| Preview: every round, no repeats | Presentation: projector view | 中文 interface |
| --- | --- | --- |
| ![Orbit preview showing four rounds of pairings with prompts](public/screenshots/preview.jpg) | ![Orbit presentation view with a large prompt, round number and countdown](public/screenshots/presentation.jpg) | ![Orbit running in Simplified Chinese](public/screenshots/chinese.jpg) |

More: [roster setup](public/screenshots/roster.jpg) · [phone](public/screenshots/phone.jpg)

## Status

- **Version:** 1.0.0 · **Repository:** purysho/Orbit · **Live app:** https://purysho.github.io/Orbit/
- **Verified:** 14 unit/property tests + 3 Playwright acceptance tests pass; production build passes; pairing engine validated independently.
- **Not yet done:** first `v1.0.0` tag → desktop Release (badges above activate then); installer signing/notarisation; native launch checks on real Windows/macOS machines.

## What Orbit does

## First steps in the app

1. **Load the demo lesson** — a fictional roster and a complete sample activity, no setup needed. Or paste your own roster (one name per line; Chinese names welcome) / import a CSV with a `displayName` column, and mark who is present. Duplicate names are kept and shown as *Sam (1), Sam (2)*.
2. **Configure**: rounds (1–20), speaking time, changeover, simultaneous conversation or alternating A/B turns, trio or rotating bye for odd numbers, optional pair exclusions, seed and prompt order. Expected total duration is shown as you type.
3. **Preview** every round — pairs, trios, byes, repeated-partner warnings and role balance. Swap students within a future round if you need to; every swap is validated.
4. **Present**: large prompt, round number, countdown, current partners and clear A/B role labels. Space starts/pauses, ← → move between rounds, F is fullscreen. Between rounds you can update attendance — future rounds regenerate, completed history never changes.
5. **Finish**: summary of distinct partners, repeats and byes, then export the plan as CSV, print it, or save a JSON backup.

## Quick start

```bash
npm ci
npm run verify        # unit tests + production build
npm run test:e2e      # browser acceptance tests (demo flow, 中文 toggle, download links)
```

Requires Node 22+.

## Install as an app / Desktop installers

- **Browser / PWA:** open the live site once while online; the service worker then caches everything for offline lessons.
- **Windows (x64):** `Orbit-Windows-x64-Setup.exe` — one-click, per-user NSIS install (no admin). unsigned: SmartScreen may appear → *More info → Run anyway*.
- **macOS:** pick your chip — `Orbit-macOS-arm64.dmg` (Apple Silicon) or `Orbit-macOS-x64.dmg` (Intel). Ad-hoc signed, unsigned by a paid certificate: right-click the app → *Open* on first launch.
- **Linux (x64):** `Orbit-Linux-x64.AppImage` (portable; run `chmod +x` first) or `Orbit-Linux-x64.deb` for Debian/Ubuntu.

Note: GitHub Pages can be slow or unreachable from some networks (including parts of mainland China) — the desktop apps work fully offline once installed.

## Data and privacy

See [docs/privacy.md](docs/privacy.md). Short version: display names only, stored locally on your device; no backend, analytics or telemetry. Local storage is not encryption, so use pseudonyms where possible and erase data on shared computers (Settings → *Erase all Orbit data*).

## Project layout

```
public/      the app (pairing engine, teacher workflow, i18n, PWA, screenshots)
electron/    desktop shell (private orbit:// protocol, sandboxed, no IPC)
scripts/     screenshot capture + after-pack signing hook
tests/       unit/property tests + Playwright acceptance tests
docs/        architecture, privacy, testing, release
.github/     CI, Pages and desktop-release workflows
```

## Documentation

- [Architecture](docs/architecture.md) · [Privacy](docs/privacy.md) · [Testing](docs/testing.md) · [Release & shipping](docs/release.md) · [Handoff](HANDOFF.md)

## How Orbit pairs fairly

For even rosters the circle method guarantees every pair meets exactly once across a full cycle. Odd numbers use a rotating bye, or a balanced trio where all three pairwise meetings honestly count as repeats. Exclusions are hard constraints — Orbit never silently relaxes them, and keeps your last valid plan if an attendance change makes a round impossible.

## License

MIT — see [LICENSE](LICENSE). © Purysho.

<!-- purysho-education-collection -->
## Purysho education collection

Explore the [classroom tool catalogue](https://purysho.github.io/#tools) and [developer portfolio](https://github.com/purysho). Consult this repository's licence, release notes and limitations before deployment.

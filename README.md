# Orbit
New partners. New conversations. More opportunities to speak.

[Launch Orbit in your browser](https://purysho.github.io/Orbit/)

## Download Orbit

| Platform | One-click download |
| --- | --- |
| Windows (64-bit) | [Download EXE](https://github.com/purysho/Orbit/releases/latest/download/Orbit-Windows-x64-Setup.exe) |
| macOS (Apple Silicon) | [Download DMG](https://github.com/purysho/Orbit/releases/latest/download/Orbit-macOS-arm64.dmg) |
| macOS (Intel) | [Download DMG](https://github.com/purysho/Orbit/releases/latest/download/Orbit-macOS-x64.dmg) |
| Linux (64-bit, portable) | [Download AppImage](https://github.com/purysho/Orbit/releases/latest/download/Orbit-Linux-x64.AppImage) |
| Debian / Ubuntu (64-bit) | [Download DEB](https://github.com/purysho/Orbit/releases/latest/download/Orbit-Linux-x64.deb) |

[Verify SHA-256 checksums](https://github.com/purysho/Orbit/releases/latest/download/SHA256SUMS.txt) · [All releases](https://github.com/purysho/Orbit/releases)

> **Status:** desktop downloads become available after the first `v1.0.0` tag is pushed and the *Build desktop installers* workflow publishes the Release. Until then the links above will 404 — see [HANDOFF.md](HANDOFF.md).
> Installers are unsigned: Windows may show SmartScreen (*More info → Run anyway*); on macOS, right-click the app → *Open* on first launch. Linux AppImage: `chmod +x Orbit-Linux-x64.AppImage` then run it.

Orbit helps a teacher run repeated speaking rounds with changing partners — no accounts, no student devices, and no internet needed during the lesson. Paste a roster, mark who is present, choose rounds and timing, preview the pairings, project them, start the timer, and rotate. Everything is stored only on your device.

## Screenshots

> Screenshots are not yet captured in this repository — run the app locally (see *Build from source*) and capture the presentation, preview and phone views into `public/screenshots/` before adding them here. Never add mock-ups.

## Quick start

1. Open Orbit in your browser (or install the desktop app).
2. **Load the demo lesson** — a fictional roster and a complete sample activity, no setup needed. Or paste your own roster (one name per line) / import a CSV with a `displayName` column, and mark who is present.
3. **Configure**: rounds (1–20), speaking time, changeover, simultaneous or alternating A/B turns, trio or rotating bye for odd numbers, optional pair exclusions and prompt sequence.
4. **Preview** every round; swap students within a future round if you need to. Warnings call out repeated partners.
5. **Present**: large prompt, partners, clear A/B roles and a deadline-based timer. Space pauses/resumes, ← → move between rounds, F is fullscreen.
6. **Finish**: summary of partners and repeats, then export the plan as CSV, print it, or save a JSON backup.

## What it does well

- **Fair pairings**: for even rosters the circle method guarantees every pair meets exactly once across a full cycle. Odd numbers use a rotating bye or a balanced trio (trio encounters are honestly counted as repeats). Exclusions are hard constraints — Orbit never silently relaxes them, and keeps your last valid plan if attendance changes make a round impossible.
- **Classroom-ready presentation**: 16:9-friendly, large type, group numbers for big classes, optional locally generated chime (no external audio), reduced-motion support, and recovery to a paused state after reload/sleep.
- **Bilingual**: full British English / 简体中文 interface, projector language toggle (English, 中文, or both), and 12 original sample prompts with translations and sentence starters.
- **Private by design**: no backend, no analytics, no telemetry, no remote fonts or CDN assets at runtime. Data lives in your browser/device storage; local storage is not encryption, so use pseudonyms where possible and erase data on shared computers (Settings).

## Install as an app

- **Browser / PWA**: open the live site once while online; the service worker then caches the app for offline lessons.
- **Desktop**: use the one-click installers above. Windows is a per-user NSIS setup (no admin rights). macOS ships separate Apple Silicon and Intel DMGs (ad-hoc signed, unsigned by a paid certificate). Linux offers a portable AppImage and a `.deb` for Debian/Ubuntu.
- Note: GitHub Pages may be unreachable from some networks (including parts of mainland China) — the desktop apps work fully offline once installed.

## Data and privacy

See [docs/privacy.md](docs/privacy.md). Short version: display names only, stored locally; exports are yours to handle carefully; Settings → *Erase all Orbit data* removes everything on the device.

## Build from source

Requires Node 22+.

```bash
npm ci
npm run verify        # tests + build
npm run test:e2e      # browser acceptance tests (needs Playwright browsers)
npm run desktop:build # installer for the current OS only
```

On a `v*` tag whose number matches `package.json`, GitHub Actions builds all five installers, smoke-tests each unpacked app, verifies SHA-256 checksums, and publishes a GitHub Release. A manual workflow_dispatch run builds candidate installers as artifacts only — it does **not** publish a Release.

## Project layout

```
public/      the app (domain engine, UI, i18n, prompts, PWA)
electron/    desktop shell (private orbit:// protocol, sandboxed)
tests/       unit/property tests + Playwright acceptance tests
docs/        architecture, privacy, testing, release
.github/     CI, Pages and desktop-release workflows
```

## Documentation

- [Architecture](docs/architecture.md) · [Privacy](docs/privacy.md) · [Testing](docs/testing.md) · [Release & shipping playbook](docs/release.md) · [Handoff](HANDOFF.md)

## License

MIT — see [LICENSE](LICENSE). © Purysho.

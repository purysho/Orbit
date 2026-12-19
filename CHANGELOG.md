# Changelog

## 1.0.0 — first release (pending tag push)

### Added
- Teacher workflow: roster (paste/CSV import with preview, duplicates disambiguated, attendance), configure (rounds, timing, simultaneous/alternating, trio/bye, exclusions, seed, prompt order), preview with validated swaps and repeat warnings, projector presentation with deadline timer, between-round attendance changes that regenerate future rounds only, finish summary with CSV/print/JSON exports.
- Pairing engine: seeded circle method (no repeats across a full cycle for even rosters), fair trio merging, rotating bye, bounded exclusion search that never silently relaxes constraints, independent plan validation.
- 12 bilingual sample prompts with sentence starters; projector language toggle; full en-GB / 简体中文 UI.
- Local-first persistence with paused-state recovery after reload/sleep; offline PWA service worker.
- One-click desktop installers (Windows x64 NSIS, macOS arm64/x64 DMG, Linux AppImage + DEB) built and smoke-tested by GitHub Actions, with SHA-256 checksums; GitHub Pages deployment workflow.
- Download panel on the site and README badges/table pointing at `releases/latest/download/…`.

### Known limitations
- Installers unsigned (macOS ad-hoc signed); download buttons 404 until the `v1.0.0` tag publishes the first Release — see HANDOFF.md.

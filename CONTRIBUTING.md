# Contributing to Orbit

Thanks for helping. Orbit is a local-first classroom tool: please keep it dependency-light, offline-capable, and free of student data in issues/PRs (use the built-in fictional demo roster).

## Setup
```bash
npm ci
npm run verify      # unit tests + build
npm run test:e2e    # Playwright (installs browsers on first run)
```

## Ground rules
- Pairing-engine changes must keep the invariants in `docs/architecture.md` and come with tests (no repeated pairs before a full cycle; exclusions are hard constraints; every plan re-validates).
- New UI strings go in both `en-GB` and `zh-Hans`.
- Download asset names live in one constant (`public/downloads.js`) mirrored in `electron-builder.yml`, the release workflow, and the README — change all four together.
- Screenshots must be real captures of the built app with demo data.

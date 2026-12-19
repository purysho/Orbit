# Orbit — Release & shipping

This project follows the shipping playbook: **release first, buttons second.** Download buttons point at `releases/latest/download/<asset>`; until the first Release exists they 404 by design and `HANDOFF.md` says so.

## Artifact contract (must agree in 4 places)
`public/downloads.js` · `electron-builder.yml` (`artifactName`) · `.github/workflows/desktop-release.yml` (matrix `files:`) · `README.md` table.

| File | Built on |
| --- | --- |
| `Orbit-Windows-x64-Setup.exe` | windows-latest, one-click per-user NSIS, unsigned |
| `Orbit-macOS-arm64.dmg` | macos-latest |
| `Orbit-macOS-x64.dmg` | macos-15-intel |
| `Orbit-Linux-x64.AppImage` | ubuntu-22.04 |
| `Orbit-Linux-x64.deb` | ubuntu-22.04 |
| `SHA256SUMS.txt` | generated from actual bytes, verified before upload |

## One-time setup (repo owner)
1. Create the public repo `purysho/Orbit`, push `main`.
2. Repo **Settings → Pages → Source: GitHub Actions**; set **About → Website** to `https://purysho.github.io/Orbit/`, description, topics (`edtech teaching speaking-practice offline-first classroom typescript`), social-preview image.

## Release
```bash
git tag v1.0.0 && git push origin v1.0.0   # tag must equal package.json version
```
The workflow: quality gates → four packaging jobs (each smoke-tests its unpacked app) → checksum verification → refuse-overwrite guard → `gh release create`. A manual *Run workflow* builds candidate installers as artifacts only and publishes nothing. Bump checklist: `package.json`, lockfile, service-worker cache name, CHANGELOG, tag.

Unsigned first-launch: Windows SmartScreen → *More info → Run anyway*; macOS right-click → *Open*; AppImage needs `chmod +x`. Set `CSC_*`/`WIN_CSC_*` secrets to sign later.

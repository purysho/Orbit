# Security policy

Orbit runs entirely on the user's device: no backend, no accounts, no telemetry. Student data never leaves the device except via exports the teacher chooses to make.

## Reporting
Please report vulnerabilities privately via GitHub's *Report a vulnerability* (Security tab) rather than opening a public issue — especially anything involving import parsing (CSV/JSON), export escaping, or the desktop shell (protocol handler, navigation, permissions).

## Hardening already in place
- Content-Security-Policy (`default-src 'self'`), no remote scripts/fonts.
- Electron shell: `contextIsolation`, `sandbox`, no preload/IPC, permissions denied, path-traversal guard on the `orbit://` protocol, only this repo's GitHub pages open externally.
- CSV exports neutralise spreadsheet formula injection; imports are size-capped (5 MB) and validated before any write; user text is always rendered as text, never HTML.
- CI runs `npm audit` on production dependencies.

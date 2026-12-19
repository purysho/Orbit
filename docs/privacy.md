# Orbit — Privacy

Orbit is local-first: no accounts, no backend, no analytics, no telemetry, no remote fonts or CDN assets at runtime, and no network calls during lessons.

## What is stored
Display names only (pseudonyms encouraged), attendance flags, your prompt deck, settings, exclusions, and the current session plan/timer state. All of it lives in this browser/device profile (`localStorage` key `orbit-v1`).

## What local storage does *not* give you
Local storage is **not encryption**. Anyone with access to this device/browser profile could read the data and any exported backups. On shared classroom computers: use pseudonyms, export backups carefully, and in **Settings → Erase all Orbit data** when the class changes.

## Exports
- Pairing-plan CSV (formula-injection neutralised), print view, and a full JSON backup (schema version 1, ≤5 MB imports enforced).
- A backup contains the same display names as the app — treat it like a class list.

## Web vs desktop
The web/PWA build caches assets via a service worker for offline use. The desktop app loads everything from local files; it makes no network requests except opening the project's own GitHub pages in your system browser when you click a download/release link.

# Orbit — Architecture

Single-page app, no backend. The same `dist/` build serves GitHub Pages, the PWA, and the Electron desktop shell.

## Layers (`public/`)
- `domain.js` — pure pairing engine + validation + CSV/JSON helpers. No DOM, no storage. Participants are immutable IDs; display names are resolved only at render/export (with `(1)`, `(2)` disambiguators for duplicates).
- `app.js` — teacher workflow state machine (home → roster → configure → preview → present → finish), timer, persistence. Renders user text as text, never HTML.
- `i18n.js` — en-GB / zh-Hans strings. `prompts.js` — built-in sample prompts + demo roster. `downloads.js` — the single source of download URLs.

## Pairing engine
- Even rosters: seeded shuffle once, then the circle method (one slot fixed, others rotate) — every unordered pair appears exactly once across n−1 rounds.
- Odd rosters: a dummy slot. *Bye mode* — the dummy's partner sits out, rotating fairly. *Trio mode* — the dummy's partner joins the pair that minimises repeated encounters and balances trio membership; all three pairwise encounters count (repeats are reported, never hidden).
- Exclusions / changed attendance: bounded backtracking (fewest-valid-partners first, seeded tie-break, weighted by prior encounters and immediate repeats). Hard exclusions are never relaxed; the result type distinguishes *infeasible* from *budget exhausted*, and the UI keeps the last valid plan.
- A/B roles are balanced cumulatively; trios add C. Every generated plan is re-validated independently (`validatePlan`) before use. Manual swaps are transactional and re-validated.

## Timer
Deadline-based on `performance.now()` (not interval decrementing); pause stores remaining, resume mints a new deadline. Phases: speaking → (B turn / C listening phase in alternating mode) → changeover → next round or finish. On reload/sleep the session restores paused.

## Persistence & PWA
Versioned JSON in `localStorage` (`orbit-v1`): classes, prompt deck, settings, live session snapshot. Service worker (`sw.js`) precaches the shell; cache name is bumped per release. The service worker is not registered inside the desktop shell.

## Desktop shell (`electron/`)
Private `orbit://app/` protocol serving `dist/` (path-traversal guarded), `contextIsolation`, `sandbox`, no preload/IPC, permissions denied, only `github.com/purysho/Orbit` links open externally. `--smoke` polls for the rendered root and exits non-zero if missing — this is the CI launch check per platform.

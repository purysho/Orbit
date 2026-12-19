# Orbit — Testing

```bash
npm ci
npm test            # Vitest unit/property tests (tests/domain.test.js)
npm run test:e2e    # Playwright acceptance tests (tests/e2e.spec.js)
npm run verify      # tests + production build
```

## Unit / property tests
- Circle method for even rosters (4–60): exhaustive coverage, zero repeated pairs before the full cycle, validated independently.
- Odd rosters: rotating bye covers everyone once per cycle; trio mode yields exactly one trio per round.
- Determinism per seed; absent students never appear; <2 present rejected.
- Exclusions honoured (incl. trio edges); fully-excluded infeasible case fails without relaxing anything.
- Swaps transactional; duplicate names disambiguated; CSV formula injection neutralised; CSV `displayName` import.
- 100-student stress plan validates in well under the test budget.
- Download asset names asserted against the constant shared with `electron-builder.yml`, the release workflow, and the README.

## Browser tests
Demo → configure → generate → present → finish; 简体中文 toggle. Run against the production build via `vite preview` (Playwright config starts it automatically). CI additionally runs the desktop `--smoke` launch check per OS before any release is published.

## Screenshots
Committed captures in `public/screenshots/` are taken from the running built app with demo data only — never mock-ups.

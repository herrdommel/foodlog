# Analysis and export notes

Notes for developers and Claude. Read before changing the analysis, the CSV export or the report.

## Analysis

- `GET /api/analysis` (period, window 3/8/12/24/48 h, outcome, min severity) returns an overview plus suspects. The maths lives in `backend/src/services/analysis.ts` and is covered by unit tests.
- Method: each meal or drink is an exposure. It counts as positive if an outcome event follows within the window. Outcomes are symptoms at or above the minimum severity (optionally one symptom type) or abnormal stool (Bristol 1-2, 6-7). Per ingredient and per allergen the risk ratio of exposed against unexposed meals is computed with a 95 percent interval (continuity correction for zero cells).
- Guard rails: at least 5 exposures and 3 positive exposures, meals whose window is not finished yet are excluded, only ratios above 1 are listed. Confidence is high when the interval lower bound is above 1 with at least 10 exposures and 5 positives, medium when only the bound is above 1, otherwise low.
- Ingredients that were always eaten in exactly the same meals are merged into one row (`alsoWith`), because the data cannot tell them apart. Keep this when changing the logic.
- Always show the "hint, not a diagnosis" disclaimer on analysis and report pages.
- Charts use Recharts (MIT, current).

## Export

- `GET /api/export/entries.csv?from&to` is gated by `app.requireFeature('data_export')` (global kill switch beats user overrides, 403 `feature_disabled`). The frontend hides the links when `me.features.data_export` is false. Use `requireFeature` for every new optional feature.
- CSV: UTF-8 with BOM, CRLF, columns `local_time,utc_time,type,title,ingredients,allergens,symptom_type,severity,bristol,sleep_minutes,rating,note`. Text cells starting with `=`, `+`, `-`, `@`, tab or CR get a leading apostrophe (spreadsheet formula injection). Do not write the BOM as a literal character, use `BOM` from `lib/csv.ts` (Prettier turns `\uFEFF` escapes into the invisible character, which ESLint rejects).
- The doctor report is a normal page (`/report`) with print styles, no PDF library. Charts have animations switched off, otherwise they print empty. `page.pdf()` in the E2E test only checks that printing works.
- E2E server helpers (`/__test/*`): `invite`, `mail`, `seed-demo`, `feature`. They exist only in `backend/test/e2e-server.ts`.

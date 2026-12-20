# My Dictionary: large-library checks

The library uses continuous, virtualized scrolling rather than pages. Only the viewport and a small buffer are mounted. Cards summarize long content; opening a card retains the complete entry, pinned row, and independently scrolling preview. Category sorting inserts labeled group separators, including the unassigned group. Selection and Select all results operate on the entire filtered collection, including entries outside the rendered window.

IndexedDB version 2 stores entries individually, with separate metadata and entry order. The version 1 library is migrated in one upgrade transaction: a failed migration rolls back to the original data. Edits write only changed records. Revision checks reconcile concurrent tabs and avoid full-library reads on unchanged focus refreshes. Sources, categories, entry IDs, order, and `.kwdi` import/export are retained.

Normalized search fields and reading classifications are cached. Sorting is separate from search; heavy first-use reading classification runs in short scheduled chunks. No background worker or additional runtime dependency was required for the measured workload.

## Measurements

Local Edge development-server checks at 1400 × 900; these are individual observations, not guaranteed timings. Both fixtures contained 23,000 entries, multiple meanings/readings, sources, categories, and notes.

| Check                                           | Synthetic fixture | JMdict written forms, real bundled references |
| ----------------------------------------------- | ----------------: | --------------------------------------------: |
| Serialized user data                            |   9,953,514 bytes |                               9,876,760 bytes |
| Mounted vocabulary cards after initial settling |                21 |                                            21 |
| DOM elements                                    |               517 |                                           454 |
| Migration plus first visible cards              |          2,850 ms |                                      3,257 ms |
| Reload plus first visible cards                 |          2,040 ms |                                      1,998 ms |
| Search update                                   |             90 ms |                                         97 ms |
| Single-entry save plus cached reload            |             19 ms |                                         17 ms |
| Select all 23,000 entries                       |            103 ms |                                        106 ms |
| First reading-type filter                       |                 — |                   820 ms, scheduled in chunks |

The previous full-grid implementation exceeded the 12-second render wait with the synthetic fixture. The optimized single-entry save wrote exactly one entry record and performed zero full-entry-store reads when its cached revision was current. Scrolling to the final entry remained bounded; no vocabulary pagination was introduced. Parsed memory and actual IndexedDB disk usage are larger than serialized JSON, and timings vary with hardware, browser, cache, and reference downloads.

A separate all-entry batch-edit check opened the 23,000-entry editor in 268 ms and filled a draft field in 10 ms. Shared-value summaries are initialized once and differing-value counts are memoized, rather than rescanning the selection on every keystroke.

## Reproduce the synthetic benchmark

Start the development server:

```powershell
npm run dev:browser -- --port 4185
```

The optional browser benchmark requires `playwright-core` and an installed Edge browser. It does not add a runtime dependency to the app. If Playwright is installed outside the repository, set `KANSO_PLAYWRIGHT_MODULE` to its absolute package directory. Then run:

```powershell
node scripts/benchmark-dictionary.cjs
```

Optional environment variables:

- `KANSO_BENCHMARK_URL`: development-server origin; defaults to `http://127.0.0.1:4185`.
- `KANSO_BROWSER_EXECUTABLE`: alternate Chromium-compatible browser executable.
- `KANSO_BENCHMARK_REPORT`: output JSON path.
- `KANSO_BENCHMARK_SCREENSHOT`: output PNG path.

The script creates its own temporary browser profile and database, seeds a version 1 fixture, and tests migration, bounded rendering, end-of-list access, search, incremental saves, category grouping, and full-library selection. It uses small mock reference responses to isolate library overhead. The separate real-reference observation above used 23,000 written forms from the bundled JMdict shards. Neither run modifies the user's browser profile or notes.

## Additional verification

- Pure tests cover virtual row boundaries, category grouping, cached classification equivalence/invalidation, single-record diffs, no-op identity, search, and batch edits.
- Browser checks cover migration failure and retry, concurrent-tab updates, transaction rollback, source/category/order preservation, backup round trips, keyboard navigation beyond mounted rows, pinned previews, scroll restoration, and narrow layouts.

To rerun the pure tests: `npm test`.

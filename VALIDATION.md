# Integration validation — 2026-11-27

- 11 canonical CSVs retain the supplied SHA-256 hashes. No CSV exists outside root data/.
- Application JS syntax checks pass.
- Chart 3 generates and serializes all four NVDA series after the missing-count fix.
- Chart 4 generates the 2026-10 NVDA cluster figure.
- Chart 5 recomputes 498 nodes and 123,753 valid pairs for the final 2026 90-day window.
- Chart 6 2024 pooled MAE/RMSE/R2 match the supplied validation metrics to 1e-12. Empty 2023 forecasts and final 2026 forecast coverage pass.
- Chart 2 yields 11 sectors / 112 official detailed industries for 2025.
- Real browser: all six Overview cards render, no chart errors or console errors; navigation to Chart 4/6 and global AAPL/2026 selection work.
- Chart 6 custom range 2025-06-01 to 2025-12-31 updates NVDA records from 250 to 148.
- Desktop (1440px), default panel width and mobile (390px) checked; no whole-page horizontal overflow.

This is local functional and visual QA on representative selections, not an exhaustive check of every ticker/year/month combination.


## GitHub Pages adaptation — 2026-11-27

- Preserved a full pre-migration archive and the `local-baseline` Git tag.
- Compressed three large canonical CSVs losslessly; all 11 original CSV-content SHA-256 hashes still match.
- Static build: approximately 116.9 MiB, 1,157 files before validation fixtures, no running API required.
- Python reference checks pass for six cumulative histories, all final 2026 network pairs, and source-data integrity.
- Actual static JavaScript adapter matches Python cluster membership, nearest peers, chart ranges, label placement, stock and pooled forecast metrics, and all three scatter windows.
- Real-browser static preview under `/stock-risk-dashboard/`: six Overview charts load, zero chart/console errors, shared AAPL/2026 selection works, and Chart 5 scatter changes from 62 to 125 observations for the 2025 90/180-day switch.
- Static Chart 6 custom date range plus all-stock metrics updates to 68,185 records for June–December 2025.
- Dependencies pinned to the versions used for these checks. No remote repository or deployed GitHub URL has been created.

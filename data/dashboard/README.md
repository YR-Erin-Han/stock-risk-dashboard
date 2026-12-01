# Dashboard data snapshot

These exports were copied from the team's `stock-risk-dashboard/data/` without changing their contents. They are the integrated dashboard's canonical input snapshot, separate from the existing reference data and pipeline intermediate files.

| File | Purpose |
| --- | --- |
| `companies.csv` | Company names, tickers, sectors, and industries |
| `stock_risk_return.csv` | Annual stock return/risk summaries |
| `industry_risk_return.csv` | Annual industry summaries |
| `daily_prices.csv.gz` | Historical price export |
| `comparison_daily_returns.csv.gz` | Stock, SPY, and peer daily returns for historical comparisons and correlations |
| `model_c_monthly_clusters.csv` | Monthly statistical-peer cluster membership |
| `model_c_peer_scatter.csv` | Return/risk coordinates for monthly peer views |
| `model_abc_forecasts_2024.csv.gz` | Historical model forecasts for validation and test periods |
| `model_abc_metrics_2024.csv` | Validation-only metrics |
| `model_abc_metrics_test.csv` | Test-only metrics |
| `model_abc_metrics_all.csv` | Combined metrics; use the split column |
| `export_manifest.json` | Original decompressed CSV sizes and SHA-256 hashes |

The three `.csv.gz` files are losslessly compressed. Loaders read them directly. The forecast filename retains `2024` for compatibility but includes predictions from 2024 through October 2026. Price/return coverage ends October 30, 2026; eligible forecast reference dates end October 23, 2026.

Returns are stored as decimals. Historical annualized risk/return metrics are distinct from the non-annualized five-day forecast target. Preserve missing values rather than filling them with zero.

See [COVERAGE_README.md](COVERAGE_README.md) for extended-export conventions and `pipeline_cleanup/DASHBOARD_DATA_GUIDE.md` in the private team project for columns and calculations; the coverage notes here supersede the guide's original validation-only coverage. Verify integrity from the project root with `python -B dashboard/scripts/verify_data.py`.

Pipeline output locations remain unchanged. A future refreshed snapshot should be reconciled and validated explicitly before replacing these files.

# Extended dashboard data

Existing nine filenames and CSV headers are preserved. model_abc_forecasts_2024.csv is a compatibility filename and NOW contains 2024 validation plus 2025–2026 test predictions. Its validation rows are preserved numerically. Update any hardcoded UI coverage labels or year filters.

model_abc_metrics_2024.csv remains the original validation-only metrics for existing chart compatibility. New model_abc_metrics_test.csv contains test-only results, and model_abc_metrics_all.csv contains both splits. Filter the split column before plotting the combined file. The old metrics do not summarize the extended forecast period.

Cluster and statistical-peer histories extend to the last available month in the frozen snapshot. Missing histories/peers still cause exclusions. Forecast rows require five complete subsequent trading-day returns. No model was refitted and no live/latest-date forecasts were added. All values retain the existing units and definitions.


Repository storage: comparison_daily_returns.csv, daily_prices.csv and model_abc_forecasts_2024.csv are stored losslessly as .csv.gz files. The export manifest continues to identify the original decompressed CSV content. Local loaders and the Pages builder read gzip files directly.

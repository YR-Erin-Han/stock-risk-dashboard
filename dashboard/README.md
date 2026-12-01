# StockLens — Interactive Dashboard

StockLens is the visualization module of US Equity Risk Explorer. It explores historical returns, volatility, and relationships among 499 U.S. stocks using the team's frozen data exports through October 30, 2026.

[Existing live dashboard](https://yr-erin-han.github.io/stock-risk-dashboard/) · [Hosting overview](../README.md) · [Dashboard data](../data/dashboard/README.md)

## Views and interaction

| View | Explore |
| --- | --- |
| Return & Risk | Annualized return and volatility for individual stocks |
| Compare Industries | Average returns and volatility by sector or industry |
| Historical Performance | Cumulative returns versus SPY, industry peers, and statistical peers |
| Similar Stocks | Monthly K-means membership and nearest peers |
| Relationship Network | Positive/negative correlations and daily-return comparisons |
| Volatility Forecasts | Historical five-trading-day model predictions versus observed volatility |

Search by ticker or company name and select an analysis year to update the views. Chart-specific controls provide additional comparisons. Forecast histories cover validation in 2024 and test evaluation in 2025–2026 where eligible observations exist. Missing histories or peers are not replaced with zero.

## Run locally

Use Python 3.12 (the version used by the existing build workflow). From the **repository root**:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r dashboard/requirements.txt
python -B dashboard/server.py --port 8050
```

Open [http://127.0.0.1:8050/](http://127.0.0.1:8050/). Stop the server with Ctrl+C. On macOS, `dashboard/start.command` is also available after installing dependencies in the Python environment it uses.

The server resolves data paths relative to its source file, so it reads `data/dashboard/` regardless of the working directory. Browser requests under `/data/` are mapped to that directory. No pipeline rerun or external data download is needed to view the supplied snapshot.

## Module structure

```text
dashboard/
├── web/                 # Interface, six charts, and bundled browser libraries
├── backend/             # Chart calculations and correlation helpers
├── scripts/             # Data/code checks and static-site builder
├── server.py            # Local web server and chart APIs
├── start.command        # macOS launcher
├── requirements.txt     # Pinned dashboard Python dependencies
└── package.json         # JavaScript checks and build commands
```

The source data lives in `../data/dashboard/`. The existing pipeline directories retain their original structure and reproduction steps. The supplied snapshot was copied without changing CSV contents; pipeline scripts have not been redirected to overwrite it automatically.

## Validation

From the repository root, with the dashboard dependencies installed and Node.js available:

```sh
python -B dashboard/scripts/verify_data.py
node dashboard/scripts/check-js.js
python -B dashboard/scripts/smoke_test.py
```

The data check verifies decompressed CSV content against the supplied SHA-256 manifest. Integration checks cover sector aggregation, cumulative histories, monthly peers, correlations, and forecast coverage/metrics. [VALIDATION.md](VALIDATION.md) contains historical QA notes from the standalone dashboard; those notes do not represent a new browser check of this integration.

## Build a static website

From the repository root:

```sh
python -B dashboard/scripts/build_pages.py
python -B dashboard/scripts/check_pages.py
node dashboard/scripts/check-static.mjs
python -m http.server 8051 --bind 127.0.0.1 --directory dashboard/dist
```

Open [the static preview](http://127.0.0.1:8051/). `dashboard/dist/` is generated and contains everything needed for static hosting, including precomputed chart data. It is not a second source-data directory and is excluded from Git.

The public site remains hosted by `YR-Erin-Han/stock-risk-dashboard`. Because this team repository is private, the hosting repository contains a synchronized snapshot of `dashboard/` and `data/dashboard/`, without the pipeline source. Its workflow validates the snapshot and publishes `dashboard/dist/`. The source team-project revision is recorded in `dashboard-source.json` in the hosting repository and published as `source.json`.

After later changes, synchronize the Dashboard and its data into the hosting repository and update the source revision before pushing its `main` branch. A push to the private team repository alone does not deploy the site. No deployment workflow or credentials are added here.

## Interpretation

Annualized return/risk charts differ from the forecast target: the latter is the non-annualized sample standard deviation of the next five daily returns. Forecast reference dates end October 23, 2026, with observed outcome windows ending October 30, 2026. These are historical model evaluations; the application does not generate live forecasts. See the overall project README for methods, split definitions, evaluation findings, and limitations.

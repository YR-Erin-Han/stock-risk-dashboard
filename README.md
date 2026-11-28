# StockLens — Returns, Risk & Relationships

**Understand Stocks Before You Invest.**

An interactive dashboard for exploring historical US equity returns, risk, peer relationships, and five-trading-day volatility forecasts. Developed for Georgia Tech CSE 6242 / CX 4242, Fall 2026, Team 237.

GitHub Pages URL: [US Stock Risk Explorer](https://yr-erin-han.github.io/stock-risk-dashboard/).

The dashboard includes an Overview and six dedicated chart pages. Click the ⓘ buttons beside key metrics for short, beginner-friendly explanations, including separate annualized and five-day volatility definitions. A shared stock and analysis-year selection connects the views. The selected-stock summary compares annualized return and volatility against same-year sector averages using the same eligible stock observations as Chart 2. Differences are shown in percentage points (pp), and missing metrics or classifications remain unavailable.

## Features

| Chart | View | Interactions |
| --- | --- | --- |
| 1 | Annualized return vs. volatility | Select a stock directly from the scatterplot; consistent sector colors |
| 2 | Sector / industry comparison | Overview shows sectors only; the dedicated page switches between sectors and detailed industries |
| 3 | Cumulative return | Compare the selected stock, SPY, industry peers, and K-means peers over their available histories |
| 4 | K-means peer comparison | Select a monthly snapshot; switch between all clusters and the selected stock's nearest peers |
| 5 | Stock relationship network | Positive / negative correlations, network / focus modes, sector filters, and 90-day / 180-day / full-year windows |
| 5 detail | Compare Two Stocks | Search a second stock; inspect aligned daily returns, Pearson correlation, shared observations, and individual dates |
| 6 | Volatility prediction and accuracy | All models / Model A / Model B / Model C buttons, forecast reference date, history date range, selected-stock / pooled metrics, and CSV download |

## GitHub Pages deployment

The project supports **GitHub Pages without a running Python server**. Python computes publication data during the build; the published site loads compressed static assets and handles user interactions in the browser.

1. Create an empty GitHub repository named `stock-risk-dashboard` and push this project's contents to its `main` branch. Put `server.py`, `web/`, `data/`, and `.github/` at the repository root, rather than inside another enclosing folder. Use Git or GitHub Desktop so the hidden workflow folder and larger data files are included.
Before pushing, connect this existing local Git repository to the empty remote (replace `YR-Erin-Han`):

```sh
git remote add origin https://github.com/YR-Erin-Han/stock-risk-dashboard.git
git push -u origin main
git push origin local-baseline
```

2. In the repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Open **Actions → Build and deploy dashboard**. If the initial push ran before Pages was enabled, rerun that workflow or use **Run workflow** on `main`.
4. After the deployment succeeds, use the site URL shown in **Settings → Pages** or the deployment summary. A typical project-site URL is `https://YR-Erin-Han.github.io/stock-risk-dashboard/`.
5. Future pushes to `main` rebuild and publish the website. Pull requests targeting `main` run the build and validation without publishing.

The workflow is `.github/workflows/pages.yml`. It verifies source-data hashes, checks code, builds `dist/`, compares static calculations against Python references, and deploys the resulting artifact. Do not commit `dist/`; GitHub Actions recreates it.

Relative asset paths support both a repository subpath and a root-domain Pages site. Hash routes such as `#chart5` keep direct chart links within the same entry page.

**Deployment status:** this repository includes deployment-ready source and configuration. A live URL exists only after the project is pushed to a GitHub repository and its Pages deployment succeeds.

## Run locally

Python 3.12 is used by the deployment workflow. Install the Python dependencies first:

```sh
python3 -m pip install -r requirements.txt
```

### Local development with Python APIs

```sh
python3 -B server.py --port 8050
```

Open [http://127.0.0.1:8050](http://127.0.0.1:8050). On macOS, `start.command` starts the same development server. Stop it with Ctrl+C. Use a different port if needed.

### Preview the exact static website

```sh
python3 -B scripts/build_pages.py
python3 -B scripts/check_pages.py
node scripts/check-static.mjs
python3 -m http.server 8051 --directory dist
```

Open [http://127.0.0.1:8051](http://127.0.0.1:8051). This preview has no Python API endpoints: it serves the same HTML, JavaScript, and data files deployed to GitHub Pages.

The full static build can take several minutes. The frozen snapshot currently produces approximately 117 MiB of website assets. Charts load the requested stock, month, year, or window on demand. D3 and Plotly.js are bundled locally; the published dashboard does not depend on a CDN. Use a modern browser supporting `DecompressionStream('gzip')`.

## Project structure

```text
stock-risk-dashboard/
├── .github/workflows/pages.yml   # Validate, build, and deploy to GitHub Pages
├── data/                        # Single canonical source snapshot
├── backend/
│   ├── chart3.py                # Cumulative-return processing and Plotly figure
│   ├── chart4.py                # Monthly clusters, peers, and label placement
│   └── correlations.py          # Date-aligned Pearson correlations
├── web/
│   ├── index.html               # Shared page shell and navigation
│   ├── app.js                   # Overview, chart routes, and shared state
│   ├── runtime.js               # Relative asset paths and runtime mode
│   ├── theme.json               # One sector / metric / cluster color definition
│   ├── theme.js
│   ├── metric-help.js           # Accessible click-to-open metric explanations
│   ├── summary-benchmarks.js    # Same-year sector averages and percentage-point comparisons
│   ├── style.css
│   ├── charts/
│   │   ├── risk-return/         # Chart 1 D3 component and data adapter
│   │   ├── industry.js          # Chart 2 sector / industry view
│   │   ├── peers.js             # Chart 4 controls and rendering
│   │   ├── network/             # Chart 5 network and two-stock scatterplot
│   │   ├── forecasts.js         # Chart 6 controls, plots, and CSV export
│   │   ├── api.js               # Shared request cache and Plotly bridge
│   │   └── static-api.js        # Browser-side adapter for the static build
│   └── vendor/                  # Local D3 / Plotly.js and license notices
├── scripts/
│   ├── build_pages.py           # Generate the static website
│   ├── verify_data.py           # Verify original source-data hashes
│   ├── smoke_test.py            # Original Python integration checks
│   ├── check_pages.py           # Python-to-static comparisons and path checks
│   ├── check-static.mjs         # Exercise the actual static JavaScript adapter
│   └── check-js.js              # JavaScript syntax checks
├── server.py                    # Optional local development API server
├── start.command
├── requirements.txt
├── README.md
└── dist/                        # Generated website; ignored by Git
```

## Data and calculation definitions

The source snapshot contains 499 company metadata records and historical daily data through **October 30, 2026**. Coverage varies by stock and chart; not every company has annual metrics, clustering history, or model predictions.

| View | Canonical source files | Definition |
| --- | --- | --- |
| Annual risk / return | `companies.csv`, `stock_risk_return.csv` | Supplied annualized stock metrics; 2026 is a partial year |
| Sector comparison | `stock_risk_return.csv` | Arithmetic mean of finite annualized metrics from eligible stocks in each sector |
| Detailed industry comparison | `industry_risk_return.csv` | Supplied industry means and counts; never recomputed from displayed points |
| Cumulative performance | `comparison_daily_returns.csv.gz` | Strict daily compounding; the baseline date's return is excluded |
| K-means peers | `companies.csv`, `model_c_peer_scatter.csv` | Supplied monthly assignments and trailing 21-day coordinates |
| Network / daily-return scatter | `companies.csv`, `comparison_daily_returns.csv.gz` | Date-aligned Pearson correlations, requiring at least 60 shared valid trading days |
| Forecasts / accuracy | `model_abc_forecasts_2024.csv.gz` | Non-annualized sample volatility of the following five trading days; historical evaluation only |

Training: 2018–2023. Validation: 2024. Test: 2025–2026. Forecast reference dates extend through **October 23, 2026**; observed outcome windows extend through **October 30, 2026**. The compatibility filename `model_abc_forecasts_2024` contains validation and test data, not just 2024.

Three larger original CSVs are stored losslessly as `.csv.gz` files, including `daily_prices.csv.gz`. This avoids oversized repository files and keeps one canonical copy of each source table. `data/export_manifest.json` records the original **decompressed CSV** byte counts and SHA-256 hashes. The loader reads compressed files directly; no manual extraction or duplicate source directories are needed.

Additional supplied price, cluster-history, and metric tables remain in the canonical snapshot for verification and future work. The static build ships only the raw small tables and derived assets required by the browser. Generated publication assets are build output, not additional editable source datasets.

### Interpretation notes

- Values are decimal fractions internally and formatted as percentages in charts. MAE and RMSE are displayed in percentage points; R² is dimensionless.
- Industry / sector mean volatility is not the volatility of an equal-weighted portfolio.
- Chart 3 shows full available history regardless of the global analysis year. Different benchmark baselines represent different holding periods. Unknown daily factors stop cumulative paths; gaps are not filled with zero.
- Chart 4's highlighted peers are the five nearest stocks in standardized 21-day return / volatility coordinates within the supplied cluster. They are not necessarily the nearest stocks in the original four-feature clustering space. Cluster IDs are not comparable across months.
- Chart 5 correlation peers and Chart 4 K-means peers represent different relationships. Correlation windows use calendar days and end at the final available trading date in the selected year.
- Chart 6 history filters affect the history chart, accuracy metrics, and CSV download. The reference date independently controls the next-five-day bar chart. Years before 2024 and stocks without model records show an unavailable state.
- Sector identity uses one consistent palette. Metric colors and cluster-ID colors encode different concepts and are labeled separately. Chart 3 uses a fixed four-line palette, independent of the selected stock’s sector.
- The supplied universe and metadata are frozen snapshots; historical coverage and survivorship limitations remain. These are historical research views, not live forecasts.

## Validation

```sh
python3 -B scripts/verify_data.py
python3 -B scripts/smoke_test.py
node scripts/check-js.js
python3 -B scripts/build_pages.py
python3 -B scripts/check_pages.py
node scripts/check-static.mjs
```

Checks include original CSV hashes, cumulative traces for representative stocks, the 498-stock / 123,753-pair final 2026 90-day network, static/Python clustering and nearest-peer agreement, label placement, daily-return scatter windows, pooled forecast metrics, date filtering, and missing-data states. Browser QA also covers all six Overview cards, detail navigation, shared stock/year selection, and repository-subpath loading.

## Updating and collaboration

Keep one copy of each source table under `data/`. Update the matching original-content hashes in `export_manifest.json` when deliberately replacing the snapshot. Rebuild after changing data or Python calculations. Do not edit generated files under `dist/`.

Maintain chart-specific behavior in its module; maintain shared navigation, state, and colors centrally. Local chart controls reset when changing page or global selection. Updates beyond the current 2018–2026 snapshot also require updating coverage labels and the development API year range.

A `local-baseline` Git tag preserves the working local-server implementation before the Pages adaptation. To inspect it without overwriting current work:

```sh
git switch -c inspect-local-baseline local-baseline
```

Then switch back to your working branch. The original handoff folders are not required to run or build this project.

## Credits and licenses

The dashboard integrates the team's Chart 1–6 handoffs. Source-data and project-code permissions remain those of the original providers and contributors. D3 and Plotly.js retain their bundled third-party license notices under `web/vendor/`; this repository does not assign a new license to the source data.

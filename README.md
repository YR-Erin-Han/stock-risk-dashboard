# StockLens — Returns, Risk & Relationships

StockLens is an interactive dashboard for exploring historical returns, volatility, and relationships among 499 U.S. stocks. Search by ticker or company name and select an analysis year to update the dashboard.

[Open the live dashboard](https://yr-erin-han.github.io/stock-risk-dashboard/)

## What you can explore

- **Return & Risk** — Compare annualized returns and volatility across stocks.
- **Compare Industries** — Compare average returns and volatility by sector or industry.
- **Historical Performance** — Compare cumulative returns with SPY, industry peers, and similar stocks.
- **Similar Stocks** — Explore monthly K-means clusters and find the selected stock’s nearest peers.
- **Relationship Network** — Explore positive and negative correlations and compare daily returns for any two available stocks.
- **Volatility Forecasts** — Compare three models’ historical five-trading-day forecasts with observed volatility.

The dashboard uses a historical data snapshot through October 30, 2026.

## Run locally

From the repository root, install the dependencies and start the development server:

```sh
python3 -m pip install -r requirements.txt
python3 -B server.py --port 8050
```

[Open the local dashboard](http://127.0.0.1:8050/)

To build the static GitHub Pages version locally:

```sh
python3 -B scripts/build_pages.py
python3 -m http.server 8051 --bind 127.0.0.1 --directory dist
```

[Open the static preview](http://127.0.0.1:8051/)

Developed by Team 237 for Georgia Tech CSE 6242 / CX 4242, Fall 2026.

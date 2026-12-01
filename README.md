# StockLens — Dashboard hosting

[Open the live dashboard](https://yr-erin-han.github.io/stock-risk-dashboard/)

This repository hosts the public Dashboard snapshot integrated into the private `selenaxia/Group-Project-` team project. Only the Dashboard and its existing visualization data are synchronized here; the team's pipeline source is not included.

The snapshot source revision is recorded in [dashboard-source.json](dashboard-source.json) and published as `source.json`. See [dashboard/README.md](dashboard/README.md) for local running and static builds, and [data/dashboard/README.md](data/dashboard/README.md) for the data snapshot.

GitHub Actions validates the synchronized snapshot, builds `dashboard/dist/`, and deploys it to the existing Pages URL when this repository's `main` branch changes. Later changes in the private team repository must be synchronized here before they can be published.

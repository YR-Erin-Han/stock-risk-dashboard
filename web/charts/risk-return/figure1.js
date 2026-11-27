import { sectorColor as sharedSectorColor } from "../../theme.js";
import { appendSvg, mountFigure, readView, setStatus, validateFigureOptions } from "./figure-support.js";

export function createYbFigure1({ root, d3, dataAdapter, onTickerSelect } = {}) {
  validateFigureOptions(root, d3, dataAdapter,
    ["getCompanies", "getYears", "getStockRow", "getStockRows", "getViewData"],
    ["select", "scaleLinear", "max", "extent", "axisBottom", "axisLeft", "format", "quantize", "interpolateRainbow"]);
  if (onTickerSelect != null && typeof onTickerSelect !== "function") throw new TypeError("onTickerSelect must be a function.");
  if (!Array.isArray(d3.schemeTableau10)) throw new TypeError("D3 v7 schemeTableau10 is required.");
  const sectorColors = new Map();
  const { figure, caption, id } = mountFigure(root, d3, 1, "Figure 1 · Annualized Return vs. Volatility");
  const context = caption.append("p").attr("data-yb-role", "context").text("Full-data snapshot · Waiting for data.");
  const legend = figure.append("ul").attr("class", "yb-sector-legend").attr("data-yb-role", "sector-legend").attr("aria-label", "Sector colors");
  const status = figure.append("p").attr("data-yb-role", "status").attr("role", "status").attr("hidden", "").node();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const svg = appendSvg(figure, "chart", "0 0 920 540").attr("role", "img").attr("aria-labelledby", `${titleId} ${descriptionId}`);
  let destroyed = false;

  function notifyTicker(ticker) {
    if (!destroyed && root.contains(figure.node())) onTickerSelect?.(ticker);
  }

  function configureSectorColors() {
    const companies = dataAdapter.getCompanies();
    const annualMetadata = dataAdapter.getYears().flatMap(year => [
      ...dataAdapter.getStockRows(year),
      ...companies.map(company => dataAdapter.getStockRow(year, company.ticker)).filter(Boolean)
    ]);
    const sectors = [...new Set([
      ...companies.map(row => row.sector),
      ...annualMetadata.map(row => row.sector)
    ].filter(Boolean))].sort((first, second) => first.localeCompare(second));
    const palette = [...d3.schemeTableau10, "#6b46c1"];
    const colors = sectors.length <= palette.length ? palette : d3.quantize(d3.interpolateRainbow, sectors.length);
    sectorColors.clear();
    sectors.forEach((sector, index) => sectorColors.set(sector, sharedSectorColor(sector)));
  }

  function sectorColor(sector) {
    return sectorColors.get(sector) || "#808080";
  }

  function formatPercent(value) {
    return Number.isFinite(value) ? d3.format(".2%")(value) : "Unavailable";
  }

  function renderSectorLegend(points) {
    const visibleSectors = new Set(points.map(row => row.sector || ""));
    const sectors = [...sectorColors.keys(), ""].filter(sector => visibleSectors.has(sector));
    const items = legend.selectAll(".yb-sector-legend-item")
      .data(sectors, sector => sector).join(enter => {
        const item = enter.append("li").attr("class", "yb-sector-legend-item");
        item.append("span").attr("class", "yb-sector-swatch").attr("aria-hidden", "true");
        item.append("span").attr("class", "yb-sector-name");
        return item;
      });
    items.select(".yb-sector-swatch").style("background-color", sector => sectorColor(sector));
    items.select(".yb-sector-name").text(sector => sector || "Sector unavailable");
  }

  function renderFigure1({ year, ticker, points, selectedPoint }) {
    context.text( `Full-data snapshot · ${points.length} stocks shown.`);
    if (points.length === 0) throw new Error(`No valid stock-year metrics for ${year}.`);
  
    const width = 920;
    const height = 540;
    const margin = { top: 32, right: 48, bottom: 72, left: 88 };
    const percent = d3.format(".0%");
    const xMax = d3.max(points, row => row.annualized_volatility);
    const [yMin, yMax] = d3.extent(points, row => row.annualized_return);
    const yLow = Math.min(0, yMin);
    const yHigh = Math.max(0, yMax);
    const yPadding = (yHigh - yLow || 0.1) * 0.08;
    const x = d3.scaleLinear()
      .domain([0, xMax > 0 ? xMax * 1.08 : 0.1]).nice()
      .range([margin.left, width - margin.right]);
    const y = d3.scaleLinear()
      .domain([yLow - yPadding, yHigh + yPadding]).nice()
      .range([height - margin.bottom, margin.top]);
  
    if (svg.empty()) throw new Error("Figure 1 owned SVG is missing.");
    svg.selectAll("*").remove();
    svg.append("title").attr("id", titleId)
      .text(`${year} annualized return versus volatility`);
    svg.append("desc").attr("id", descriptionId)
      .text(`${year}. ${points.length} stock-year points. X: annualized volatility. Y: annualized return. ${selectedPoint ? `${ticker} is outlined and labeled.` : `${ticker} has no eligible annual point.`} Stocks with missing classifications are included.`);
  
    svg.append("line").attr("class", "yb-zero-line")
      .attr("x1", margin.left).attr("x2", width - margin.right)
      .attr("y1", y(0)).attr("y2", y(0));
    svg.append("g").attr("class", "yb-axis yb-x-axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(7).tickFormat(percent));
    svg.append("g").attr("class", "yb-axis yb-y-axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(7).tickFormat(percent));
    svg.append("text").attr("class", "yb-axis-label")
      .attr("x", (margin.left + width - margin.right) / 2).attr("y", height - 16)
      .attr("text-anchor", "middle").text("Annualized volatility");
    svg.append("text").attr("class", "yb-axis-label")
      .attr("transform", "rotate(-90)")
      .attr("x", -(margin.top + height - margin.bottom) / 2).attr("y", 24)
      .attr("text-anchor", "middle").text("Annualized return");
  
    // Classification is optional metadata, never a condition for plotting a stock.
    const circles = svg.append("g").attr("class", "yb-stock-points")
      .selectAll("circle").data(points, row => row.ticker).join("circle")
      .attr("data-ticker", row => row.ticker)
      .attr("cx", row => x(row.annualized_volatility))
      .attr("cy", row => y(row.annualized_return))
      .attr("r", row => row.ticker === ticker ? 8 : 3.5)
      .attr("fill-opacity", row => row.ticker === ticker ? 1 : 0.65)
      .attr("fill", row => sectorColor(row.sector))
      .attr("stroke", row => row.ticker === ticker ? "#182536" : "white")
      .attr("stroke-width", row => row.ticker === ticker ? 3 : 1.5)
      .attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", row => `Select ${row.ticker}`)
      .attr("aria-pressed", row => String(row.ticker === ticker))
      .on("click.ybFigure1", (event, row) => notifyTicker(row.ticker))
      .on("keydown.ybFigure1", (event, row) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          notifyTicker(row.ticker);
        }
      });
    circles.filter(row => row.ticker === ticker).raise();
    circles.append("title").text(row => [
        `${row.ticker} · ${row.company_name || "Unavailable"}`,
        `Sector: ${row.sector || "Unavailable"}`,
        `Industry: ${row.industry || "Unavailable"}`,
        `Annualized volatility: ${formatPercent(row.annualized_volatility)}`,
        `Annualized return: ${formatPercent(row.annualized_return)}`,
        `Period return: ${formatPercent(row.period_return)}`,
        `${row.period_start} to ${row.period_end}`
      ].join("\n"));
  
    svg.append("g").selectAll("text")
      .data(points.filter(row => row.ticker === ticker)).join("text")
      .attr("class", "yb-ticker-label")
      .attr("x", row => x(row.annualized_volatility) + (x(row.annualized_volatility) > width - margin.right - 70 ? -12 : 12))
      .attr("text-anchor", row => x(row.annualized_volatility) > width - margin.right - 70 ? "end" : "start")
      .attr("y", row => y(row.annualized_return) - 12)
      .text(row => row.ticker);
  
    renderSectorLegend(points);
    setStatus(status, selectedPoint ? "" : `No annual data for ${ticker} in ${year}.`);
  }

  function update(selection) {
    if (destroyed) throw new Error("Figure 1 has been destroyed.");
    if (!root.contains(figure.node())) throw new Error("Figure 1 owned DOM is no longer in its root.");
    const view = readView(dataAdapter, selection);
    svg.selectAll("*").on(".ybFigure1", null);
    try {
      renderFigure1(view);
    } catch (error) {
      svg.selectAll("*").remove();
      legend.selectAll("*").remove();
      setStatus(status, `Figure 1 rendering failed: ${error.message}`, "error");
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    figure.selectAll("*").on(".ybFigure1", null);
    figure.selectAll("*").remove();
    figure.remove();
    sectorColors.clear();
  }

  try {
    configureSectorColors();
  } catch (error) {
    destroy();
    throw error;
  }
  return Object.freeze({ update, destroy });
}


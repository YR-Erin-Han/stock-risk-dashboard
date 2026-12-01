const STOCK_NUMBERS = [
  "trading_returns", "period_return", "annualized_return", "annualized_volatility"
];
const INDUSTRY_NUMBERS = [
  "mean_period_return", "mean_annualized_return", "mean_annualized_volatility"
];
const COMPANY_STRINGS = ["ticker", "company_name", "sector", "industry"];
const STOCK_STRINGS = [...COMPANY_STRINGS, "period_start", "period_end"];
const INDUSTRY_STRINGS = ["sector", "industry", "period_start", "period_end"];
const EMPTY_ROWS = Object.freeze([]);

function numberOrNull(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function integerOrNull(value) {
  const number = numberOrNull(value);
  return Number.isInteger(number) ? number : null;
}

function hasText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function normalizeRows(rows, name, strings, numbers = [], integers = []) {
  if (!Array.isArray(rows)) throw new TypeError(`${name} must be an array of CSV row objects.`);
  return Object.freeze(Array.from(rows, (row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new TypeError(`${name}[${index}] must be a CSV row object.`);
    }
    if (Object.values(row).some(value => value !== null && (typeof value === "object" || typeof value === "function"))) {
      throw new TypeError(`${name}[${index}] must contain scalar CSV cells, not nested objects or functions.`);
    }
    const copy = { ...row };
    for (const field of strings) {
      const value = row[field];
      if (value != null && typeof value !== "string") {
        throw new TypeError(`${name}[${index}].${field} must be a string or missing.`);
      }
      copy[field] = value ?? "";
    }
    for (const field of numbers) copy[field] = numberOrNull(row[field]);
    for (const field of integers) copy[field] = integerOrNull(row[field]);
    return Object.freeze(copy);
  }));
}

function stockKey(year, ticker) {
  return JSON.stringify([year, ticker]);
}

function industryKey(year, sector, industry) {
  return JSON.stringify([year, sector, industry]);
}

function addRow(index, year, row) {
  if (!index.has(year)) index.set(year, []);
  index.get(year).push(row);
}

export function createYbDataAdapter({ companies, stockRiskReturn, industryRiskReturn } = {}) {
  const companyRows = normalizeRows(companies, "companies", COMPANY_STRINGS);
  const stockRows = normalizeRows(stockRiskReturn, "stockRiskReturn", STOCK_STRINGS, STOCK_NUMBERS, ["year"]);
  const industryRows = normalizeRows(industryRiskReturn, "industryRiskReturn", INDUSTRY_STRINGS, INDUSTRY_NUMBERS, ["year", "company_count"]);
  const companyIndex = new Map();
  const stockIndex = new Map();
  const pointIndex = new Map();
  const pointsByYear = new Map();
  const industryIndex = new Map();
  const industriesByYear = new Map();
  const periodEnds = new Map();
  const industryKeys = new Set();
  const coverage = new Set();
  let excludedStockRows = 0;
  let excludedIndustryRows = 0;

  for (const row of companyRows) {
    if (!hasText(row.ticker) || companyIndex.has(row.ticker)) {
      throw new Error(`Company tickers must be nonempty and unique: ${JSON.stringify(row.ticker)}`);
    }
    companyIndex.set(row.ticker, row);
  }
  if (!companyIndex.size) throw new Error("No companies were loaded.");

  for (const row of stockRows) {
    if (!Number.isInteger(row.year) || !hasText(row.ticker)) {
      throw new Error("Stock-year rows require an integer year and nonempty ticker.");
    }
    const key = stockKey(row.year, row.ticker);
    if (stockIndex.has(key)) throw new Error(`Duplicate stock-year key: ${key}`);
    stockIndex.set(key, row);
    coverage.add(row.year);
    if (row.period_end && (!periodEnds.has(row.year) || row.period_end > periodEnds.get(row.year))) {
      periodEnds.set(row.year, row.period_end);
    }
    if (Number.isFinite(row.annualized_return) && Number.isFinite(row.annualized_volatility) && row.annualized_volatility >= 0) {
      pointIndex.set(key, row);
      addRow(pointsByYear, row.year, row);
    } else excludedStockRows++;
  }

  for (const row of industryRows) {
    if (!Number.isInteger(row.year)) throw new Error("Industry rows require an integer year.");
    const key = industryKey(row.year, row.sector, row.industry);
    if (industryKeys.has(key)) throw new Error(`Duplicate industry key: ${key}`);
    industryKeys.add(key);
    coverage.add(row.year);
    if (hasText(row.sector) && hasText(row.industry) && Number.isFinite(row.mean_annualized_return) &&
        Number.isFinite(row.mean_annualized_volatility) && row.mean_annualized_volatility >= 0 &&
        Number.isInteger(row.company_count) && row.company_count > 0) {
      industryIndex.set(key, row);
      addRow(industriesByYear, row.year, row);
    } else excludedIndustryRows++;
  }

  const years = Object.freeze([...coverage].sort((first, second) => first - second));
  if (!years.length) throw new Error("No annual data coverage was loaded.");
  for (const rows of pointsByYear.values()) Object.freeze(rows);
  for (const rows of industriesByYear.values()) {
    rows.sort((first, second) => first.industry.localeCompare(second.industry) || first.sector.localeCompare(second.sector));
    Object.freeze(rows);
  }
  const stats = Object.freeze({
    companyCount: companyRows.length,
    stockRowCount: stockRows.length,
    industryRowCount: industryRows.length,
    eligibleStockRowCount: stockRows.length - excludedStockRows,
    eligibleIndustryRowCount: industryRows.length - excludedIndustryRows,
    excludedStockRows,
    excludedIndustryRows
  });

  function getCompany(ticker) {
    return typeof ticker === "string" ? companyIndex.get(ticker) ?? null : null;
  }

  function getStockRow(year, ticker) {
    const value = integerOrNull(year);
    return value !== null && typeof ticker === "string" ? stockIndex.get(stockKey(value, ticker)) ?? null : null;
  }

  function getStockRows(year) {
    return pointsByYear.get(integerOrNull(year)) ?? EMPTY_ROWS;
  }

  function getIndustryRows(year) {
    return industriesByYear.get(integerOrNull(year)) ?? EMPTY_ROWS;
  }

  function getIndustryRow(year, sector, industry) {
    const value = integerOrNull(year);
    return value !== null && hasText(sector) && hasText(industry)
      ? industryIndex.get(industryKey(value, sector, industry)) ?? null : null;
  }

  function getIndustryForCompany(year, ticker) {
    const company = getCompany(ticker);
    return company ? getIndustryRow(year, company.sector, company.industry) : null;
  }

  function getViewData(year, ticker) {
    const value = integerOrNull(year);
    return Object.freeze({
      year: value,
      ticker: typeof ticker === "string" ? ticker : null,
      points: getStockRows(value),
      industries: getIndustryRows(value),
      company: getCompany(ticker),
      selectedAnnualRow: getStockRow(value, ticker),
      selectedPoint: value !== null && typeof ticker === "string" ? pointIndex.get(stockKey(value, ticker)) ?? null : null,
      selectedIndustry: getIndustryForCompany(value, ticker)
    });
  }

  return Object.freeze({
    getCompany,
    getCompanies: () => companyRows,
    getStockRow,
    getStockRows,
    getIndustryRows,
    getIndustryRow,
    getIndustryForCompany,
    getYears: () => years,
    getPeriodEnd: year => periodEnds.get(integerOrNull(year)) ?? null,
    getStats: () => stats,
    getViewData
  });
}

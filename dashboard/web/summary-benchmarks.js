// Use the same eligible stock-year rows as Chart 2's sector comparison.
export function sectorBenchmark(rows, sector) {
  if(typeof sector!=='string'||!sector.trim())return null;
  const eligible=rows.filter(row=>row.sector===sector&&Number.isFinite(row.annualized_return)&&Number.isFinite(row.annualized_volatility)&&row.annualized_volatility>=0);
  if(!eligible.length)return null;
  const mean=key=>eligible.reduce((sum,row)=>sum+row[key],0)/eligible.length;
  return {count:eligible.length,annualizedReturn:mean('annualized_return'),annualizedVolatility:mean('annualized_volatility')};
}
export function benchmarkComparison(value, average) {
  if(!Number.isFinite(average))return {average:'Sector average unavailable',difference:''};
  const label=`Sector avg ${(average*100).toFixed(1)}%`;
  if(!Number.isFinite(value))return {average:label,difference:'Stock metric unavailable'};
  const points=(value-average)*100;
  const difference=Math.abs(points)<.05?'About the sector average':`${Math.abs(points).toFixed(1)} pp ${points>0?'above':'below'} sector`;
  return {average:label,difference};
}

import {installMetricHelp,enhanceMetricHelp,metricHelp} from './metric-help.js';
import {sectorBenchmark,benchmarkComparison} from './summary-benchmarks.js';
import {asset} from './runtime.js';
import {mountStockComparison} from "./charts/network/comparison.mjs?v=restore-scatter-1";
import {theme,sectorColor,plotLayout,plotConfig} from './theme.js';
import {createYbDataAdapter} from './charts/risk-return/data-adapter.js';
import {createYbFigure1} from './charts/risk-return/figure1.js';
import {mountStockRelationshipNetwork} from './charts/network/network.mjs';
import {api,plotFigure} from './charts/api.js';
import {mountIndustry} from './charts/industry.js?v=industry-layout-2';
import {mountPeers} from './charts/peers.js';
import {mountForecasts} from './charts/forecasts.js';

installMetricHelp();
const $=s=>document.querySelector(s),grid=$('#chart-grid'),status=$('#global-status');
const definitions=[
 ['Return & Risk','Compare annualized returns and price swings. Each dot is a stock; select one to explore it.'],
 ['Compare Industries','How does the stock’s sector compare? Explore average returns and price swings across sectors or detailed industries.'],
 ['Historical Performance','Explore growth over the full available history, alongside market, industry and similar-stock benchmarks. Each line starts from its own available baseline.'],
 ['Similar Stocks (K-means Clustering)','Which stocks have similar recent returns and price swings? Explore groups of stocks in a monthly snapshot.'],
 ['Stock Relationship Network','Which stocks have tended to rise and fall together? Explore relationships in their historical daily returns.'],
 ['Volatility Prediction & Historical Accuracy','How much might prices fluctuate over five trading days? Compare past model estimates with what actually happened.']
];
let state={year:2025,ticker:'NVDA'},page='overview',generation=0,cleanups=[];
let companies,adapter,months,stockRows;
const pct=v=>v==null||!Number.isFinite(+v)?'N/A':`${(+v*100).toFixed(1)}%`;
function setStatus(message,error=false){status.textContent=message;status.classList.toggle('error',error);}
function selectTicker(ticker){if(!companies.some(c=>c.ticker===ticker))return;state={...state,ticker};$('#stock-search').value=ticker;render();}
function summary(){
 const c=companies.find(c=>c.ticker===state.ticker),row=adapter.getStockRow(state.year,state.ticker),color=sectorColor(c.sector);
 $('#company-name').textContent=c.company_name;$('#company-ticker').textContent=state.ticker;$('#company-mark').textContent=state.ticker.slice(0,2);$('#company-mark').style.color=color;$('#company-mark').style.background=color+'15';
 $('#summary-return').textContent=pct(row?.annualized_return);$('#summary-return').style.color=row?.annualized_return<0?'#c4405a':'#168266';$('#summary-volatility').textContent=pct(row?.annualized_volatility);$('#summary-volatility').style.color=theme.metrics.volatility;
 $('#summary-sector').textContent=c.sector||'Unavailable';$('#summary-sector').style.color=color;$('#summary-industry').textContent=c.industry||'Classification unavailable';
 const end=stockRows.filter(r=>+r.year===state.year).map(r=>r.period_end).sort().at(-1);
 $('#coverage').textContent=row?`Annual summary: ${row.period_start} to ${row.period_end}`:`No annual summary for ${state.ticker} / ${state.year}`;
 $('#year').value=state.year;$('#stock-search').value=state.ticker;
 $('#page-description').textContent=page==='overview'?'Understand Stocks Before You Invest.':definitions[Number(page.slice(5))-1][1];
 $('#page-intro').hidden=page!=='overview';
 $('#dataset-coverage').textContent=`${companies.length} US companies · Analysis year: ${state.year}${state.year===2026?' (partial year)':''} · Annual data through ${end}`;
 const benchmark=sectorBenchmark(adapter.getStockRows(state.year),c.sector);
 const returnComparison=benchmarkComparison(row?.annualized_return,benchmark?.annualizedReturn);
 const volatilityComparison=benchmarkComparison(row?.annualized_volatility,benchmark?.annualizedVolatility);
 $('#return-benchmark').textContent=returnComparison.average;$('#return-comparison').textContent=returnComparison.difference;
 $('#volatility-benchmark').textContent=volatilityComparison.average;$('#volatility-comparison').textContent=volatilityComparison.difference;
 $('#summary-benchmark-note').textContent=benchmark?`${state.year} · ${c.sector} · Mean of ${benchmark.count} eligible stocks · pp = percentage points`:`${state.year} · Sector comparison unavailable${c.sector?' for '+c.sector:': missing classification'}`;
 if(benchmark)$('#summary-benchmark-note').insertAdjacentHTML('beforeend',' '+metricHelp('percentagePoints'));
 $('#summary-benchmark-note').title='Sector averages use the same eligible stock-year observations as Chart 2 and include the selected stock when eligible. A higher or lower value is a comparison, not a rating.';
 return c;
}
async function networkChart(root,snapshot,onSelect,isDetail){
 root.innerHTML='<div class="local-controls"><label>Correlation window<select><option value="90">Last 90 calendar days</option><option value="180">Last 180 calendar days</option><option value="year">Full selected year</option></select></label></div><div class="network-host"><p class="loading">Calculating correlations…</p></div><p class="chart-note">At least 60 shared trading-day observations per pair. These stocks have moved together historically; they may differ from the similar-stock groups in Chart 4.</p>';
 const host=root.querySelector('.network-host'),control=root.querySelector('select');let cleanup,alive=true,request=0;
 let comparison;if(isDetail){const comparisonHost=document.createElement('div');comparisonHost.className='comparison-host';root.append(comparisonHost);comparison=mountStockComparison(comparisonHost,window.d3);}
 async function draw(){const id=++request;try{const data=await api('network',{year:snapshot.year,window:control.value});if(!alive||id!==request)return;cleanup?.();host.innerHTML='';
 if(!data.nodes.some(n=>n.id===snapshot.ticker)){if(comparison)root.querySelector('.comparison-host').hidden=true;host.innerHTML='<p class="loading">Selected stock has insufficient observations in this window.</p>';return;}
 if(comparison){root.querySelector('.comparison-host').hidden=false;comparison(data,snapshot.ticker);}
 cleanup=mountStockRelationshipNetwork(host,{d3:window.d3,data,initialSelected:snapshot.ticker,onSelect:n=>{if(n.id!==snapshot.ticker)onSelect(n.id);}});
 }catch(e){if(alive)host.textContent=e.message;}}
 control.onchange=draw;await draw();return()=>{alive=false;cleanup?.();comparison?.destroy();};
}
async function render(){
 const id=++generation;for(const cleanup of cleanups)cleanup();cleanups=[];
 const snapshot={...state},c=summary();
 document.querySelectorAll('nav a').forEach(a=>{const active=a.dataset.page===page;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 $('#page-title').textContent=page==='overview'?'StockLens — Returns, Risk & Relationships':definitions[Number(page.slice(5))-1][0];
 grid.classList.toggle('detail',page!=='overview');grid.replaceChildren();setStatus('Loading analysis…');
 const numbers=page==='overview'?[1,2,3,4,5,6]:[Number(page.slice(5))];
 const jobs=numbers.map(async n=>{
  const card=document.createElement('article');card.className='card';card.dataset.chart=n;
  card.innerHTML=`<div class="card-heading"><h2><span class="chart-number">${n}</span>${definitions[n-1][0]}</h2>${page==='overview'?`<a class="open-chart" href="#chart${n}">Open chart</a>`:''}</div><p class="card-subtitle">${definitions[n-1][1]}</p><div class="chart-body"><p class="loading">Loading chart…</p></div>`;grid.append(card);
  const root=card.querySelector('.chart-body');let dispose;
  try{
   if(n===1){root.innerHTML='<div class="metric-help-key"><span>Annualized return <span data-metric-help="annualReturn"></span></span><span>Annualized volatility <span data-metric-help="annualVolatility"></span></span></div>';const chart=createYbFigure1({root,d3:window.d3,dataAdapter:adapter,onTickerSelect:selectTicker});chart.update({selectedYear:snapshot.year,selectedTicker:snapshot.ticker});dispose=()=>chart.destroy();}
   if(n===2)dispose=await mountIndustry(root,snapshot,c,page!=='overview');
   if(n===3){const figure=await api('chart3',{ticker:snapshot.ticker});if(id!==generation)return;root.innerHTML='<div class="plot"></div>';const plot=root.querySelector('.plot');const notes=figure.layout.annotations||[];const chartFigure={...figure,layout:{...figure.layout,annotations:[]}};await plotFigure(plot,chartFigure,plotLayout(),plotConfig);if(notes.length){const note=document.createElement('p');note.className='chart-note performance-note';note.textContent=notes.map(a=>a.text.replace(/<br\s*\/?\s*>/gi,'\n')).join('\n');root.append(note);}dispose=()=>Plotly.purge(plot);}
   if(n===4)dispose=await mountPeers(root,snapshot,months,selectTicker);
   if(n===5)dispose=await networkChart(root,snapshot,selectTicker,page!=='overview');
   if(n===6)dispose=await mountForecasts(root,snapshot);
   if(id===generation)enhanceMetricHelp(root);
   if(dispose){if(id!==generation)dispose();else cleanups.push(dispose);}
  }catch(e){if(id===generation){root.replaceChildren();const error=document.createElement('p');error.className='chart-error';error.textContent=e.message;root.append(error);}throw e;}
 });
 const results=await Promise.allSettled(jobs);if(id!==generation)return;
 const failed=results.filter(r=>r.status==='rejected');setStatus(failed.length?`${failed.length} chart(s) could not load. See the chart message.`:'',failed.length>0);
}
function navigate(){const target=location.hash.slice(1);page=/^chart[1-6]$/.test(target)?target:'overview';if(adapter)render();}
try{
 const [cs,stocks,industries,clusters]=await Promise.all([d3.csv(asset('data/companies.csv')),d3.csv(asset('data/stock_risk_return.csv')),d3.csv(asset('data/industry_risk_return.csv')),d3.csv(asset('data/model_c_monthly_clusters.csv'))]);
 companies=cs;stockRows=stocks;months=[...new Set(clusters.map(r=>r.cluster_month))].sort();adapter=createYbDataAdapter({companies:cs,stockRiskReturn:stocks,industryRiskReturn:industries});
 for(const year of [...adapter.getYears()].sort((a,b)=>b-a))$('#year').add(new Option(year,year));
 for(const c of companies){const option=document.createElement('option');option.value=c.ticker;option.label=c.company_name;$('#companies').append(option);}
 for(const sector of Object.keys(theme.sectors).filter(s=>s!=='Unknown')){const item=document.createElement('span'),dot=document.createElement('i');dot.className='sector-dot';dot.style.background=sectorColor(sector);item.append(dot,document.createTextNode(sector));$('#sector-legend').append(item);}
 $('#year').onchange=()=>{state={...state,year:+$('#year').value};render();};
 $('#search-form').onsubmit=e=>{e.preventDefault();const query=$('#stock-search').value.trim().toUpperCase();const c=companies.find(c=>c.ticker===query||c.company_name.toUpperCase()===query);if(c)selectTicker(c.ticker);else setStatus('Choose a valid ticker or company name from the search suggestions.',true);};
 window.addEventListener('hashchange',navigate);navigate();
}catch(e){setStatus('Unable to initialize dashboard: '+e.message,true);}

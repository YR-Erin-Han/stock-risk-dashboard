import {theme} from '../theme.js';
import {asset} from '../runtime.js';
const files=new Map();
async function load(path){
  if(!files.has(path))files.set(path,fetch(asset('data/precomputed/'+path)).then(async r=>{
    if(!r.ok)throw Error('Unable to load static data: '+path);
    if(!path.endsWith('.gz'))return r.json();
    if(typeof DecompressionStream==='undefined')throw Error('This dashboard requires a modern browser with gzip decompression support.');
    // .gz files are ordinary static assets, deliberately decoded in the browser.
    const bytes=new Uint8Array(await r.arrayBuffer());
    if(bytes[0]!==31||bytes[1]!==139)return JSON.parse(new TextDecoder().decode(bytes));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }).catch(e=>{files.delete(path);throw e;}));
  return files.get(path);
}
function metrics(rows){return ['A','B','C'].map(model=>{
  const actual=rows.map(r=>r.target_volatility_5d),n=actual.length;
  if(!n)return {model,count:0,mae:null,rmse:null,r2:null};
  const mean=actual.reduce((a,b)=>a+b,0)/n;let ae=0,se=0,ss=0;
  rows.forEach(r=>{const error=r[`prediction_${model}_volatility_5d`]-r.target_volatility_5d;ae+=Math.abs(error);se+=error*error;ss+=(r.target_volatility_5d-mean)**2;});
  return {model,count:n,mae:ae/n,rmse:Math.sqrt(se/n),r2:ss>0?1-se/ss:null};
});}
function pooledMetrics(rows){
  let n=0,sy=0,sy2=0,ae=[0,0,0],se=[0,0,0];
  for(const r of rows){n+=r[1];sy+=r[2];sy2+=r[3];for(let m=0;m<3;m++){ae[m]+=r[4+2*m];se[m]+=r[5+2*m];}}
  const ss=n?sy2-sy*sy/n:0;
  return ['A','B','C'].map((model,m)=>({model,count:n,mae:n?ae[m]/n:null,rmse:n?Math.sqrt(se[m]/n):null,r2:n>1&&ss>0?1-se[m]/ss:null}));
}
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
export async function staticPeers(params){
  const manifest=await load('manifest.json');const year=+params.year;
  const months=manifest.months.filter(m=>m.startsWith(String(year)));
  const month=months.includes(params.month)?params.month:months.at(-1);
  const rows=month?await load(`clusters/${month}.json.gz`):[];
  const selected=rows.find(r=>r.ticker===params.ticker);
  const peers=selected?rows.filter(r=>r.cluster_id===selected.cluster_id&&r.ticker!==params.ticker).map(r=>({...r,distance:Math.hypot(r.z_return-selected.z_return,r.z_volatility-selected.z_volatility)})).sort((a,b)=>a.distance-b.distance||a.ticker.localeCompare(b.ticker)).slice(0,5):[];
  const ids=new Set(peers.map(r=>r.ticker));
  const focused=params.view==='focus'&&selected;
  const visible=focused?[selected,...peers]:rows;
  const ranges=['stock_volatility_21d','stock_return_21d'].map(key=>{const vals=visible.length?visible.map(r=>r[key]):[0];const lo=Math.min(...vals),hi=Math.max(...vals),padding=Math.max(hi-lo,.001)*.2;return [lo-padding,hi+padding];});
  const [xr,yr]=ranges;
  const traces=theme.clusters.map((color,cluster)=>{
    const group=rows.filter(r=>r.cluster_id===cluster).map(r=>({...r,priority:r.ticker===params.ticker?2:ids.has(r.ticker)?1:0})).sort((a,b)=>a.priority-b.priority||a.ticker.localeCompare(b.ticker));
    return {type:'scatter',mode:'markers',name:`Cluster ${cluster}`,x:group.map(r=>r.stock_volatility_21d),y:group.map(r=>r.stock_return_21d),marker:{color,size:group.map(r=>r.priority===2?16:r.priority===1?12:8),symbol:group.map(r=>r.priority===2?'star':'circle'),opacity:selected&&cluster===selected.cluster_id?1:.18,line:{color:group.map(r=>r.priority===2?'#000000':'#172033'),width:group.map(r=>r.priority===2?3:r.priority===1?2:0)}},customdata:group.map(r=>[r.ticker,r.company_name,r.industry,cluster]),hovertemplate:'Ticker: %{customdata[0]}<br>Company: %{customdata[1]}<br>Industry: %{customdata[2]}<br>Cluster: %{customdata[3]}<br>21-day return: %{y:.2%}<br>21-day volatility: %{x:.2%}<extra></extra>'};
  });
  // Preserve the Python handoff's six-label packing at its intended 600px height.
  const ordered=(selected?[selected,...peers]:[]).sort((a,b)=>a.stock_return_21d-b.stock_return_21d||a.ticker.localeCompare(b.ticker));
  const edge=18/425,gap=32/425;
  const positions=ordered.map(r=>clip((r.stock_return_21d-yr[0])/(yr[1]-yr[0]),edge,1-edge));
  for(let i=1;i<positions.length;i++)positions[i]=Math.max(positions[i],positions[i-1]+gap);
  if(positions.length)positions[positions.length-1]=Math.min(positions.at(-1),1-edge);
  for(let i=positions.length-2;i>=0;i--)positions[i]=Math.min(positions[i],positions[i+1]-gap);
  const annotations=ordered.map((r,i)=>{const x=(r.stock_volatility_21d-xr[0])/(xr[1]-xr[0]),labelX=clip(x+(x<=.5?.1:-.1),.12,.88);return {x:r.stock_volatility_21d,y:r.stock_return_21d,xref:'x',yref:'y',ax:xr[0]+labelX*(xr[1]-xr[0]),ay:yr[0]+positions[i]*(yr[1]-yr[0]),axref:'x',ayref:'y',text:r.ticker,xanchor:'center',yanchor:'middle',showarrow:true,arrowhead:0,arrowwidth:1,arrowcolor:'#94a3b8',bgcolor:'rgba(255,255,255,0.9)',borderpad:3,font:{size:12,color:'#172033'}};});
  let status=month?`Cluster month: ${month} | `:'No clustering data available for the selected year.';
  if(month){if(!rows.length)status+='No valid clustering coordinates available for this month.';else if(!selected)status+=`${params.ticker}: no valid cluster membership and coordinates; showing full monthly snapshot.`;else status+=`${params.ticker} · Cluster ${selected.cluster_id} · ${focused?peers.length+' nearest peers':(rows.filter(r=>r.cluster_id===selected.cluster_id).length-1)+' peers'}`;}
  return {figure:{data:traces,layout:{annotations,dragmode:false,xaxis:{title:{text:'Trailing 21-Day Volatility (%)'},tickformat:'.1%',fixedrange:true,range:xr},yaxis:{title:{text:'Trailing 21-Day Return (%)'},tickformat:'.1%',fixedrange:true,range:yr},shapes:[{type:'line',xref:'paper',x0:0,x1:1,y0:0,y1:0,line:{dash:'dash',color:'#9ca3af',width:1}}]}},status,note:manifest.clusterNote};
}
export async function staticApi(route,params={}){
  const {ticker='NVDA',year=2025,window='90',level='sector'}=params;
  if(route==='chart3')return load(`performance/${ticker}.json.gz`);
  if(route==='chart4')return staticPeers(params);
  if(route==='network')return load(`networks/${year}-${window}.json.gz`);
  if(route==='industries')return load(`industries/${year}-${level}.json.gz`);
  if(route==='returns'){
    const [network,full]=await Promise.all([staticApi('network',params),load(`returns/${year}.json.gz`)]);
    const indices=full.dates.flatMap((d,i)=>d>=network.startDate&&d<=network.endDate?[i]:[]);
    return {dates:indices.map(i=>full.dates[i]),returns:Object.fromEntries(network.nodes.map(n=>[n.id,indices.map(i=>full.returns[n.id]?.[i]??null)]))};
  }
  if(route==='forecasts'){
    if(params.start&&params.end&&params.start>params.end)throw Error('History start must be on or before end');
    const manifest=await load('manifest.json');const all=manifest.forecastTickers.includes(ticker)?await load(`forecasts/${ticker}.json.gz`):[];
    const rows=all.filter(r=>r.date.startsWith(String(year)));
    const inRange=d=>d.startsWith(String(year))&&(!params.start||d>=params.start)&&(!params.end||d<=params.end);
    const evaluated=rows.filter(r=>inRange(r.date));
    const result=params.scope==='all'?pooledMetrics((await load('forecast-summaries.json.gz')).filter(r=>inRange(r[0]))):metrics(evaluated);
    return {rows,metrics:result,scope:params.scope||'stock',split:+year===2024?'validation':'test',note:'Historical evaluation. Five-day volatility is not annualized. Forecast reference dates end 2026-10-23; observed windows end 2026-10-30. No live forecast is generated.'};
  }
  throw Error('Unsupported static data route: '+route);
}

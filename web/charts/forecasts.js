import {api} from './api.js';
import {theme,plotLayout,plotConfig} from '../theme.js';
export async function mountForecasts(root,state) {
  root.innerHTML='<div class="local-controls"><label>Forecast date<select class="date"></select></label><label>Model<select class="model"><option value="all">All models</option><option>A</option><option>B</option><option>C</option></select></label><label>Metrics scope<select class="scope"><option value="stock">Selected stock</option><option value="all">All stocks</option></select></label><label>History start<input class="start" type="date"></label><label>History end<input class="end" type="date"></label><button class="download" type="button">Download CSV</button></div><div class="forecast-layout"><div><h3>Next five trading days</h3><div class="forecast-bars"></div></div><div><h3>Historical accuracy</h3><table class="model-table"><thead><tr><th>Model</th><th>MAE (pp)</th><th>RMSE (pp)</th><th>R²</th></tr></thead><tbody></tbody></table><p class="chart-note metric-note"></p></div></div><div class="forecast-history"></div><p class="chart-note forecast-note"></p>';
  const start=root.querySelector('.start'),end=root.querySelector('.end');start.value=`${state.year}-01-01`;end.value=`${state.year}-12-31`;
  const date=root.querySelector('.date'),model=root.querySelector('.model'),scope=root.querySelector('.scope'),bars=root.querySelector('.forecast-bars'),history=root.querySelector('.forecast-history');
  let data,alive=true,request=0;const names=['A','B','C'],colors=[theme.metrics.return,'#7c3aed',theme.metrics.peers];
  const layout=()=>plotLayout({margin:{l:50,r:15,t:30,b:40},yaxis:{tickformat:'.1%',gridcolor:'#edf1f7'},legend:{orientation:'h',y:1.18,font:{size:10}}});
  function draw(){
    if(!alive||!data)return;const historyRows=data.rows.filter(r=>r.date>=start.value&&r.date<=end.value);const row=data.rows.find(r=>r.date===date.value);
    const annotations=!row?[{xref:'paper',yref:'paper',x:.5,y:.5,text:'No forecasts for this stock / year',showarrow:false}]:[];
    Plotly.react(bars,row?[{type:'bar',x:names.map(n=>'Model '+n),y:names.map(n=>row[`prediction_${n}_volatility_5d`]),marker:{color:colors},hovertemplate:'%{x}: %{y:.2%}<extra></extra>'}]:[],{...layout(),annotations,shapes:row?[{type:'line',xref:'paper',x0:0,x1:1,y0:row.target_volatility_5d,y1:row.target_volatility_5d,line:{color:theme.metrics.market,dash:'dot'}}]:[]},plotConfig);
    const traces=[{name:'Observed',x:historyRows.map(r=>r.date),y:historyRows.map(r=>r.target_volatility_5d),line:{color:theme.metrics.market,width:1.5}}];
    names.forEach((n,i)=>{if(model.value==='all'||model.value===n)traces.push({name:'Model '+n,x:historyRows.map(r=>r.date),y:historyRows.map(r=>r[`prediction_${n}_volatility_5d`]),line:{color:colors[i],width:1.7}});});
    Plotly.react(history,traces,{...layout(),annotations,hovermode:'x unified',xaxis:{type:'date',gridcolor:'#edf1f7'},shapes:row?[{type:'line',yref:'paper',y0:0,y1:1,x0:row.date,x1:row.date,line:{color:'#b8c8e0',dash:'dot'}}]:[]},plotConfig);
    const format=(v,m=1)=>v==null?'—':(v*m).toFixed(3);
    root.querySelector('tbody').innerHTML=data.metrics.map(r=>`<tr><td>Model ${r.model}</td><td>${format(r.mae,100)}</td><td>${format(r.rmse,100)}</td><td>${format(r.r2)}</td></tr>`).join('');
    root.querySelector('.metric-note').textContent=`${start.value}–${end.value} · ${data.split} · ${scope.value==='all'?'all stocks':state.ticker} · ${data.metrics[0]?.count.toLocaleString()||0} records. Lower MAE / RMSE is better.`;
    root.querySelector('.forecast-note').textContent=(row?`Reference ${row.date} · outcome window ends ${row.target_end_date}. Dotted bar line: observed volatility. `:'')+data.note;
    root.querySelector('.download').disabled=!data.rows.length;
  }
  async function load(){const id=++request;try{const next=await api('forecasts',{ticker:state.ticker,year:state.year,scope:scope.value,start:start.value,end:end.value});if(!alive||id!==request)return;data=next;const previous=date.value;date.replaceChildren(...data.rows.map(r=>new Option(r.date,r.date)));if(data.rows.length)date.value=data.rows.some(r=>r.date===previous)?previous:data.rows.at(-1).date;date.disabled=!data.rows.length;draw();}catch(e){if(alive)root.querySelector('.forecast-note').textContent=e.message;}}
  date.onchange=draw;model.onchange=draw;scope.onchange=load;start.onchange=load;end.onchange=load;
  root.querySelector('.download').onclick=()=>{if(!data?.rows.length)return;const columns=Object.keys(data.rows[0]),text=['ticker,'+columns.join(','),...data.rows.filter(r=>r.date>=start.value&&r.date<=end.value).map(r=>[state.ticker,...columns.map(k=>r[k])].join(','))].join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=`${state.ticker}-${state.year}-forecasts.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  await load();return()=>{alive=false;Plotly.purge(bars);Plotly.purge(history);};
}

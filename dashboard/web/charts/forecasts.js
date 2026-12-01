import {api} from './api.js';
import {theme,plotLayout,plotConfig} from '../theme.js';

export async function mountForecasts(root,state) {
  root.innerHTML=`
    <div class="local-controls">
      <label>Forecast date<select class="date"></select></label>
      <label>History start<input class="start" type="date"></label>
      <label>History end<input class="end" type="date"></label>
      <button class="download" type="button">Download CSV</button>
    </div>
    <div class="forecast-layout">
      <section class="forecast-estimates"><h3>Next five trading days <span data-metric-help="fiveDayVolatility"></span></h3><div class="forecast-bars"></div></section>
      <section class="forecast-accuracy">
        <div class="accuracy-heading"><h3>Historical accuracy</h3>
          <label>Metrics scope<select class="scope">
            <option value="stock">Selected stock / date range</option>
            <option value="all">All stocks / selected date range</option>
          </select></label>
        </div>
        <p class="metric-caption metric-note"></p>
        <table class="model-table"><thead><tr><th>Model</th><th>MAE (pp) <span data-metric-help="percentagePoints"></span></th><th>RMSE (pp) <span data-metric-help="percentagePoints"></span></th><th>R² <span data-metric-help="rSquared"></span></th></tr></thead><tbody></tbody></table>
        <p class="accuracy-note">Lower MAE and RMSE indicate smaller errors. Higher R² indicates better fit; negative R² is possible. Errors are in percentage points (pp).</p>
        <p class="metric-count"></p>
      </section>
    </div>
    <section class="forecast-history-section">
      <div class="history-heading"><div><h3>Predicted vs. observed volatility <span data-metric-help="fiveDayVolatility"></span></h3><p class="history-caption"></p></div>
        <div class="model-buttons" role="group" aria-label="Historical model">
          <button type="button" data-model="all" class="active" aria-pressed="true">All models</button>
          <button type="button" data-model="A" aria-pressed="false">Model A</button>
          <button type="button" data-model="B" aria-pressed="false">Model B</button>
          <button type="button" data-model="C" aria-pressed="false">Model C</button>
        </div>
      </div>
      <div class="forecast-history"></div>
    </section>
    <p class="chart-note forecast-note"></p>`;
  const start=root.querySelector('.start'),end=root.querySelector('.end');
  start.value=`${state.year}-01-01`;end.value=`${state.year}-12-31`;
  const date=root.querySelector('.date'),scope=root.querySelector('.scope');
  const bars=root.querySelector('.forecast-bars'),history=root.querySelector('.forecast-history');
  const buttons=[...root.querySelectorAll('[data-model]')];
  let data,alive=true,request=0,model='all';
  const names=['A','B','C'],colors=[theme.metrics.return,'#7c3aed',theme.metrics.peers];
  const layout=()=>plotLayout({margin:{l:50,r:15,t:30,b:40},yaxis:{tickformat:'.1%',gridcolor:'#edf1f7'},legend:{orientation:'h',y:1.18,font:{size:10}}});
  function draw(){
    if(!alive||!data)return;
    const historyRows=data.rows.filter(r=>r.date>=start.value&&r.date<=end.value);
    const row=data.rows.find(r=>r.date===date.value);
    const annotations=!row?[{xref:'paper',yref:'paper',x:.5,y:.5,text:'No forecasts for this stock / year',showarrow:false}]:[];
    Plotly.react(bars,row?[{type:'bar',x:names.map(n=>'Model '+n),y:names.map(n=>row[`prediction_${n}_volatility_5d`]),marker:{color:colors},hovertemplate:'%{x}: %{y:.2%}<extra></extra>'}]:[],{
      ...layout(),annotations,shapes:row?[{type:'line',xref:'paper',x0:0,x1:1,y0:row.target_volatility_5d,y1:row.target_volatility_5d,line:{color:theme.metrics.market,dash:'dot'}}]:[]
    },plotConfig);
    const traces=[{name:'Observed',x:historyRows.map(r=>r.date),y:historyRows.map(r=>r.target_volatility_5d),line:{color:theme.metrics.market,width:1.5}}];
    names.forEach((n,i)=>{
      if(model==='all'||model===n)traces.push({name:'Model '+n,x:historyRows.map(r=>r.date),y:historyRows.map(r=>r[`prediction_${n}_volatility_5d`]),line:{color:colors[i],width:1.7,dash:['solid','dash','dot'][i]}});
    });
    Plotly.react(history,traces,{
      ...layout(),annotations,hovermode:'x unified',xaxis:{type:'date',gridcolor:'#edf1f7'},
      shapes:row?[{type:'line',yref:'paper',y0:0,y1:1,x0:row.date,x1:row.date,line:{color:'#b8c8e0',dash:'dot'}}]:[]
    },plotConfig);
    buttons.forEach(button=>{const active=button.dataset.model===model;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    root.querySelector('.history-caption').textContent=`${state.ticker} · ${model==='all'?'All models':'Model '+model} · ${historyRows.length.toLocaleString()} forecast dates`;
    const format=(v,m=1)=>v==null?'—':(v*m).toFixed(3);
    root.querySelector('tbody').innerHTML=data.metrics.map(r=>`<tr><td><span class="model-dot" style="background:${colors[names.indexOf(r.model)]}" aria-hidden="true"></span>Model ${r.model}</td><td>${format(r.mae,100)}</td><td>${format(r.rmse,100)}</td><td>${format(r.r2)}</td></tr>`).join('');
    const period=data.split==='validation'?`Validation (${state.year})`:`Test (${state.year})`;
    root.querySelector('.metric-caption').textContent=`${scope.value==='all'?'All stocks':state.ticker} · ${period} · ${start.value} to ${end.value}`;
    root.querySelector('.metric-count').textContent=`${data.metrics[0]?.count.toLocaleString()||0} evaluated stock-date records`;
    root.querySelector('.forecast-note').textContent=(row?`Reference ${row.date} · outcome window ends ${row.target_end_date}. Dotted bar line: observed volatility. `:'')+data.note;
    root.querySelector('.download').disabled=!data.rows.length;
  }
  async function load(){
    const id=++request;
    try{
      const next=await api('forecasts',{ticker:state.ticker,year:state.year,scope:scope.value,start:start.value,end:end.value});
      if(!alive||id!==request)return;
      data=next;const previous=date.value;
      date.replaceChildren(...data.rows.map(r=>new Option(r.date,r.date)));
      if(data.rows.length)date.value=data.rows.some(r=>r.date===previous)?previous:data.rows.at(-1).date;
      date.disabled=!data.rows.length;draw();
    }catch(e){if(alive)root.querySelector('.forecast-note').textContent=e.message;}
  }
  date.onchange=draw;scope.onchange=load;start.onchange=load;end.onchange=load;
  buttons.forEach(button=>{button.onclick=()=>{model=button.dataset.model;draw();};});
  root.querySelector('.download').onclick=()=>{
    if(!data?.rows.length)return;
    const columns=Object.keys(data.rows[0]);
    const text=['ticker,'+columns.join(','),...data.rows.filter(r=>r.date>=start.value&&r.date<=end.value).map(r=>[state.ticker,...columns.map(k=>r[k])].join(','))].join('\n');
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv'})),a=document.createElement('a');
    a.href=url;a.download=`${state.ticker}-${state.year}-forecasts.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  await load();return()=>{alive=false;Plotly.purge(bars);Plotly.purge(history);};
}

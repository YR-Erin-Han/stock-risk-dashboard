import {api} from './api.js';
import {theme,sectorColor,plotLayout,plotConfig} from '../theme.js';
export async function mountIndustry(root,state,company,isDetail) {
  root.innerHTML=(isDetail?'<div class="local-controls"><label>Comparison level<select><option value="sector">Sectors</option><option value="industry">Detailed industries</option></select></label></div>':'')+'<div class="metric-help-key"><span>Annualized return <span data-metric-help="annualReturn"></span></span><span>Annualized volatility <span data-metric-help="annualVolatility"></span></span></div><div class="classification-key"></div><div class="industry-scroll"><div class="plot"></div></div><p class="chart-note">Arithmetic mean of eligible stocks’ annualized metrics; volatility is not portfolio volatility. Labels use the shared sector colors.</p>';
  const selector=root.querySelector('select'),plot=root.querySelector('.plot');let alive=true;
  if(selector)selector.value='industry';
  const selectedLevel=()=>selector?.value||'sector';
  async function draw(){
    try{
      const level=selectedLevel(),rows=[...await api('industries',{year:state.year,level})];if(!alive||selectedLevel()!==level)return;
      rows.sort((a,b)=>b.mean_annualized_return-a.mean_annualized_return);
      const selected=rows.find(r=>r.sector===company.sector&&(level==='sector'||r.industry===company.industry));
      root.querySelector('.classification-key').textContent=selected?`Highlighted: ${selected.industry} · ${selected.company_count} eligible companies`:'Selected stock has no matching classification in this year.';
      const height=level==='sector'?(isDetail?440:375):Math.max(440,rows.length*28+110);
      plot.style.height=height+'px';
      const labels=rows.map(r=>r.industry),common={type:'bar',orientation:'h',y:labels,customdata:rows.map(r=>[r.sector,r.company_count])};
      await Plotly.react(plot,[{...common,name:'Annualized return',x:rows.map(r=>r.mean_annualized_return),marker:{color:theme.metrics.return},hovertemplate:'%{y}<br>Return: %{x:.2%}<br>Sector: %{customdata[0]}<br>Companies: %{customdata[1]}<extra></extra>'},{...common,name:'Annualized volatility',x:rows.map(r=>r.mean_annualized_volatility),marker:{color:theme.metrics.volatility},hovertemplate:'%{y}<br>Volatility: %{x:.2%}<extra></extra>'}],plotLayout({height,autosize:true,barmode:'group',bargap:0.28,margin:{l:8,r:20,t:25,b:65},legend:{orientation:'h',y:-.15,font:{size:11}},xaxis:{tickformat:'.0%',gridcolor:'#edf1f7'},yaxis:{autorange:'reversed',showticklabels:false},annotations:rows.map(r=>({xref:'paper',x:0,y:r.industry,xanchor:'left',yshift:11,text:(r===selected?'● ':'')+r.industry,showarrow:false,font:{color:sectorColor(r.sector),size:11},bgcolor:'rgba(255,255,255,.85)'}))}),plotConfig);
    }catch(e){if(alive)root.querySelector('.classification-key').textContent=e.message;}
  }
  if(selector)selector.onchange=draw;await draw();return()=>{alive=false;Plotly.purge(plot);};
}

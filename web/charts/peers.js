import {api,plotFigure} from './api.js';
import {plotLayout,plotConfig} from '../theme.js';
export async function mountPeers(root,state,months,onSelect) {
  root.innerHTML='<div class="local-controls"><label>Cluster month<select class="month"></select></label><label>View<select class="view"><option value="full">All clusters</option><option value="focus">Selected & nearest peers</option></select></label></div><div class="plot"></div><p class="chart-note"></p>';
  const month=root.querySelector('.month'),view=root.querySelector('.view'),plot=root.querySelector('.plot');let alive=true,request=0;
  for(const value of months.filter(m=>m.startsWith(String(state.year))))month.add(new Option(value,value));
  if(month.options.length)month.selectedIndex=month.options.length-1;else{month.add(new Option('No clustering data',''));month.disabled=true;}
  async function draw(){const id=++request;try{
    const data=await api('chart4',{ticker:state.ticker,year:state.year,month:month.value,view:view.value});if(!alive||id!==request)return;
    await plotFigure(plot,data.figure,plotLayout({margin:{l:65,r:25,t:80,b:65}}),plotConfig);
    root.querySelector('.chart-note').textContent=data.status+'. '+data.note;
    plot.removeAllListeners?.('plotly_click');plot.on('plotly_click',e=>{const t=e.points[0]?.customdata?.[0];if(t)onSelect(t);});
  }catch(e){if(alive)root.querySelector('.chart-note').textContent=e.message;}}
  month.onchange=draw;view.onchange=draw;await draw();return()=>{alive=false;Plotly.purge(plot);};
}

const explanations = {
  annualReturn: {label:'Annualized return',text:'Past returns shown as a yearly rate. It does not tell you what you will earn next year.'},
  annualVolatility: {label:'Annualized volatility',text:'How much the stock’s price moved up and down, measured on a yearly scale. Higher means bigger swings.'},
  correlation: {label:'Correlation',text:'Do these two stocks tend to move together? Near +1 means they often move in the same direction; near −1 means opposite directions. Near 0 means no clear pattern.'},
  rSquared: {label:'R²',text:'How well did the model’s predictions match what happened? Closer to 1 is better. Below 0 means it did worse than simply using the average.'},
  fiveDayVolatility: {label:'Five-day volatility',text:'How much daily returns vary over the next five trading days. It measures the size of the swings, not whether the price will go up or down.'},
  percentagePoints: {label:'Percentage points (pp)',text:'The gap between two percentages. A return of 15% is 5 percentage points above 10%.'}
};
let sequence=0,installed=false;
const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function metricHelp(key) {
  const entry=explanations[key];if(!entry)throw new Error('Unknown metric explanation: '+key);
  const id=`metric-help-${++sequence}`;
  return `<span class="metric-help"><button type="button" class="metric-help-button" popovertarget="${id}" aria-label="About ${escape(entry.label)}" aria-describedby="${id}">ⓘ</button><span id="${id}" class="metric-popover" popover="auto" role="note"><strong>${escape(entry.label)}</strong><span class="metric-help-copy">${escape(entry.text)}</span></span></span>`;
}
export function enhanceMetricHelp(root=document) {
  for(const slot of root.querySelectorAll('[data-metric-help]')){
    if(!slot.querySelector('.metric-help-button'))slot.innerHTML=metricHelp(slot.dataset.metricHelp);
  }
}
export function installMetricHelp() {
  if(installed)return;installed=true;
  document.addEventListener('beforetoggle',event=>{
    const popup=event.target;
    if(event.newState!=='open'||!popup.classList?.contains('metric-popover'))return;
    const button=document.querySelector(`[popovertarget="${popup.id}"]`);
    if(!button)return;
    const place=()=>{
      const bounds=button.getBoundingClientRect();
      const width=Math.min(320,window.innerWidth-24);
      popup.style.width=width+'px';
      popup.style.left=Math.max(12,Math.min(bounds.left,window.innerWidth-width-12))+'px';
      const height=popup.getBoundingClientRect().height;
      const below=bounds.bottom+9;
      popup.style.top=Math.max(12,below+height>window.innerHeight-12?bounds.top-height-9:below)+'px';
    };
    place();requestAnimationFrame(place);
  },true);
  // Dismiss an open explanation when its source is scrolled away.
  document.addEventListener('scroll',()=>{
    for(const popup of document.querySelectorAll('.metric-popover:popover-open'))popup.hidePopover();
  },true);
  enhanceMetricHelp();
}

export const theme = await fetch(new URL('./theme.json',import.meta.url)).then(r => {
  if (!r.ok) throw new Error('Cannot load shared color theme');
  return r.json();
});
export function sectorColor(sector) { return theme.sectors[sector] || theme.sectors.Unknown; }
export const plotConfig = {responsive:true, displayModeBar:false, scrollZoom:false};
export function plotLayout(extra={}) {
  return {font:{family:'Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif',size:14,color:'#263650'},
    paper_bgcolor:'transparent',plot_bgcolor:'#ffffff',margin:{l:65,r:25,t:35,b:65},
    colorway:theme.clusters,hovermode:'closest',
    xaxis:{gridcolor:'#edf1f7',zerolinecolor:'#d5deeb',automargin:true},
    yaxis:{gridcolor:'#edf1f7',zerolinecolor:'#d5deeb',automargin:true},...extra};
}

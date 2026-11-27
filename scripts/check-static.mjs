// Exercise the actual browser static adapter with file-backed fetch, without Python APIs.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
globalThis.document={documentElement:{dataset:{mode:'static'}}};
globalThis.fetch=async input=>{try{return new Response(await readFile(fileURLToPath(input instanceof URL?input:new URL(input))),{status:200});}catch{return new Response('Missing',{status:404});}};
const {staticApi}=await import('../dist/web/charts/static-api.js');
const fixture=JSON.parse(await readFile(new URL('../dist/data/precomputed/validation.json',import.meta.url),'utf8'));
const near=(a,b)=>a===b||(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)));
for(const entry of fixture.peers){
  const actual=await staticApi('chart4',entry.params),layout=actual.figure.layout;
  assert.deepEqual(actual.figure.data.map(t=>t.customdata.map(r=>r[0])),entry.groups);
  assert.deepEqual(layout.annotations.map(a=>a.text),entry.labels);
  layout.annotations.forEach((a,i)=>{assert(near(a.ax,entry.labelCoordinates[i][0]));assert(near(a.ay,entry.labelCoordinates[i][1]));});
  [layout.xaxis.range,layout.yaxis.range].forEach((range,i)=>range.forEach((v,j)=>assert(near(v,entry.ranges[i][j]))));
  assert.equal(actual.status,entry.status);
}
console.log('PASS static Chart 4 memberships, nearest peers, label packing and ranges match Python');
for(const entry of fixture.forecasts){
  const actual=await staticApi('forecasts',entry.params);assert.equal(actual.rows.length,entry.rows);
  actual.metrics.forEach((metric,i)=>{for(const key of ['count','mae','rmse','r2'])assert(near(metric[key],entry.metrics[i][key]),`${JSON.stringify(entry.params)} ${key}`);});
}
console.log('PASS static Chart 6 stock / pooled metrics, date filtering, missing stock and empty year match Python');
for(const window of ['90','180','year']){
  const [network,returns]=await Promise.all([staticApi('network',{year:2026,window}),staticApi('returns',{year:2026,window})]);
  assert(returns.dates.every(d=>d>=network.startDate&&d<=network.endDate));
  const valid=returns.dates.flatMap((d,i)=>Number.isFinite(returns.returns.NVDA[i])&&Number.isFinite(returns.returns.AMD[i])?[[returns.returns.NVDA[i],returns.returns.AMD[i]]]:[]);
  const a=valid.reduce((s,p)=>s+p[0],0)/valid.length,b=valid.reduce((s,p)=>s+p[1],0)/valid.length;
  let xy=0,xx=0,yy=0;for(const [x,y] of valid){xy+=(x-a)*(y-b);xx+=(x-a)**2;yy+=(y-b)**2;}
  const link=network.links.find(l=>(l.source==='NVDA'&&l.target==='AMD')||(l.source==='AMD'&&l.target==='NVDA'));
  assert(near(xy/Math.sqrt(xx*yy),link.correlation));
}
console.log('PASS static Chart 5 scatter windows / Pearson correlations match network');

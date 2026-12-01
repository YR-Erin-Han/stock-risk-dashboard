import {isStatic,asset} from '../runtime.js';
const cache = new Map();
export function api(route, params={}) {
  const key=route+'?'+new URLSearchParams(params);
  const url=asset('api/'+key);
  if(isStatic){if(!cache.has(key))cache.set(key,import('./static-api.js').then(m=>m.staticApi(route,params)).catch(e=>{cache.delete(key);throw e;}));return cache.get(key);}
  if (!cache.has(url)) cache.set(url,fetch(url).then(async r=>{
    const data=await r.json();if(!r.ok)throw new Error(data.error||r.statusText);return data;
  }).catch(e=>{cache.delete(url);throw e;}));
  return cache.get(url);
}
export function plotFigure(node, figure, layout, config) {
  const original=figure.layout;
  return Plotly.react(node,figure.data,{...original,...layout,
    title:undefined,height:undefined,width:undefined,autosize:true,
    xaxis:{...original.xaxis,...layout.xaxis},yaxis:{...original.yaxis,...layout.yaxis},
    margin:{l:65,r:22,t:65,b:90},legend:{orientation:'h',y:1.18,x:0,font:{size:11}},
    annotations:original.annotations},config);
}

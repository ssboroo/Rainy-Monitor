import {regions,weatherLabel} from './regions.js';
export function applyWeatherFallback(snapshot,baseline){
 if(snapshot?.mode!=='live'||snapshot.weather?.length)return snapshot;
 const rows=baseline?.weather,date=baseline?.capturedAt;
 if(!Number.isFinite(Date.parse(date))||!Array.isArray(rows)||rows.length!==regions.length||!regions.every((r,i)=>rows[i]?.id===r.id&&Number.isFinite(rows[i].temperature)))return snapshot;
 const sources=(snapshot.sources??[]).filter(r=>r.key!=='weather');
 sources.unshift({key:'weather',name:'Open-Meteo / Цаг агаар',url:'https://open-meteo.com/en/docs',status:'stale',fetchedAt:date});
 const coldest=[...rows].sort((a,b)=>a.temperature-b.temperature)[0],warmest=[...rows].sort((a,b)=>b.temperature-a.temperature)[0],windy=[...rows].filter(r=>Number.isFinite(r.wind)).sort((a,b)=>b.wind-a.wind)[0];
 return {...snapshot,weather:rows,sources,summary:{...snapshot.summary,coldest:{id:coldest.id,temperature:coldest.temperature,condition:weatherLabel(coldest.code)},warmest:{id:warmest.id,temperature:warmest.temperature},windy:windy?{id:windy.id,wind:windy.wind}:null}};
}

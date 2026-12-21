import { regions, weatherLabel } from '../public/regions.js';

const weatherBase='https://api.open-meteo.com/v1/forecast';
const airBase='https://air-quality-api.open-meteo.com/v1/air-quality';
const quakeBase='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson';
const fxBase='https://www.mongolbank.mn/mn/currency-rates/data';
const providerTimeout=Number(process.env.PROVIDER_TIMEOUT_MS)||12000;

export const sourceDefinitions={
  weather:{ name:'Open-Meteo / Цаг агаар', url:'https://open-meteo.com/en/docs', ttl:600_000 },
  air:{ name:'Open-Meteo / CAMS', url:'https://open-meteo.com/en/docs/air-quality-api', ttl:900_000 },
  earthquakes:{ name:'USGS / Газар хөдлөлт', url:'https://earthquake.usgs.gov/earthquakes/feed/', ttl:600_000 },
  fx:{ name:'Монголбанк / Валютын ханш', url:'https://www.mongolbank.mn/mn/currency-rates', ttl:3600_000 },
};
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const time=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)?v.endsWith('Z')?v:v+'Z':null;
export function safeUrl(value) {
  try { const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null; } catch {return null;}
}
export async function fetchLimited(url,{maxBytes=5_000_000,fetcher=fetch, method='GET',body,extraHeaders={}}={}) {
  const res=await fetcher(url,{method,body,signal:AbortSignal.timeout(providerTimeout), headers:{'User-Agent':'MongoliaMonitor/1.0 (public-data dashboard)','Accept':'application/json, */*',...extraHeaders},redirect:'follow'});
  if (!res.ok) {const error=new Error('HTTP '+res.status);error.status=res.status;throw error;}
  if(Number(res.headers.get('content-length'))>maxBytes) {await res.body?.cancel();throw new Error('Response too large');}
  if(!res.body) throw new Error('Empty response');
  const reader=res.body.getReader(), decoder=new TextDecoder();
  let size=0, text='';
  try { for (;;) { const {done,value}=await reader.read(); if(done)break; size+=value.byteLength; if(size>maxBytes)throw new Error('Response too large');text+=decoder.decode(value,{stream:true}); } return text+decoder.decode();}
  finally { await reader.cancel().catch(()=>{});reader.releaseLock(); }
}
const json=async url=>JSON.parse(await fetchLimited(url));
export function parseWeather(value) {
  const rows=Array.isArray(value)?value:[value];
  if(rows.length!==regions.length || !rows.every((x,i)=>x?.current && Math.abs(x.latitude-regions[i].lat)<1&&Math.abs(x.longitude-regions[i].lon)<1))throw new Error('Unexpected weather response');
  return rows.map((v,i)=>{
    const c=v.current,d=v.daily??{},region=regions[i];
    return { id:region.id, temperature:finite(c.temperature_2m), feelsLike:finite(c.apparent_temperature),
      humidity:finite(c.relative_humidity_2m), wind:finite(c.wind_speed_10m), gust:finite(c.wind_gusts_10m),
      code:finite(c.weather_code), time:time(c.time), forecast:(d.time??[]).slice(0,5).map((date,j)=>({date,high:finite(d.temperature_2m_max?.[j]),low:finite(d.temperature_2m_min?.[j]),code:finite(d.weather_code?.[j])})) };
  });
}
export function parseAir(v) {
  if(!v?.current || !Number.isFinite(v.current.us_aqi))throw new Error('Unexpected air quality response');
  return { aqi:finite(v.current.us_aqi), pm25:finite(v.current.pm2_5), pm10:finite(v.current.pm10),time:time(v.current.time),model:'CAMS global' };
}
export function parseQuakes(v,now=Date.now()) {
  if(!Array.isArray(v?.features))throw new Error('Unexpected earthquake response');
  return v.features.flatMap(f=>{
    const [lon,lat,depth]=f.geometry?.coordinates??[],p=f.properties??{};
    if(![lon,lat,p.mag,p.time].every(Number.isFinite)||lat<40||lat>54||lon<86||lon>121||p.mag<2.5||p.time<now-30*86400000||p.time>now+3600000)return [];
    return [{id:String(f.id??p.code??p.time),lon,lat,depth:finite(depth),magnitude:p.mag,place:String(p.place??'Тодорхойгүй').slice(0,200),time:new Date(p.time).toISOString(),url:safeUrl(p.url)}];
  }).sort((a,b)=>b.time.localeCompare(a.time)).slice(0,120);
}
async function loadWeather(){
  const p=new URLSearchParams({latitude:regions.map(r=>r.lat).join(','),longitude:regions.map(r=>r.lon).join(','),current:'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,weather_code',daily:'temperature_2m_max,temperature_2m_min,weather_code',timezone:'GMT',forecast_days:'5'});
  return parseWeather(await json(weatherBase+'?'+p));
}
async function loadAir(){return parseAir(await json(airBase+'?latitude=47.9185&longitude=106.917&current=pm2_5,pm10,us_aqi&timezone=GMT&domains=cams_global'));}
async function loadQuakes(){return parseQuakes(await json(quakeBase));}
export function parseFX(v){
  if(!v?.success||!Array.isArray(v.data))throw new Error('Unexpected currency response');
  const ordered=v.data.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.RATE_DATE??'')).sort((a,b)=>b.RATE_DATE.localeCompare(a.RATE_DATE));
  const current=ordered[0];if(!current)throw new Error('No currency rates returned');
  const rates=['USD','EUR','CNY','RUB','JPY','KRW','GBP','CHF','KZT'].flatMap(code=>{
    const value=Number(String(current[code]??'').replaceAll(',',''));
    return Number.isFinite(value)&&value>0?[{code,value,name:String(v.langData?.currencyNames?.[code]?.name??code)}]:[];
  });
  if(!rates.length)throw new Error('Invalid currency rates');
  return {date:current.RATE_DATE,rates};
}
async function loadFX(){
  const end=new Date(),start=new Date(end.getTime()-14*86400000);
  const format=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  const result=await fetchLimited(fxBase,{method:'POST',body:JSON.stringify({startDate:format(start),endDate:format(end)}),extraHeaders:{'Content-Type':'application/json','X-Requested-With':'XMLHttpRequest','Referer':'https://www.mongolbank.mn/mn/currency-rates'}});
  return parseFX(JSON.parse(result));
}
export const loaders={weather:loadWeather,air:loadAir,earthquakes:loadQuakes,fx:loadFX};
export function createSourceCache(definitions=sourceDefinitions,load=loaders,clock=Date.now,seed={}){
  const cache=new Map();
  for(const [key,record] of Object.entries(seed)){
    const def=definitions[key];
    if(!def||!record?.value||!Number.isFinite(Date.parse(record.fetchedAt))||Date.parse(record.fetchedAt)>clock()+60000)continue;
    cache.set(key,{result:{key,name:def.name,url:def.url,status:'stale',fetchedAt:record.fetchedAt,value:record.value}});
  }
  async function get(key){
    const def=definitions[key];if(!def)throw new Error('Unknown source');
    const entry=cache.get(key)??{};cache.set(key,entry);
    const now=clock();if(entry.pending)return entry.pending;
    if(entry.nextCheck>now)return entry.result;
    entry.pending=(async()=>{
      try {
        const value=await load[key]();
        entry.result={key,name:def.name,url:def.url,status:'live',fetchedAt:new Date(clock()).toISOString(),value};
        entry.nextCheck=clock()+def.ttl;
      } catch(error){
        console.warn('[source]',key,error.message);
        entry.result={key,name:def.name,url:def.url,status:entry.result?.fetchedAt?'stale':'unavailable',fetchedAt:entry.result?.fetchedAt??null,value:entry.result?.value??null};
        entry.nextCheck=clock()+(error.status===429?900_000:60_000);
      }
      finally{entry.pending=null;}
      return entry.result;
    })();
    return entry.pending;
  }
  return {get,async snapshot(){return Promise.all(Object.keys(definitions).map(get));}};
}
export function summarize(weather,air,quakes){
  const valid=weather.filter(w=>Number.isFinite(w.temperature)),coldest=[...valid].sort((a,b)=>a.temperature-b.temperature)[0];
  const windy=[...weather].filter(w=>Number.isFinite(w.wind)).sort((a,b)=>b.wind-a.wind)[0];
  return { coldest:coldest?{id:coldest.id,temperature:coldest.temperature,condition:weatherLabel(coldest.code)}:null,
    warmest:valid.length?{id:valid.reduce((a,b)=>a.temperature>b.temperature?a:b).id,temperature:Math.max(...valid.map(w=>w.temperature))}:null,
    windy:windy?{id:windy.id,wind:windy.wind}:null, airAqi:air?.aqi??null, latestQuake:quakes[0]??null };
}
// Bootstrap from a previously verified weather model response; never label it live.
export function weatherSeed(baseline){
 const rows=baseline?.weather;
 if(!Array.isArray(rows)||rows.length!==regions.length||!regions.every((r,i)=>rows[i]?.id===r.id&&Number.isFinite(rows[i].temperature)))return {};
 return {weather:{fetchedAt:baseline.capturedAt,value:rows}};
}
export const sourceCache=createSourceCache();
export async function getSnapshot(cache=sourceCache){
  const results=await cache.snapshot(),byKey=Object.fromEntries(results.map(r=>[r.key,r.value]));
  const weather=byKey.weather??[],air=byKey.air??null,earthquakes=byKey.earthquakes??[];
  return {mode:'live',generatedAt:new Date().toISOString(),sources:results.map(({value,...s})=>s),weather,air,earthquakes,fx:byKey.fx??null,summary:summarize(weather,air,earthquakes)};
}

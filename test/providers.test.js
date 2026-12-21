import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseWeather,parseAir,parseQuakes,parseFX,createSourceCache,safeUrl,summarize,getSnapshot} from '../src/providers.js';
import {demoSnapshot} from '../src/demo.js';
import {regions} from '../public/regions.js';
import {findRegionAt} from '../public/map.js';
import {readFile} from 'node:fs/promises';
const stamp='2026-12-21T12:00:00Z';
test('all 22 province centres map to unique administrative ids',async()=>{
  const feature=JSON.parse(await readFile(new URL('../public/data/mng-adm1.geojson',import.meta.url),'utf8')).features;
  assert.equal(regions.length,22);assert.equal(new Set(regions.map(r=>r.id)).size,22);
  assert.deepEqual(new Set(feature.map(f=>f.properties.shapeISO)),new Set(regions.map(r=>r.id)));
  assert.equal(findRegionAt(feature,106.917,47.9185),'MN-1');assert.equal(findRegionAt(feature,0,0),undefined);
});
test('weather parser preserves valid zero and attaches region identifiers',()=>{
  const fixture=regions.map(r=>({latitude:r.lat,longitude:r.lon,current:{temperature_2m:0,apparent_temperature:-2,weather_code:0,wind_speed_10m:5,time:'2026-12-21T12:00'},daily:{time:['2026-12-21'],temperature_2m_max:[1],temperature_2m_min:[-4],weather_code:[0]}}));
  const result=parseWeather(fixture);assert.equal(result.length,22);assert.equal(result[0].temperature,0);assert.equal(result[0].time,'2026-12-21T12:00Z');assert.equal(result[0].forecast[0].low,-4);
  assert.throws(()=>parseWeather(fixture.slice(1)),/Unexpected/);
});
test('air quality rejects malformed responses',()=>{
  assert.deepEqual(parseAir({current:{us_aqi:0,pm2_5:0,pm10:0,time:'2026-12-21T12:00'}}),{aqi:0,pm25:0,pm10:0,time:'2026-12-21T12:00Z',model:'CAMS global'});
  assert.throws(()=>parseAir({current:{us_aqi:'189'}}));
});
test('earthquake parser filters outside study rectangle, old and undersized events',()=>{
  const now=Date.parse(stamp),feature=(lon,lat,magnitude,ts,id)=>({id,geometry:{coordinates:[lon,lat,10]},properties:{mag:magnitude,time:ts,place:'test',url:'https://earthquake.usgs.gov/eventpage/test'}});
  const rows=parseQuakes({features:[feature(106,47,3,now,'yes'),feature(-100,47,4,now,'outside'),feature(106,47,1,now,'small'),feature(106,47,4,now-31*86400000,'old')]},now);
  assert.equal(rows.length,1);assert.equal(rows[0].id,'yes');
});
test('URL parser rejects dangerous scheme and credentials',()=>{
  assert.equal(safeUrl('data:text/html,bad'),null);
  assert.equal(safeUrl('https://user:pass@example.com'),null);
  assert.equal(safeUrl('https://example.com/a'),'https://example.com/a');
});
test('FX parser picks latest date and normalizes comma-separated rates',()=>{
  assert.deepEqual(parseFX({success:true,data:[{RATE_DATE:'2026-12-19',USD:'3,000'},{RATE_DATE:'2026-12-21',USD:'3,624.02',EUR:'0'}]}),{date:'2026-12-21',rates:[{code:'USD',value:3624.02,name:'USD'}]});
  assert.throws(()=>parseFX({success:false}));
});
test('source cache deduplicates concurrent calls and keeps stale values on outage',async()=>{
  let clock=0,calls=0,fail=false;
  const cache=createSourceCache({one:{name:'one',url:'https://example.com',ttl:100}},{one:async()=>{calls++;if(fail)throw Error('down');return [1];}},()=>clock);
  const [a,b]=await Promise.all([cache.get('one'),cache.get('one')]);assert.equal(a,b);assert.equal(calls,1);assert.equal(a.status,'live');
  clock=99;await cache.get('one');assert.equal(calls,1);
  clock=101;fail=true;const stale=await cache.get('one');assert.equal(stale.status,'stale');assert.deepEqual(stale.value,[1]);assert.equal(stale.fetchedAt,a.fetchedAt);
  await cache.get('one');assert.equal(calls,2);
});
test('first source failure is explicit and never invents data',async()=>{
  const cache=createSourceCache({one:{name:'one',url:'https://example.com',ttl:100}},{one:async()=>{throw Error('down');}});
  const o=await cache.get('one');assert.equal(o.status,'unavailable');assert.equal(o.value,null);assert.equal(o.fetchedAt,null);
});
test('missing values stay missing and demo is labeled',async()=>{
  const snapshot=await getSnapshot({snapshot:async()=>[]});assert.equal(snapshot.mode,'live');assert.equal(snapshot.air,null);assert.equal(snapshot.fx,null);assert.deepEqual(snapshot.weather,[]);
  const d=demoSnapshot();assert.equal(d.mode,'demo');assert.equal(d.weather.length,22);assert.ok(d.sources.every(s=>s.status==='demo'));assert.equal(summarize([],null,[]).coldest,null);
});

test('rate limited weather retains verified bootstrap and waits before retrying',async()=>{
 const {createSourceCache,weatherSeed}=await import('../src/providers.js');
 const {readFileSync}=await import('node:fs');
 const baseline=JSON.parse(readFileSync(new URL('../public/data/weather-baseline.json',import.meta.url),'utf8'));
 let now=Date.parse(baseline.capturedAt),attempts=0;
 const cache=createSourceCache({weather:{name:'weather',url:'https://open-meteo.com',ttl:600000}},{weather:async()=>{attempts++;const error=Error('rate limited');error.status=429;throw error;}},()=>now,weatherSeed(baseline));
 const result=await cache.get('weather');assert.equal(result.status,'stale');assert.equal(result.value.length,22);assert.equal(result.fetchedAt,baseline.capturedAt);
 now+=60000;await cache.get('weather');assert.equal(attempts,1);
});

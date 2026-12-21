import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {applyWeatherFallback} from '../public/weather-fallback.js';
const baseline=JSON.parse(readFileSync(new URL('../public/data/weather-baseline.json',import.meta.url),'utf8'));
test('client weather fallback gives 22 real regions labeled stale only when live source is empty',()=>{
 const snapshot={mode:'live',weather:[],sources:[{key:'weather',status:'unavailable'},{key:'air',status:'live'}],summary:{}};
 const result=applyWeatherFallback(snapshot,baseline);assert.equal(result.weather.length,22);assert.equal(result.sources[0].status,'stale');assert.equal(result.sources[0].fetchedAt,baseline.capturedAt);assert.equal(result.sources[1].status,'live');assert.ok(result.summary.coldest);
 const demo={...snapshot,mode:'demo'};assert.equal(applyWeatherFallback(demo,baseline),demo);
 const live={...snapshot,weather:baseline.weather};assert.equal(applyWeatherFallback(live,baseline),live);
});

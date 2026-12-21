import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCongestion,createCongestion} from '../src/congestion.js';
const now=Date.parse('2026-12-21T13:00:00Z');
const feature=(properties,coords=[[106.9,47.9],[106.91,47.91]])=>({type:'Feature',geometry:{type:'LineString',coordinates:coords},properties});
test('road speeds preserve live, typical and stale categories and no invented roads',()=>{
 const data=parseCongestion({type:'FeatureCollection',features:[
  feature({state:'live',km_h:10,age_s:60,name_mn:'Зам'}),
  feature({state:'usual',km_h:40}),
  feature({state:'live',km_h:25,age_s:400}),
  feature({state:'unknown',km_h:50}),
  feature({state:'live',km_h:40,age_s:0},[[200,47.9],[106.91,47.91]])
 ]},now);
 assert.equal(data.features.length,3);assert.equal(data.liveCount,1);assert.equal(data.usualCount,1);assert.equal(data.staleCount,1);
 assert.equal(data.features[0].properties.km_h,10);
 assert.equal(parseCongestion({type:'FeatureCollection',features:[]},now).features.length,0);
});
test('Dock service caches aggregate measurements and explicitly signals no coverage or missing key',async()=>{
 let count=0,clock=now;
 const router=createCongestion({clock:()=>clock,fetchMap:async()=>{count++;return {type:'FeatureCollection',features:[]};}});
 assert.equal((await router(null)).data.state,'not_configured');
 assert.equal((await router('test')).data.state,'no_coverage');
 assert.equal((await router('test')).status,200);assert.equal(count,1);
 clock+=180000;await router('test');assert.equal(count,2);
});
test('source failure is explicit and never returns invented live data',async()=>{
 const router=createCongestion({fetchMap:async()=>{throw Error('network');}});
 const r=await router('test');assert.equal(r.status,503);assert.equal(r.data.state,'unavailable');
});

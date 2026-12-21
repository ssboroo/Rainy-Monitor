import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRouter,parseRoute} from '../src/traffic.js';
import {approvedCameras,publicHttps} from '../public/camera-config.js';
import {getSnapshot,sourceDefinitions} from '../src/providers.js';
import {demoSnapshot} from '../src/demo.js';
const example={code:'Ok',routes:[{distance:2000,duration:300,geometry:{type:'LineString',coordinates:[[106.9,47.9],[106.88,47.91]]}}]};
test('OSRM result is explicitly non-traffic-aware',()=>{
 const result=parseRoute(example,'central','west');assert.equal(result.distance,2000);assert.equal(result.trafficAware,false);assert.equal(result.duration,300);
 assert.throws(()=>parseRoute({code:'NoRoute'},'central','west'));
});
test('routing accepts only known distinct public points and enforces request limit and cache',async()=>{
 let now=0,calls=0;
 const router=createRouter({clock:()=>now,fetchRoute:async url=>{calls++;assert.match(url,/route\/v1\/driving\/106\.9176,47\.9188/);return example;}});
 assert.equal((await router('unknown','west')).status,400);
 assert.equal((await router('central','central')).status,400);
 assert.equal((await router('central','west')).status,200);
 assert.equal((await router('central','east')).status,429);
 assert.equal((await router('central','west')).route.cache,true);assert.equal(calls,1);
 now=1201;assert.equal((await router('central','east')).status,200);assert.equal(calls,2);
});
test('camera catalogue only accepts opted-in public HTTPS HLS with no credentials or tokens',()=>{
 const allowed={name:'Authorized demo',area:'Road',approved:true,url:'https://public-cam.example.com/live/index.m3u8'};
 assert.equal(approvedCameras({streams:[allowed]}).length,1);
 assert.deepEqual(approvedCameras({streams:[{...allowed,approved:false},{...allowed,url:'http://example.com/live.m3u8'},{...allowed,url:'https://user:pw@example.com/live.m3u8'},{...allowed,url:'https://example.com/live.m3u8?token=secret'},{...allowed,url:'https://127.0.0.1/live.m3u8'}]}),[]);
 assert.equal(publicHttps('https://cam.local/index.m3u8'),null);
});
test('snapshot no longer has headline aggregation or former source records',async()=>{
 const live=await getSnapshot({snapshot:async()=>[]}),demo=demoSnapshot();
 assert.ok(!Object.hasOwn(live,'news')&&!Object.hasOwn(demo,'news'));
 assert.deepEqual(Object.keys(sourceDefinitions).sort(),['air','earthquakes','fx','weather']);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAppServer} from '../src/server.js';
test('HTTP API serves dashboard, explicit demo, security headers and rejects unsupported requests',async t=>{
  const server=createAppServer({snapshot:async()=>({mode:'live',weather:[],sources:[],news:[],earthquakes:[]})});
  await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
  t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+server.address().port;
  const home=await fetch(base);assert.equal(home.status,200);assert.match(await home.text(),/Mongolia Monitor/);assert.match(home.headers.get('content-security-policy'),/default-src 'self'/);
  const health=await fetch(base+'/api/health');assert.equal((await health.json()).status,'ok');
  const demo=await fetch(base+'/api/snapshot?mode=demo');assert.equal((await demo.json()).mode,'demo');assert.equal(demo.headers.get('cache-control'),'no-store');
  assert.equal((await fetch(base+'/api/snapshot')).status,200);
  assert.equal((await fetch(base+'/api/snapshot?mode=fake')).status,400);
  assert.equal((await fetch(base+'/api/health',{method:'POST'})).status,405);
  assert.equal((await fetch(base+'/no-file')).status,404);
  assert.notEqual((await fetch(base+'/%2e%2e%2fsrc/server.js')).status,200);
});

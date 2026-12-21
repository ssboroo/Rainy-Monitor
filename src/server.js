import { createServer } from 'node:http';
import { createReadStream,readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSnapshot,createSourceCache,weatherSeed } from './providers.js';
import { demoSnapshot } from './demo.js';
import { routeRequest } from './traffic.js';
import { congestionRequest } from './congestion.js';
import { approvedCameras } from '../public/camera-config.js';
const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.geojson':'application/geo+json; charset=utf-8','.png':'image/png','.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t','.txt':'text/plain; charset=utf-8','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const seededCache=createSourceCache(undefined,undefined,Date.now,weatherSeed(JSON.parse(readFileSync(resolve(publicDir,'data/weather-baseline.json'),'utf8'))));
const seededSnapshot=()=>getSnapshot(seededCache);
const cameraOrigins=approvedCameras(JSON.parse(readFileSync(resolve(publicDir,'data/cameras.json'),'utf8'))).flatMap(c=>c.origins);
const allowedMedia=[...new Set(cameraOrigins)].join(' ');
const securityHeaders={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'geolocation=(), camera=(), microphone=()','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self' "+allowedMedia+"; media-src 'self' blob: "+allowedMedia+"; worker-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"};
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...securityHeaders});res.end(JSON.stringify(value));}
export function createAppServer({snapshot=seededSnapshot,router=routeRequest,congestion=congestionRequest,dockKey=process.env.DOCK_API_KEY}={}){
  return createServer(async(req,res)=>{
    try{
      if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
      const url=new URL(req.url,'http://localhost');
      if(url.pathname==='/api/health')return json(res,200,{status:'ok',service:'Mongolia Monitor',version:'1.2.1'});
      if(url.pathname==='/api/snapshot'){
        if(req.method==='HEAD'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8',...securityHeaders});return res.end();}
        const mode=url.searchParams.get('mode');
        if(mode&&mode!=='live'&&mode!=='demo')return json(res,400,{error:'Unknown mode'});
        return json(res,200,mode==='demo'?demoSnapshot():await snapshot());
      }
      if(url.pathname==='/api/congestion'){
        if(req.method==='HEAD'){res.writeHead(200,securityHeaders);return res.end();}
        const result=await congestion(dockKey);return json(res,result.status,result.data);
      }
      if(url.pathname==='/api/route'){
        if(req.method==='HEAD'){res.writeHead(200,securityHeaders);return res.end();}
        const result=await router(url.searchParams.get('from'),url.searchParams.get('to'));
        return json(res,result.status,result.route??{error:result.error});
      }
      if(url.pathname.startsWith('/api/'))return json(res,404,{error:'Not found'});
      const path=resolve(publicDir,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
      if(!path.startsWith(publicDir.endsWith(sep)?publicDir:publicDir+sep))return json(res,403,{error:'Forbidden'});
      const info=await stat(path).catch(()=>null);
      if(!info?.isFile())return json(res,404,{error:'Not found'});
      res.writeHead(200,{'Content-Type':MIME[extname(path)]??'application/octet-stream','Content-Length':info.size,'Cache-Control':path.endsWith('.html')?'no-cache':'public, max-age=3600',...securityHeaders});
      if(req.method==='HEAD')return res.end();
      createReadStream(path).on('error',()=>res.destroy()).pipe(res);
    }catch(error){console.error(error.message);if(!res.headersSent)json(res,error instanceof URIError?400:500,{error:'Request failed'});else res.end();}
  });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT)||3000,host=process.env.HOST||'0.0.0.0';
  createAppServer().listen(port,host,()=>console.log('Mongolia Monitor: http://localhost:'+port));
}

import { fetchLimited } from './providers.js';
const dockURL='https://geo.dock.mn/v1/traffic/map?bbox=106.7%2C47.8%2C107.2%2C48.0';
const maxAge=5*60_000;
const lineOK=line=>Array.isArray(line)&&line.length>=2&&line.length<=2000&&line.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>=106.4&&p[0]<=107.5&&p[1]>=47.5&&p[1]<=48.3);
function lineGeometry(g){
 if(g?.type==='LineString'&&lineOK(g.coordinates))return {type:g.type,coordinates:g.coordinates.map(p=>p.slice(0,2))};
 if(g?.type==='MultiLineString'&&Array.isArray(g.coordinates)&&g.coordinates.length<=30&&g.coordinates.every(lineOK))return {type:g.type,coordinates:g.coordinates.map(l=>l.map(p=>p.slice(0,2)))};
 return null;
}
export function parseCongestion(data,now=Date.now()){
 if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Invalid Dock response');
 const features=data.features.slice(0,3500).flatMap(f=>{
  const p=f?.properties??{},g=lineGeometry(f?.geometry);
  // Never infer a road's traffic state from absence or infer a level from speed.
  const kind=p.kind??p.state??p.status??p.basis;
  const isLive=kind==='live'||p.live===true;
  const isUsual=kind==='usual'||kind==='typical'||p.live===false;
  if(!g||!Number.isFinite(p.km_h)||p.km_h<0||p.km_h>160||(!isLive&&!isUsual))return [];
  const stamp=typeof p.to==='string'?Date.parse(p.to):NaN;
  const age=Number.isFinite(p.age_s)?p.age_s*1000:now-stamp;
  // Only recent observations qualify as live. Older measured data remains separate.
  const status=isLive?(Number.isFinite(age)&&age>=0&&age<=maxAge?'live':'stale'):'usual';
  return [{type:'Feature',geometry:g,properties:{status,km_h:p.km_h,name:String(p.name_mn??p.name_en??'Зам').slice(0,120),level:typeof p.level==='string'?p.level.slice(0,30):null,ageSeconds:Number.isFinite(age)?Math.round(age/1000):null}}];
 });
 return {type:'FeatureCollection',features,source:'Dock · aggregate road speeds',fetchedAt:new Date(now).toISOString(),liveCount:features.filter(f=>f.properties.status==='live').length,usualCount:features.filter(f=>f.properties.status==='usual').length,staleCount:features.filter(f=>f.properties.status==='stale').length};
}
export function createCongestion({fetchMap=async key=>JSON.parse(await fetchLimited(dockURL,{maxBytes:2_000_000,extraHeaders:{Authorization:'Bearer '+key}})),clock=Date.now}={}){
 let value=null,pending=null,next=0;
 return async key=>{
  if(!key)return {status:503,data:{error:'Dock API түлхүүр тохируулаагүй.',state:'not_configured'}};
  if(pending)return pending;
  if(value&&clock()<next)return value;
  pending=(async()=>{
   try{
    const data=parseCongestion(await fetchMap(key),clock());
    value={status:200,data:{...data,state:data.features.length?'available':'no_coverage'}};
    next=clock()+120000;
   }catch(e){
    console.warn('[congestion]',e.message);next=clock()+60000;
    // Never serve old live segments as current when the source fails.
    value={status:503,data:{error:'Dock хөдөлгөөний өгөгдөл түр боломжгүй.',state:'unavailable'}};
   }finally{pending=null;}
   return value;
  })();
  return pending;
 };
}
export const congestionRequest=createCongestion();

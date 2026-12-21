import { getTrafficPoint } from '../public/traffic-points.js';
import { fetchLimited } from './providers.js';
const publicOSRM='https://routing.openstreetmap.de/routed-car';
const routeCache=new Map();
export function parseRoute(data,from,to,now=Date.now()){
  const r=data?.routes?.[0],coords=r?.geometry?.coordinates;
  if(data?.code!=='Ok'||!Number.isFinite(r?.distance)||r.distance<=0||!Number.isFinite(r.duration)||r.duration<=0||
    r.geometry?.type!=='LineString'||!Array.isArray(coords)||coords.length<2||coords.length>30000||
    !coords.every(c=>Array.isArray(c)&&c.length>=2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&c[0]>=106.4&&c[0]<=107.5&&c[1]>=47.5&&c[1]<=48.3)){
    throw new Error('Invalid or unavailable OSRM route');
  }
  return {from,to,distance:r.distance,duration:r.duration,geometry:{type:'LineString',coordinates:coords.map(c=>[c[0],c[1]])},source:'OSRM / OpenStreetMap',generatedAt:new Date(now).toISOString(),trafficAware:false};
}
export function createRouter({base=publicOSRM,fetchRoute=async url=>JSON.parse(await fetchLimited(url,{maxBytes:1_000_000})),clock=Date.now,cache=new Map(),minInterval=1200}={}){
  let busy=false,last=-Infinity;
  return async (from,to)=>{
    const a=getTrafficPoint(from),b=getTrafficPoint(to);
    if(!a||!b||from===to)return {status:400,error:'Өөр хоёр байршил сонгоно уу.'};
    const key=from+'>'+to,previous=cache.get(key),now=clock();
    if(previous&&now-previous.at<86400000)return {status:200,route:{...previous.route,cache:true}};
    // Strictly bounded workload on a shared non-commercial demo service.
    if(busy||now-last<minInterval)return previous?{status:200,route:{...previous.route,cache:true,stale:true}}:{status:429,error:'Түр хүлээгээд дахин тооцоолно уу.'};
    busy=true;last=now;
    try{
      const url=base.replace(/\/$/,'')+'/route/v1/driving/'+[a,b].map(p=>p.lon+','+p.lat).join(';')+'?overview=full&geometries=geojson&steps=false';
      const result=parseRoute(await fetchRoute(url),from,to,clock());cache.set(key,{at:clock(),route:result});return {status:200,route:result};
    }catch(error){console.warn('[route]',error.message);return previous?{status:200,route:{...previous.route,cache:true,stale:true}}:{status:503,error:'OSRM маршрутын өгөгдөл түр боломжгүй. Дараа дахин оролдоно уу.'};}
    finally{busy=false;}
  };
}
export const routeRequest=createRouter({cache:routeCache});

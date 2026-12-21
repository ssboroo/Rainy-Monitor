import {trafficPoints,getTrafficPoint} from './traffic-points.js';
import {approvedCameras} from './camera-config.js';
const byId=id=>document.getElementById(id);
const fmt=(n,digits=1)=>Number.isFinite(n)?n.toLocaleString('mn-MN',{maximumFractionDigits:digits}):'—';
let streetMap,line,pointLayer,started=false,cameraList=null,player=null,playing=false;
let routeSeq=0;
function routeStatus(s){byId('route-status').textContent=s;}
function renderRoute(data){
 const f=getTrafficPoint(data?.from),t=getTrafficPoint(data?.to);
 if(!f||!t||!Array.isArray(data?.geometry?.coordinates))return;
 const coords=data.geometry.coordinates.map(c=>[c[1],c[0]]);
 line?.remove();line=L.polyline(coords,{color:'#0d9488',weight:6,opacity:.95,interactive:false}).addTo(streetMap);
 streetMap.fitBounds(line.getBounds(),{padding:[38,38],maxZoom:15});
 byId('route-distance').textContent=fmt(data.distance/1000)+' км';
 byId('route-duration').textContent=fmt(data.duration/60,0)+' мин';
 byId('route-summary').textContent=f.name+' → '+t.name;
 const time=new Date(data.generatedAt);routeStatus((data.stale?'Хуучирсан · ':data.cache?'Хадгалсан · ':'Тооцоолсон · ')+'OSRM · '+(Number.isFinite(time.getTime())?time.toLocaleString('mn-MN',{timeZone:'Asia/Ulaanbaatar'}):'')+' · Бодит түгжрэл тооцоогүй');
}
async function calculate(){
 const from=byId('route-from').value,to=byId('route-to').value;
 if(from===to){routeStatus('Өөр хоёр байршил сонгоно уу.');return;}
 const seq=++routeSeq;byId('route-calculate').disabled=true;routeStatus('Маршрут тооцоолж байна...');
 try{
  const p=new URLSearchParams({from,to});
  const r=await fetch('/api/route?'+p,{signal:AbortSignal.timeout(16000),cache:'no-store'});
  const data=await r.json();
  if(seq!==routeSeq)return;
  if(!r.ok)throw Error(data.error||'Маршрут олдсонгүй.');
  renderRoute(data);
 }catch(e){if(seq===routeSeq)routeStatus(e.name==='TimeoutError'?'Холболтын хугацаа дууслаа.':e.message+' Өмнөх маршрут хэвээр байна.');}
 finally{if(seq===routeSeq)byId('route-calculate').disabled=false;}
}
export function showTraffic(){
 if(started){requestAnimationFrame(()=>streetMap?.invalidateSize());return;}
 started=true;
 byId('route-from').replaceChildren(...trafficPoints.map(p=>new Option(p.name,p.id)));
 byId('route-to').replaceChildren(...trafficPoints.map(p=>new Option(p.name,p.id)));
 byId('route-to').value='west';
 if(!window.L){routeStatus('Газрын зураг ачаалагдсангүй.');return;}
 streetMap=L.map('traffic-map',{zoomControl:true,minZoom:10,maxZoom:18}).setView([47.918,106.915],12);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Газрын зураг засах</a>'}).addTo(streetMap);
 pointLayer=L.layerGroup().addTo(streetMap);
 for(const p of trafficPoints){
   const marker=L.circleMarker([p.lat,p.lon],{radius:7,color:'#e8fbff',fillColor:'#0d9488',fillOpacity:1,weight:2}).addTo(pointLayer);
   marker.bindTooltip(p.name);
   marker.on('click',()=>{byId('route-to').value=p.id;routeStatus('Очих цэг сонгосон. Маршрут тооцоолох товч дарна уу.');});
 }
 byId('route-calculate').addEventListener('click',calculate);
 byId('route-swap').addEventListener('click',()=>{const a=byId('route-from'),b=byId('route-to');[a.value,b.value]=[b.value,a.value];routeStatus('Маршрут шинэчлэх бол тооцоолох товч дарна уу.');});
 requestAnimationFrame(()=>streetMap.invalidateSize());
 fetch('/data/ub-route-baseline.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(routeSeq===0)renderRoute(data);}).catch(()=>routeStatus('Маршрут тооцох цэгээ сонгоно уу.'));
}
function stopStream(){
 const v=byId('camera-video');if(player){player.destroy();player=null;}
 v.pause();v.removeAttribute('src');v.load();playing=false;v.hidden=true;byId('camera-empty').hidden=false;byId('camera-stop').disabled=true;
}
function cameraStatus(s){byId('camera-status').textContent=s;}
function playCamera(){
 const camera=cameraList?.[Number(byId('camera-select').value)];if(!camera)return;
 stopStream();const v=byId('camera-video');v.hidden=false;byId('camera-empty').hidden=true;byId('camera-stop').disabled=false;cameraStatus('Дамжуулалт холбогдож байна...');
 if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=camera.url;v.play().catch(()=>cameraStatus('Тоглуулах товч дарна уу.'));playing=true;}
 else if(window.Hls?.isSupported()){
  player=new Hls({enableWorker:true,backBufferLength:15,maxBufferLength:15});
  player.loadSource(camera.url);player.attachMedia(v);playing=true;
  player.on(Hls.Events.MANIFEST_PARSED,()=>v.play().catch(()=>cameraStatus('Тоглуулах товч дарна уу.')));
  player.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal){stopStream();cameraStatus('Дамжуулалт тасарсан эсвэл CORS/эрхийн тохиргоо шаардлагатай.');}});
 }else{stopStream();cameraStatus('Энэ хөтөч HLS тоглуулах боломжгүй.');}
}
export async function showCameras(){
 if(cameraList!==null)return;
 try{
  const r=await fetch('/data/cameras.json');if(!r.ok)throw Error();cameraList=approvedCameras(await r.json());
  byId('camera-count').textContent=String(cameraList.length);
  byId('camera-select').replaceChildren(...(cameraList.length?cameraList.map((c,i)=>new Option(c.name+' · '+c.area,String(i))):[new Option('Шууд урсгал байхгүй','')]));
  byId('camera-play').disabled=!cameraList.length;byId('camera-select').disabled=!cameraList.length;
  cameraStatus(cameraList.length?'Зөвшөөрөгдсөн камер сонгоод тоглуулна уу.':'Шууд HLS эх сурвалж одоогоор тохируулаагүй.');
 }catch{cameraList=[];cameraStatus('Камерын жагсаалт уншигдсангүй.');}
 byId('camera-play').addEventListener('click',playCamera);
 byId('camera-stop').addEventListener('click',()=>{stopStream();cameraStatus('Тоглуулалтыг зогсоосон.');});
 byId('camera-video').addEventListener('playing',()=>{if(playing)cameraStatus('Тоглож байна · зөвшөөрөгдсөн урсгал');});
 byId('camera-video').addEventListener('error',()=>{if(playing){stopStream();cameraStatus('Дамжуулалт тоглуулах боломжгүй.');}});
}
export function hideCameras(){if(playing){stopStream();cameraStatus('Тоглуулалтыг зогсоосон.');}}

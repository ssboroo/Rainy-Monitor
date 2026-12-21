import {trafficPoints,getTrafficPoint} from './traffic-points.js';
import {approvedCameras} from './camera-config.js';
const byId=id=>document.getElementById(id);
const fmt=(n,digits=1)=>Number.isFinite(n)?n.toLocaleString('mn-MN',{maximumFractionDigits:digits}):'—';
let streetMap,line,pointLayer,started=false,cameraList=null,player=null,playing=false;
let routeSeq=0,congestionLayer=null,congestionLoading=false,congestionUpdated=0,activeTest=false;
const showCongestionStatus=text=>{byId('congestion-status').textContent=text;};
const roadColors={live:'#f6bb42',usual:'#8aa7e9',stale:'#a9aeb6'};
const roadStatus={live:'Сүүлийн 5 минут',usual:'Ердийн хурд',stale:'Хуучирсан'};
function displayCongestion(data){
 congestionLayer?.remove();
 const elapsed=(Date.now()-Date.parse(data.fetchedAt))/1000;
 const features=(data.features??[]).map(f=>{const p={...f.properties};if(p.status==='live'&&(!Number.isFinite(p.ageSeconds)||p.ageSeconds+Math.max(0,elapsed)>300))p.status='stale';return {...f,properties:p};});
 congestionLayer=L.geoJSON({type:'FeatureCollection',features},{
  style:f=>({color:roadColors[f.properties.status],weight:5,opacity:f.properties.status==='live'?.9:.55,dashArray:f.properties.status==='usual'?'7 5':f.properties.status==='stale'?'2 6':null}),
  onEachFeature:(f,layer)=>{const el=document.createElement('div');const p=f.properties;el.textContent=p.name+' · '+fmt(p.km_h,1)+' км/ц · '+roadStatus[p.status];layer.bindPopup(el);}
 }).addTo(streetMap);
 line?.bringToFront();pointLayer?.eachLayer(m=>m.bringToFront());
 const counts=Object.fromEntries(Object.keys(roadStatus).map(key=>[key,features.filter(f=>f.properties.status===key).length]));
 const timestamp=new Date(data.fetchedAt).toLocaleTimeString('mn-MN',{timeZone:'Asia/Ulaanbaatar',hour:'2-digit',minute:'2-digit'});
 showCongestionStatus(features.length?('Шууд: '+counts.live+' · Ердийн: '+counts.usual+' · Хуучирсан: '+counts.stale+' · '+timestamp):('Dock холбогдсон · '+timestamp+' · Энэ бүсэд хангалттай хэмжилт алга. Түр хүлээгээд шинэчилнэ үү.'));
}
async function refreshCongestion(){
 if(congestionLoading||!streetMap)return;
 congestionLoading=true;byId('congestion-refresh').disabled=true;showCongestionStatus('Замын хурд татаж байна...');
 try{
  const r=await fetch('/api/congestion',{signal:AbortSignal.timeout(18000),cache:'no-store'});
  const data=await r.json();if(!r.ok)throw Error(data.error||'Замын хурд авах боломжгүй.');
  if(data.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Өгөгдлийн формат буруу.');
  displayCongestion(data);congestionUpdated=Date.now();
 }catch(e){congestionLayer?.remove();congestionLayer=null;showCongestionStatus(e.name==='TimeoutError'?'Dock холболтын хугацаа дууслаа. Дахин шинэчилнэ үү.':e.message);}
 finally{congestionLoading=false;byId('congestion-refresh').disabled=false;}
}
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
 if(started){requestAnimationFrame(()=>streetMap?.invalidateSize());if(Date.now()-congestionUpdated>120000)refreshCongestion();return;}
 started=true;
 byId('route-from').replaceChildren(...trafficPoints.map(p=>new Option(p.name,p.id)));
 byId('route-to').replaceChildren(...trafficPoints.map(p=>new Option(p.name,p.id)));
 byId('route-to').value='west';
 if(!window.L){started=false;routeStatus('Газрын зураг ачаалагдсангүй.');return;}
 streetMap=L.map('traffic-map',{zoomControl:true,minZoom:10,maxZoom:18}).setView([47.918,106.915],12);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Газрын зураг засах</a>'}).addTo(streetMap);
 pointLayer=L.layerGroup().addTo(streetMap);
 for(const p of trafficPoints){
   const marker=L.circleMarker([p.lat,p.lon],{radius:7,color:'#e8fbff',fillColor:'#0d9488',fillOpacity:1,weight:2}).addTo(pointLayer);
   marker.bindTooltip(p.name);
   marker.on('click',()=>{byId('route-to').value=p.id;routeStatus('Очих цэг сонгосон. Маршрут тооцоолох товч дарна уу.');});
 }
 byId('route-calculate').addEventListener('click',calculate);
 byId('congestion-refresh').addEventListener('click',refreshCongestion);refreshCongestion();
 setInterval(()=>{if(!byId('traffic').hidden&&!document.hidden)refreshCongestion();},120000);
 byId('route-swap').addEventListener('click',()=>{const a=byId('route-from'),b=byId('route-to');[a.value,b.value]=[b.value,a.value];routeStatus('Маршрут шинэчлэх бол тооцоолох товч дарна уу.');});
 requestAnimationFrame(()=>streetMap.invalidateSize());
 fetch('/data/ub-route-baseline.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(routeSeq===0)renderRoute(data);}).catch(()=>routeStatus('Маршрут тооцох цэгээ сонгоно уу.'));
}
function stopStream(){
 const v=byId('camera-video');playing=false;activeTest=false;
 if(player){player.destroy();player=null;}
 v.pause();v.removeAttribute('src');v.load();v.hidden=true;
 byId('camera-empty').hidden=false;byId('camera-test-label').hidden=true;byId('camera-stop').disabled=true;
}
function cameraStatus(s){byId('camera-status').textContent=s;}
function playStream(camera,isTest=false){
 if(!camera)return;
 stopStream();const v=byId('camera-video');
 activeTest=isTest;playing=true;v.hidden=false;byId('camera-empty').hidden=true;byId('camera-test-label').hidden=!isTest;byId('camera-stop').disabled=false;
 cameraStatus(isTest?'HLS тест ачаалж байна...':'Дамжуулалт холбогдож байна...');
 if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=camera.url;v.play().catch(()=>cameraStatus('Видео дээр тоглуулах товч дарна уу.'));}
 else if(window.Hls?.isSupported()){
  const current=new Hls({enableWorker:true,backBufferLength:15,maxBufferLength:15});player=current;
  current.on(Hls.Events.MANIFEST_PARSED,()=>{if(player===current)v.play().catch(()=>cameraStatus('Видео дээр тоглуулах товч дарна уу.'));});
  current.on(Hls.Events.ERROR,(_event,data)=>{if(player===current&&data.fatal){stopStream();cameraStatus('Дамжуулалт тасарсан эсвэл CORS/эрхийн тохиргоо шаардлагатай.');}});
  current.loadSource(camera.url);current.attachMedia(v);
 }else{stopStream();cameraStatus('Энэ хөтөч HLS тоглуулах боломжгүй.');}
}
let cameraInitialized=false;
export async function showCameras(){
 if(!cameraInitialized){
  cameraInitialized=true;
  byId('camera-play').addEventListener('click',()=>playStream(cameraList?.[Number(byId('camera-select').value)]));
  byId('camera-test').addEventListener('click',()=>playStream({url:'/data/player-test/index.m3u8'},true));
  byId('camera-stop').addEventListener('click',()=>{stopStream();cameraStatus('Тоглуулалтыг зогсоосон.');});
  byId('camera-video').addEventListener('playing',()=>{if(playing)cameraStatus(activeTest?'HLS тест тоглож байна · шууд камер биш':'Тоглож байна · зөвшөөрөгдсөн урсгал');});
  byId('camera-video').addEventListener('ended',()=>{if(activeTest){stopStream();cameraStatus('HLS тест амжилттай дууслаа.');}});
  byId('camera-video').addEventListener('error',()=>{if(playing){stopStream();cameraStatus('Дамжуулалт тоглуулах боломжгүй.');}});
 }
 if(cameraList!==null)return;
 try{
  const r=await fetch('/data/cameras.json');if(!r.ok)throw Error();cameraList=approvedCameras(await r.json());
  byId('camera-count').textContent=String(cameraList.length);
  byId('camera-select').replaceChildren(...(cameraList.length?cameraList.map((c,i)=>new Option(c.name+' · '+c.area,String(i))):[new Option('Шууд урсгал байхгүй','')]));
  byId('camera-play').disabled=!cameraList.length;byId('camera-select').disabled=!cameraList.length;
  if(!playing)cameraStatus(cameraList.length?'Зөвшөөрөгдсөн камер сонгоод тоглуулна уу.':'UBTraffic-ээс шууд камер нээх, эсвэл HLS тест хийх боломжтой.');
 }catch{cameraList=null;if(!playing)cameraStatus('Шууд камерын жагсаалт уншигдсангүй. HLS тест боломжтой.');}
}
export function hideCameras(){if(playing){stopStream();cameraStatus('Тоглуулалтыг зогсоосон.');}}

import { regions,getRegion,weatherLabel } from './regions.js';
import { MongoliaMap } from './map.js';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeLink=x=>{try{const u=new URL(x);return ['http:','https:'].includes(u.protocol)?esc(u.href):'';}catch{return '';}};
const num=(n,digits=0)=>typeof n==='number'&&Number.isFinite(n)?new Intl.NumberFormat('mn-MN',{maximumFractionDigits:digits,minimumFractionDigits:digits}).format(n):'—';
const temp=n=>Number.isFinite(n)?num(n,0)+'°':'—';
const formatTime=t=>t?new Intl.DateTimeFormat('mn-MN',{timeZone:'Asia/Ulaanbaatar',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t)):'—';
const timeOnly=t=>t?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ulaanbaatar',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t)):'—';
const dateFormat=t=>new Intl.DateTimeFormat('mn-MN',{year:'numeric',month:'short',day:'numeric',timeZone:'Asia/Ulaanbaatar'}).format(new Date(t));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('rainy:'+key))??fallback;}catch{return fallback;}};
const write=(key,value)=>{try{localStorage.setItem('rainy:'+key,JSON.stringify(value));}catch{}};
const descriptions={
  overview:['Нэгдсэн тойм','Монгол Улсын тойм','Улс орны нөхцөл байдлын мэдээллийг нэг дороос.'],
  regions:['Аймаг, нийслэл','Аймаг, нийслэлийн хяналт','21 аймаг, Улаанбаатар хотын төвийн үзүүлэлт.'],
  news:['Мэдээний урсгал','Мэдээний урсгал','Нээлттэй RSS эх сурвалжийн гарчиг, ангилал, хайлт.'],
  events:['Байгалийн үзэгдэл','Байгалийн үзэгдэл','Монгол Улс орчмын бүртгэгдсэн газар хөдлөлт.'],
  economy:['Валютын ханш','Эдийн засгийн хяналт','Монголбанкны албан ханшийн лавлагаа.'],
  watchlist:['Миний хяналт','Миний хяналт','Сонгосон аймаг, нийслэлээ хурдан хянах.'],
  sources:['Эх сурвалжууд','Эх сурвалжийн төлөв','Шинэчлэгдсэн хугацаа болон өгөгдлийн найдвартай байдлыг харах.'],
  settings:['Тохиргоо','Системийн тохиргоо','Өөрийн хяналтын орчныг тохируулах.']
};
const emptySnapshot=()=>({weather:[],air:null,earthquakes:[],news:[],fx:null,summary:{},sources:[]});
const initialMode=read('mode','live');
const initialWatch=read('watch',[]);
const state={mode:initialMode==='demo'?'demo':'live',interval:[0,60,300,600].includes(read('interval',300))?read('interval',300):300,watch:new Set(Array.isArray(initialWatch)?initialWatch.filter(getRegion):[]),selected:'MN-1',data:null,view:'overview',layers:{weather:true,quakes:true,labels:true},category:'Бүгд',query:'',refreshing:false,failed:false};
let requestId=0,controller,timer,toastTimer;
const statusText={live:'Холбогдсон',stale:'Хуучирсан',unavailable:'Тасарсан',demo:'Жишээ'};
const categories=['Бүгд','Нийгэм','Улс төр','Эдийн засаг','Байгаль орчин','Технологи','Спорт'];
const source=(key)=>state.data?.sources.find(s=>s.key===key);
const sourceTime=(key)=>{let s=source(key);return state.mode==='demo'?'Жишээ өгөгдөл':s?.status==='stale'?'Хуучирсан · '+formatTime(s.fetchedAt):s?.status==='unavailable'?'Эх сурвалж тасарсан':s?.fetchedAt?'Татсан '+timeOnly(s.fetchedAt):'Өгөгдөл хүлээгдэж байна';};
const weatherFor=id=>state.data?.weather.find(w=>w.id===id);
const weatherSymbol=c=>c==null?'—':c===0?'☀':c<=3?'☁':c<=48?'≋':c>=95?'ϟ':(c>=71&&c<=77||c===85||c===86)?'❄':'☂';
const aqiLabel=v=>v==null?'Өгөгдөлгүй':v<=50?'Сайн':v<=100?'Дунд':v<=150?'Мэдрэг бүлэгт муу':v<=200?'Муу':v<=300?'Маш муу':'Аюултай';
const toast=message=>{$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);};
const map=new MongoliaMap($('map'),{onSelect:selectRegion,onTooltip:text=>{$('map-tooltip').textContent=text;$('map-tooltip').hidden=!text;},onScale:text=>$('scale-label').textContent=text});
function setView(view,{syncHash=true}={}){
  if(!Object.hasOwn(descriptions,view))view='overview';state.view=view;
  for(const section of document.querySelectorAll('.view'))section.hidden=section.id!==view;
  for(const item of document.querySelectorAll('.nav-item')){const active=item.dataset.view===view;item.classList.toggle('active',active);if(active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');}
  const [title,heading,description]=descriptions[view];
  $('breadcrumb').textContent=title;$('page-title').textContent=heading;$('page-description').textContent=description;
  if(syncHash&&location.hash!=='#'+view)history.replaceState(null,'','#'+view);
  $('sidebar').classList.remove('open');$('mobile-menu').setAttribute('aria-expanded','false');
  if(view==='overview')requestAnimationFrame(()=>map.resize());
  renderView();
}
function selectRegion(id,{navigate=false}={}){
  if(!getRegion(id))return;
  state.selected=id;$('map-select').value=id;
  if(navigate)setView('overview');
  renderRegion();
  map.setData({selected:id});
}
function toggleWatch(id){
  if(!getRegion(id))return;
  if(state.watch.has(id)){state.watch.delete(id);toast('Хяналтаас хаслаа');}else{state.watch.add(id);toast('Хяналтад нэмлээ');}
  write('watch',[...state.watch]);renderRegion();renderRegions();renderWatchlist();$('nav-watch').textContent=state.watch.size||'';
}
function metric(label,value,unit,caption,symbol,type){
  return '<article class="metric"><div class="metric-top"><span>'+esc(label)+'</span><span class="metric-icon '+type+'" aria-hidden="true">'+symbol+'</span></div><div class="metric-value '+(type==='fx'?'fx-value':'')+'">'+esc(value)+(unit?' <small>'+esc(unit)+'</small>':'')+'</div><div class="metric-caption">'+esc(caption)+'</div><span class="metric-accent"></span></article>';
}
function renderMetrics(){
  const d=state.data??emptySnapshot(),ub=weatherFor('MN-1'),rate=d.fx?.rates.find(r=>r.code==='USD');
  const quakeOk=source('earthquakes')?.status!=='unavailable'&&!!source('earthquakes');
  const newsOk=['ikon','mnb'].some(key=>source(key)&&source(key).status!=='unavailable');
  $('metrics').innerHTML=[
    metric('Улаанбаатар · хэм',num(ub?.temperature,1),'°C',ub?weatherLabel(ub.code)+' · '+sourceTime('weather'):sourceTime('weather'),'☁','temp'),
    metric('УБ · агаарын чанар',num(d.air?.aqi),'AQI',d.air?aqiLabel(d.air.aqi)+' · Загварын тооцоо':sourceTime('air'),'≋','air'),
    metric('Газар хөдлөлт',quakeOk?num(d.earthquakes.length):'—','',quakeOk?'M 2.5+ · 30 хоног · бүс нутаг':sourceTime('earthquakes'),'〽','quake'),
    metric('Мэдээний гарчиг',newsOk?num(d.news.length):'—','',newsOk?'Сүүлийн RSS мэдээлэл':'Эх сурвалжийн өгөгдөл хүлээгдэж байна','▤','news'),
    metric('USD / MNT',rate?num(rate.value,2):'—','₮',rate?(d.fx.date+' · Монголбанк'):sourceTime('fx'),'₮','fx')
  ].join('');
}
function renderRegion(){
  const r=getRegion(state.selected),w=weatherFor(r.id),saved=state.watch.has(r.id);
  $('region-watch').textContent=saved?'★':'☆';$('region-watch').classList.toggle('saved',saved);$('region-watch').setAttribute('aria-label',saved?'Хяналтаас хасах':'Хяналтад нэмэх');$('region-watch').title=saved?'Хяналтаас хасах':'Хяналтад нэмэх';
  const facts=[['Мэдрэгдэх хэм',temp(w?.feelsLike)],['Чийгшил',Number.isFinite(w?.humidity)?num(w.humidity)+'%':'—'],['Салхины хурд',Number.isFinite(w?.wind)?num(w.wind,1)+' км/ц':'—'],['Салхины ширүүсэлт',Number.isFinite(w?.gust)?num(w.gust,1)+' км/ц':'—']];
  const forecast=w?.forecast??[];
  $('region-detail').innerHTML='<div class="region-title"><div><h3>'+esc(r.name)+'</h3><p>'+esc(r.center)+' · '+r.lat.toFixed(2)+'°N '+r.lon.toFixed(2)+'°E</p></div><span class="region-chip">'+esc(r.group)+'</span></div>'
    +'<div class="weather-main"><div class="weather-current"><strong>'+esc(temp(w?.temperature))+(Number.isFinite(w?.temperature)?'C':'')+'</strong><p>'+esc(weatherLabel(w?.code))+'</p></div><div class="weather-symbol" aria-hidden="true">'+weatherSymbol(w?.code)+'</div></div>'
    +'<div class="weather-facts">'+facts.map(([name,val])=>'<div class="weather-fact"><small>'+esc(name)+'</small><b>'+esc(val)+'</b></div>').join('')+'</div>'
    +'<div><p class="forecast-label">5 хоногийн төлөв · UTC өдрөөр</p>'+(forecast.length?'<div class="forecast-grid">'+forecast.map(f=>'<div class="forecast-day"><span>'+esc(f.date.slice(5).replace('-','/'))+'</span><span class="symbol" title="'+esc(weatherLabel(f.code))+'" aria-label="'+esc(weatherLabel(f.code))+'">'+weatherSymbol(f.code)+'</span><b>'+temp(f.high)+'</b><span>'+temp(f.low)+'</span></div>').join('')+'</div>':'<div class="empty">Урьдчилсан мэдээ байхгүй.</div>')+'</div>'
    +'<div class="region-foot">Open-Meteo · Загварын өгөгдөл'+(w?.time?' · '+formatTime(w.time):'')+' · '+esc(sourceTime('weather'))+'</div>';
}
function newsHTML(list){
  if(!list.length)return '<div class="empty">Харах мэдээ алга. Шүүлтүүр болон эх сурвалжийн төлөвийг шалгана уу.</div>';
  return list.map(n=>{
    const u=safeLink(n.url),tag=u?'a':'div';
    return '<'+tag+' class="news-row" '+(u?'href="'+u+'" target="_blank" rel="noopener noreferrer"':'')+'><div class="news-meta"><span class="tag">'+esc(n.category)+'</span><span>'+esc(n.source)+'</span><span>·</span><span>'+esc(formatTime(n.time))+'</span></div><span class="news-title">'+esc(n.title)+(u?' <span aria-hidden="true">↗</span>':'')+'</span></'+tag+'>';
  }).join('');
}
function renderNews(){
  const all=state.data?.news??[],query=$('news-filter').value.trim().toLowerCase();
  $('news-categories').innerHTML=categories.map(c=>'<button class="layer '+(state.category===c?'active':'')+'" data-category="'+esc(c)+'" aria-pressed="'+(state.category===c)+'">'+esc(c)+'</button>').join('');
  $('all-news').innerHTML=newsHTML(all.filter(n=>(state.category==='Бүгд'||n.category===state.category)&&(!query||(n.title+' '+n.source).toLowerCase().includes(query))));
  $('overview-news').innerHTML=newsHTML(all.slice(0,5));$('nav-news').textContent=all.length||'';
}
function renderSources(){
  const data=state.data?.sources??[];
  const html=data.length?data.map(s=>'<div class="source-row"><div><a class="source-name" href="'+safeLink(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.name)+' ↗</a><span class="source-time">'+(s.fetchedAt?'Сүүлд татсан: '+esc(formatTime(s.fetchedAt)):s.status==='demo'?'Зөвхөн жишээ':'Өгөгдөл татагдаагүй')+'</span></div><span class="source-state '+esc(s.status)+'"><i></i>'+esc(statusText[s.status]??s.status)+'</span></div>').join(''):'<div class="empty">Эх сурвалжийн төлөв ачаалж байна.</div>';
  $('overview-sources').innerHTML=html;$('all-sources').innerHTML=html;
  const connected=data.filter(s=>s.status==='live').length;
  $('side-status').textContent=state.mode==='demo'?'Жишээ горим':data.length?connected+'/'+data.length+' эх сурвалж холбогдсон':state.failed?'Сервертэй холбогдсонгүй':'Холболт шалгаж байна';
  $('side-dot').className='status-dot'+(state.failed?' error':state.mode==='demo'||connected!==data.length?' warn':'');
}
function renderBrief(){
  const d=state.data??emptySnapshot(),s=d.summary,items=[];
  if(s?.coldest)items.push(['cold','Хамгийн бага хэм',getRegion(s.coldest.id)?.name+' · '+num(s.coldest.temperature,1)+'°C',sourceTime('weather')]);
  if(s?.windy)items.push(['wind','Хамгийн хүчтэй салхи',getRegion(s.windy.id)?.name+' · '+num(s.windy.wind,1)+' км/ц',sourceTime('weather')]);
  if(d.air?.aqi!=null)items.push(['air','Нийслэлийн агаар','AQI '+num(d.air.aqi)+' · '+aqiLabel(d.air.aqi),'PM2.5 '+num(d.air.pm25,1)+' μg/m³']);
  if(s?.latestQuake)items.push(['quake','Сүүлд бүртгэгдсэн газар хөдлөлт','M '+num(s.latestQuake.magnitude,1)+' · '+formatTime(s.latestQuake.time),'USGS · Монгол орчмын бүс']);
  if(state.mode==='live'&&d.sources.some(s=>s.status!=='live'))items.push(['wind','Зарим эх сурвалж шинэчлэгдээгүй','Эх сурвалжийн төлөвийг шалгана уу.','']);
  $('brief').innerHTML=items.length?items.map(([cls,title,detail,note])=>'<div class="brief-item '+cls+'"><span class="brief-dot"></span><div><b>'+esc(title)+'</b><p>'+esc(detail)+'</p><p>'+esc(note)+'</p></div></div>').join(''):'<div class="empty">Бодит өгөгдөл ачаалагдсаны дараа тойм харагдана.</div>';
}
function renderRegions(){
  const query=$('region-filter').value.toLowerCase().trim(),sort=$('region-sort').value;
  const rows=regions.filter(r=>(r.name+' '+r.center+' '+r.group).toLowerCase().includes(query)).slice().sort((a,b)=>{
    const x=weatherFor(a.id),y=weatherFor(b.id);
    return sort==='temp'?(x?.temperature??Infinity)-(y?.temperature??Infinity)||a.name.localeCompare(b.name,'mn'):sort==='wind'?(y?.wind??-Infinity)-(x?.wind??-Infinity)||a.name.localeCompare(b.name,'mn'):a.name.localeCompare(b.name,'mn');
  });
  $('regions-table').innerHTML=rows.map(r=>{const w=weatherFor(r.id),saved=state.watch.has(r.id);return '<tr><td><button class="row-name" data-region="'+r.id+'">'+esc(r.name)+'<small>'+esc(r.center)+'</small></button></td><td>'+esc(r.group)+'</td><td>'+esc(temp(w?.temperature))+'</td><td>'+esc(temp(w?.feelsLike))+'</td><td>'+num(w?.wind,1)+(Number.isFinite(w?.wind)?' км/ц':'')+'</td><td>'+esc(weatherLabel(w?.code))+'</td><td><button class="watch-button '+(saved?'saved':'')+'" data-watch="'+r.id+'" aria-label="'+esc(r.name+(saved?' хяналтаас хасах':' хяналтад нэмэх'))+'">'+(saved?'★':'☆')+'</button></td></tr>';}).join('')||'<tr><td colspan="7">Хайлтын үр дүн алга.</td></tr>';
}
function renderQuakes(){
  const d=state.data??emptySnapshot(),min=Number($('quake-filter').value),list=d.earthquakes.filter(q=>q.magnitude>=min);
  const sourceOk=source('earthquakes')&&source('earthquakes').status!=='unavailable';
  $('quake-list').innerHTML=list.length?list.map(q=>'<article class="event-row"><span class="magnitude">M'+num(q.magnitude,1)+'</span><div><b>'+esc(q.place)+'</b><p>'+esc(formatTime(q.time))+' · Гүн '+num(q.depth,1)+' км · '+num(q.lat,2)+'°N '+num(q.lon,2)+'°E</p></div>'+(safeLink(q.url)?'<a href="'+safeLink(q.url)+'" target="_blank" rel="noopener noreferrer">USGS ↗</a>':'')+'</article>').join(''):'<div class="empty">'+(sourceOk?'Энэ шүүлтүүрээр USGS-ийн бүртгэл олдсонгүй. Энэ нь газар хөдлөлт огт болоогүй гэсэн үг биш.':'USGS өгөгдөл байхгүй. Эх сурвалжийн төлөвийг шалгана уу.')+'</div>';
}
function renderFX(){
  const fx=state.data?.fx;
  $('fx-date').textContent=fx?.date??'Өгөгдөлгүй';
  $('fx-table').innerHTML=fx?.rates?.length?fx.rates.map(r=>'<tr><td><strong>'+esc(r.code)+'</strong></td><td>'+esc(r.name)+'</td><td>'+num(r.value,2)+'</td></tr>').join(''):'<tr><td colspan="3">Монголбанкны мэдээлэл ачаалагдаагүй байна.</td></tr>';
}
function renderWatchlist(){
  $('watchlist-content').innerHTML=state.watch.size?[...state.watch].map(id=>{const r=getRegion(id),w=weatherFor(id);return '<article class="watch-card"><h3>'+esc(r.name)+'</h3><p>'+esc(r.center)+'</p><span class="watch-tmp">'+esc(temp(w?.temperature))+'</span><p>'+esc(weatherLabel(w?.code))+'</p><footer><button class="text-button" data-region="'+id+'">Дэлгэрэнгүй →</button><button class="text-button" data-watch="'+id+'">Хасах</button></footer></article>';}).join(''):'<div class="empty">Одоогоор хадгалсан аймаг алга. Аймаг, нийслэлийн цэснээс ☆ товч дарж нэмнэ үү.</div>';
}
function renderMode(){
  const demo=state.mode==='demo';
  $('mode-label').textContent=demo?'ЖИШЭЭ ӨГӨГДӨЛ':'БОДИТ ӨГӨГДӨЛ';
  $('mode-dot').classList.toggle('warn',demo||state.failed);
  $('mode-toggle').textContent=demo?'Бодит горим':'Жишээ горим';
  $('mode-select').value=state.mode;
  const hasErrors=state.data?.sources.some(s=>['stale','unavailable'].includes(s.status));
  const banner=$('banner');banner.hidden=!(demo||state.failed||hasErrors);
  banner.textContent=demo?'Жишээ горим: бүх тоо, мэдээлэл нь зөвхөн туршилтын зориулалттай зохиомол өгөгдөл.':state.failed?'Сервертэй холбогдсонгүй. Өмнөх өгөгдөл байвал хэвээр харагдана. Дахин шинэчилнэ үү.':hasErrors?'Зарим эх сурвалж тасарсан эсвэл хуучирсан байна. Мэдээллийг эх сурвалжийн төлөвтэй хамт ашиглана уу.':'';
}
function renderView(){
  renderMode();renderMetrics();renderRegion();renderBrief();renderNews();renderSources();renderRegions();renderQuakes();renderFX();renderWatchlist();
  const d=state.data??emptySnapshot();
  map.setData({weather:d.weather,earthquakes:d.earthquakes,selected:state.selected,layers:state.layers});
  $('nav-watch').textContent=state.watch.size||'';
}
async function refresh(){
  if(state.refreshing)return;
  const id=++requestId;controller=new AbortController();
  state.refreshing=true;$('refresh').disabled=true;$('refresh').classList.add('busy');$('loading').hidden=!!state.data;
  const timeout=setTimeout(()=>controller?.abort(),23000);
  try{
    const res=await fetch('/api/snapshot?mode='+state.mode,{signal:controller.signal,cache:'no-store'});
    if(!res.ok)throw new Error('HTTP '+res.status);
    const data=await res.json();
    if(id!==requestId||data.mode!==state.mode)return;
    if(!Array.isArray(data.weather)||!Array.isArray(data.sources)||!Array.isArray(data.news)||!Array.isArray(data.earthquakes))throw new Error('Unexpected snapshot');
    state.data=data;state.failed=false;renderView();
  }catch(error){if(id===requestId){state.failed=true;renderView();}}
  finally{clearTimeout(timeout);if(id===requestId){state.refreshing=false;$('refresh').disabled=false;$('refresh').classList.remove('busy');$('loading').hidden=true;}}
}
function schedule(){clearInterval(timer);if(state.interval)timer=setInterval(()=>{if(!document.hidden)refresh();},state.interval*1000);}
function changeMode(mode){
  if(mode===state.mode)return;
  controller?.abort();requestId++;state.refreshing=false;state.data=null;state.failed=false;state.mode=mode;write('mode',mode);renderView();refresh();
}
function exportData(){
  if(!state.data){toast('Экспортлох мэдээлэл алга');return;}
  const blob=new Blob([JSON.stringify(state.data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='mongolia-monitor-'+state.mode+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Өгөгдлийн JSON файл бэлэн боллоо');
}
function openSearch(){if(!$('search-dialog').open){$('search-dialog').showModal();$('global-search').value='';renderSearch();$('global-search').focus();}}
function renderSearch(){
  const q=$('global-search').value.toLowerCase().trim(),matching=regions.filter(r=>(r.name+' '+r.center).toLowerCase().includes(q)).slice(0,8);
  const news=q?(state.data?.news??[]).filter(n=>n.title.toLowerCase().includes(q)).slice(0,6):[];
  $('search-results').innerHTML=matching.map(r=>'<button class="search-result" data-region="'+r.id+'"><span>'+esc(r.name)+' · '+esc(r.center)+'</span><small>Аймаг / хот</small></button>').join('')+news.map(n=>safeLink(n.url)?'<a class="search-result" href="'+safeLink(n.url)+'" target="_blank" rel="noopener noreferrer"><span>'+esc(n.title)+'</span><small>'+esc(n.source)+' ↗</small></a>':'<div class="search-result">'+esc(n.title)+'</div>').join('')||'<div class="empty">Хайлт илэрцгүй.</div>';
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button,a');if(!btn)return;
  if(btn.dataset.view){setView(btn.dataset.view);window.scrollTo(0,0);}
  else if(btn.dataset.region){if($('search-dialog').open)$('search-dialog').close();selectRegion(btn.dataset.region,{navigate:true});window.scrollTo(0,0);}
  else if(btn.dataset.watch)toggleWatch(btn.dataset.watch);
  else if(btn.dataset.layer){const layer=btn.dataset.layer;state.layers[layer]=!state.layers[layer];btn.classList.toggle('active',state.layers[layer]);btn.setAttribute('aria-pressed',String(state.layers[layer]));map.setData({layers:state.layers});}
  else if(btn.dataset.mapAction){const action=btn.dataset.mapAction;action==='reset'?map.reset():map.setZoom(action==='zoom-in'?1.25:.8);}
  else if(btn.dataset.category){state.category=btn.dataset.category;renderNews();}
});
$('map-select').innerHTML=regions.map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join('');
$('map-select').addEventListener('change',e=>selectRegion(e.target.value));
$('region-watch').addEventListener('click',()=>toggleWatch(state.selected));
$('refresh').addEventListener('click',refresh);
$('export').addEventListener('click',exportData);
$('mode-toggle').addEventListener('click',()=>changeMode(state.mode==='live'?'demo':'live'));
$('mode-select').addEventListener('change',e=>changeMode(e.target.value));
$('interval-select').value=String(state.interval);
$('interval-select').addEventListener('change',e=>{state.interval=Number(e.target.value);write('interval',state.interval);schedule();toast('Шинэчлэлтийн тохиргоо хадгалагдлаа');});
$('clear-watch').addEventListener('click',()=>{if(state.watch.size&&confirm('Хадгалсан бүх байршлыг хасах уу?')){state.watch.clear();write('watch',[]);renderView();toast('Хяналтын жагсаалтыг цэвэрлэлээ');}});
$('region-filter').addEventListener('input',renderRegions);$('region-sort').addEventListener('change',renderRegions);$('news-filter').addEventListener('input',renderNews);$('quake-filter').addEventListener('change',renderQuakes);
$('open-search').addEventListener('click',openSearch);$('global-search').addEventListener('input',renderSearch);
$('mobile-menu').addEventListener('click',()=>{$('sidebar').classList.toggle('open');$('mobile-menu').setAttribute('aria-expanded',String($('sidebar').classList.contains('open')));});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();}if(e.key==='Escape'){$('sidebar').classList.remove('open');$('mobile-menu').setAttribute('aria-expanded','false');}});
window.addEventListener('hashchange',()=>setView(location.hash.slice(1),{syncHash:false}));
function clock(){const now=new Date();$('clock-time').textContent=timeOnly(now);$('today').textContent=dateFormat(now);}
clock();setInterval(clock,20000);
setView(location.hash.slice(1)||'overview');map.initialize();refresh();schedule();

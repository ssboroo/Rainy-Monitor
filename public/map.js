import { regions,getRegion } from './regions.js';
const cos=Math.cos(47*Math.PI/180);
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const ringContains=(ring,x,y)=>{
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
};
const polygons=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];
export function findRegionAt(features,lon,lat){
  return features.find(f=>polygons(f).some(p=>ringContains(p[0],lon,lat)&&!p.slice(1).some(r=>ringContains(r,lon,lat))))?.properties.shapeISO;
}
function tempColor(t){
  if(!Number.isFinite(t))return '#3a5963';
  if(t < -25)return '#76abf1';
  if(t < -10)return '#76d4ee';
  if(t < 5)return '#91d6c2';
  if(t < 20)return '#dfc87b';
  return '#f19c6d';
}
export class MongoliaMap {
  constructor(canvas,{onSelect,onTooltip,onScale}){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.onSelect=onSelect;this.onTooltip=onTooltip;this.onScale=onScale;
    this.features=[];this.weather=[];this.quakes=[];this.layers={weather:true,quakes:true,labels:true};this.selected='MN-1';this.zoom=1;this.dx=0;this.dy=0;this.width=1;this.height=1;this.drag=null;this.markers=[];
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);
    canvas.addEventListener('pointerdown',e=>{this.drag={x:e.clientX,y:e.clientY,dx:this.dx,dy:this.dy,moved:false};canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>this.pointerMove(e));
    canvas.addEventListener('pointerup',e=>{const drag=this.drag;this.drag=null;if(drag&&!drag.moved){const id=this.hit(e);if(id)this.onSelect(id);} });
    canvas.addEventListener('pointercancel',()=>{this.drag=null;});
    canvas.addEventListener('pointerleave',()=>this.onTooltip(''));
    canvas.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();this.setZoom(e.deltaY<0?1.16:1/1.16);},{passive:false});
  }
  async initialize(){
    try{const response=await fetch('/data/mng-adm1.geojson');if(!response.ok)throw new Error('map');const data=await response.json();if(!Array.isArray(data.features))throw new Error('map');this.features=data.features;this.draw();}
    catch{this.onTooltip('Газрын зургийн хил ачаалсангүй. Байршлуудыг жагсаалтаас сонгоно уу.');this.draw();}
  }
  resize(){
    const box=this.canvas.getBoundingClientRect();if(box.width<1||box.height<1)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);this.width=box.width;this.height=box.height;
    this.canvas.width=Math.round(box.width*dpr);this.canvas.height=Math.round(box.height*dpr);this.ctx.setTransform(dpr,0,0,dpr,0,0);this.draw();
  }
  baseScale(){return Math.min((this.width-34)/((120.3-87)*cos),(this.height-54)/(54-40));}
  scale(){return Math.max(1,this.baseScale())*this.zoom;}
  project(lon,lat){return [this.width/2+(lon-104)*cos*this.scale()+this.dx,this.height/2-(lat-47)*this.scale()+this.dy];}
  unproject(x,y){return [104+(x-this.width/2-this.dx)/(cos*this.scale()),47-(y-this.height/2-this.dy)/this.scale()];}
  setData({weather,earthquakes,selected,layers}){if(weather)this.weather=weather;if(earthquakes)this.quakes=earthquakes;if(selected)this.selected=selected;if(layers)this.layers=layers;this.draw();}
  setZoom(mult){this.zoom=clamp(this.zoom*mult,1,5);this.dx=clamp(this.dx,-this.width*this.zoom/2,this.width*this.zoom/2);this.dy=clamp(this.dy,-this.height*this.zoom/2,this.height*this.zoom/2);this.draw();}
  reset(){this.zoom=1;this.dx=0;this.dy=0;this.draw();}
  pointerPosition(e){const rect=this.canvas.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top];}
  hit(e){const [x,y]=this.pointerPosition(e);const mark=this.markers.find(m=>Math.hypot(m.x-x,m.y-y)<9);if(mark)return mark.id;return findRegionAt(this.features,...this.unproject(x,y));}
  pointerMove(e){
    if(this.drag){
      const x=e.clientX-this.drag.x,y=e.clientY-this.drag.y;
      if(Math.hypot(x,y)>4)this.drag.moved=true;
      if(this.drag.moved){this.dx=clamp(this.drag.dx+x,-this.width*this.zoom/2,this.width*this.zoom/2);this.dy=clamp(this.drag.dy+y,-this.height*this.zoom/2,this.height*this.zoom/2);this.draw();this.onTooltip('');}return;
    }
    const [x,y]=this.pointerPosition(e);
    const q=this.layers.quakes&&this.quakes.find(q=>{const [a,b]=this.project(q.lon,q.lat);return Math.hypot(x-a,y-b)<Math.max(8,q.magnitude*2);});
    if(q){this.onTooltip('USGS · M '+q.magnitude.toFixed(1)+' · '+q.place);return;}
    const id=this.hit(e),region=getRegion(id),w=this.weather.find(x=>x.id===id);
    this.onTooltip(region?region.name+(Number.isFinite(w?.temperature)?' · '+w.temperature.toFixed(1)+'°C':''):'');
  }
  path(feature){
    const ctx=this.ctx;ctx.beginPath();
    for(const p of polygons(feature))for(const ring of p){
      ring.forEach((coord,i)=>{const [x,y]=this.project(...coord);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();
    }
  }
  draw(){
    const ctx=this.ctx,w=this.width,h=this.height;ctx.clearRect(0,0,w,h);if(w<2||h<2)return;
    const gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#122630');gradient.addColorStop(1,'#0c1a23');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
    ctx.font='9px "Segoe UI", sans-serif';ctx.textAlign='left';ctx.lineWidth=1;
    ctx.strokeStyle='#24404b';ctx.fillStyle='#4e6c79';
    for(let lon=80;lon<=130;lon+=5){const [x]=this.project(lon,47);if(x<0||x>w)continue;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();ctx.fillText(lon+'°E',x+4,11);}
    for(let lat=35;lat<=60;lat+=3){const [,y]=this.project(104,lat);if(y<0||y>h)continue;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();ctx.fillText(lat+'°N',5,y-4);}
    const byId=new Map(this.weather.map(w=>[w.id,w]));
    ctx.font='bold 11px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.fillStyle='#63828e';
    for(const [text,lon,lat] of [['ОХУ',104,53.05],['БНХАУ',105,40.6]]){const [x,y]=this.project(lon,lat);ctx.fillText(text,x,y);}
    for(const f of this.features){
      const id=f.properties.shapeISO,selected=id===this.selected,weather=byId.get(id),temp=weather?.temperature;
      this.path(f);ctx.fillStyle=selected?'#2c6d66':this.layers.weather&&Number.isFinite(temp)?temp<-20?'#253d59':temp<0?'#254652':'#304d40':'#28444b';ctx.fill('evenodd');
      ctx.strokeStyle=selected?'#87edd2':'#54737a';ctx.lineWidth=selected?2:0.9;ctx.stroke();
    }
    // Keep selected boundary above neighbouring polygons.
    const selected=this.features.find(f=>f.properties.shapeISO===this.selected);
    if(selected){this.path(selected);ctx.strokeStyle='#83e9cc';ctx.lineWidth=2;ctx.stroke();}
    if(this.layers.quakes){
      for(const q of this.quakes){const [x,y]=this.project(q.lon,q.lat);if(x<0||x>w||y<0||y>h)continue;const r=clamp(q.magnitude*2.2,5,13);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#ec945b30';ctx.fill();ctx.strokeStyle='#ffae76';ctx.lineWidth=1.3;ctx.stroke();ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fillStyle='#ffb57a';ctx.fill();}
    }
    const labelBoxes=[];this.markers=[];
    const sorted=[...regions].sort((a,b)=>Number(b.id===this.selected)-Number(a.id===this.selected)||Number(b.id==='MN-1')-Number(a.id==='MN-1'));
    for(const r of sorted){
      const [x,y]=this.project(r.lon,r.lat);if(x<0||x>w||y<0||y>h)continue;
      const selected=r.id===this.selected,weather=byId.get(r.id),temp=weather?.temperature;
      this.markers.push({id:r.id,x,y});ctx.beginPath();ctx.arc(x,y,selected?5:3,0,Math.PI*2);ctx.fillStyle=selected?'#afffe5':tempColor(temp);ctx.fill();ctx.strokeStyle='#112531';ctx.lineWidth=1;ctx.stroke();
      if(selected){ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.strokeStyle='#87e8d3';ctx.lineWidth=1.4;ctx.stroke();}
      if(!this.layers.labels&&!selected&&!this.layers.weather)continue;
      const name=this.layers.labels||selected?r.name:'';
      const temperature=this.layers.weather&&Number.isFinite(temp)?Math.round(temp)+'°':'';
      const text=[name,temperature].filter(Boolean).join(' ');
      if(!text)continue;
      ctx.font=(selected?'bold ':'')+(this.zoom>1.3?'11':'10')+'px "Segoe UI",Arial,sans-serif';ctx.textAlign='center';
      const tw=ctx.measureText(text).width+8;
      for(const dy of [-10,17,-22]){
        const box={x:x-tw/2,y:y+dy-10,w:tw,h:13};
        if(box.x<0||box.x+box.w>w||box.y<0||box.y+box.h>h||labelBoxes.some(b=>box.x<b.x+b.w&&box.x+box.w>b.x&&box.y<b.y+b.h&&box.y+box.h>b.y))continue;
        labelBoxes.push(box);ctx.fillStyle=selected?'#184f49ee':'#13272ddc';ctx.fillRect(box.x,box.y,box.w,box.h);ctx.fillStyle=selected?'#ceffed':'#d0e3e6';ctx.fillText(text,x,y+dy);break;
      }
    }
    this.onScale(Math.round(65*111.2/this.scale()/10)*10+' км');
  }
}

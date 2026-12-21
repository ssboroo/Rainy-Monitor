// Only operator-approved public traffic feeds. No device discovery, credentials or proxy.
export function publicHttps(value){
 try {
  const u=new URL(value);
  const h=u.hostname.toLowerCase();
  if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||!h.includes('.')||/^\d/.test(h)||h.includes(':')||/\.(local|internal|localhost|lan|home|test|invalid)$/.test(h))return null;
  return u;
 }catch{return null;}
}
export function approvedCameras(catalog){
 return (Array.isArray(catalog?.streams)?catalog.streams:[]).slice(0,40).flatMap(s=>{
  const u=publicHttps(s?.url);
  if(!u||!u.pathname.toLowerCase().endsWith('.m3u8')||s.approved!==true||typeof s.name!=='string'||!s.name.trim())return [];
  const extra=(Array.isArray(s.mediaOrigins)?s.mediaOrigins:[]).flatMap(v=>{const x=publicHttps(v);return x?[x.origin]:[];});
  return [{name:s.name.trim().slice(0,100),url:u.href,area:String(s.area??'Нийтийн зам').slice(0,100),origins:[...new Set([u.origin,...extra])]}];
 });
}

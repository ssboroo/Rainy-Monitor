import {regions} from '../public/regions.js';
import {sourceDefinitions,summarize} from './providers.js';
export function demoSnapshot(){
  const now=new Date(),stamp=now.toISOString();
  const weather=regions.map((r,i)=>({id:r.id,temperature:-10-(i*7%23),feelsLike:-15-(i*7%23),humidity:47+i%20,wind:3+i%22,gust:12+i%29,code:i%5===0?71:i%4,time:stamp,forecast:Array.from({length:5},(_,j)=>({date:new Date(now.getTime()+j*86400000).toISOString().slice(0,10),high:-6-(i*7%20)+j,low:-18-(i*7%20)+j,code:j%2?2:71}))}));
  const air={aqi:132,pm25:48,pm10:64,time:stamp,model:'Жишээ'};
  const earthquakes=[{id:'demo1',lon:96.4,lat:49.2,depth:12,magnitude:4.2,place:'Жишээ — Баруун бүс',time:stamp,url:null},{id:'demo2',lon:106.1,lat:45.1,depth:10,magnitude:3.1,place:'Жишээ — Төвийн бүс',time:new Date(now-86400000).toISOString(),url:null}];
  const news=['Цаг агаарын мэдээний жишээ','Эдийн засгийн мэдээллийн жишээ','Нийслэлийн хөгжлийн мэдээллийн жишээ','Технологийн мэдээний жишээ','Байгаль орчны мэдээллийн жишээ'].map((title,i)=>({id:'demo-news-'+i,title,source:'Жишээ өгөгдөл',time:new Date(now-i*5400000).toISOString(),category:['Байгаль орчин','Эдийн засаг','Нийгэм','Технологи','Байгаль орчин'][i],url:null}));
  return {mode:'demo',generatedAt:stamp,sources:Object.entries(sourceDefinitions).map(([key,s])=>({key,name:s.name,url:s.url,status:'demo',fetchedAt:null})),weather,air,earthquakes,news,fx:{date:stamp.slice(0,10),rates:[{code:'USD',value:3500,name:'АНУ-ын доллар'},{code:'EUR',value:3700,name:'Евро'},{code:'CNY',value:480,name:'БНХАУ-ын юань'}]},summary:summarize(weather,air,earthquakes,news)};
}

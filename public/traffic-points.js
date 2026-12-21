// Public neighbourhood reference points; not private addresses or device locations.
export const trafficPoints=[
 {id:'central',name:'Сүхбаатарын талбай орчим',lon:106.9176,lat:47.9188},
 {id:'west',name:'3, 4-р хороолол орчим',lon:106.8702,lat:47.9114},
 {id:'station',name:'Төмөр замын төв буудал орчим',lon:106.8847,lat:47.9081},
 {id:'east',name:'Офицеруудын ордон орчим',lon:106.9768,lat:47.9154},
 {id:'south',name:'Зайсан орчим',lon:106.9158,lat:47.8846},
 {id:'north',name:'Долоон буудал орчим',lon:106.9235,lat:47.9577},
];
export const getTrafficPoint=id=>trafficPoints.find(p=>p.id===id);
export const trafficPortal='https://www.ubtraffic.mn/';

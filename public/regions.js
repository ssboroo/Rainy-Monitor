// Province centres (approximate WGS84 coordinates); not polygon centroids.
export const regions = [
  { id:'MN-1', name:'Улаанбаатар', center:'Улаанбаатар', lat:47.9185, lon:106.917, group:'Нийслэл' },
  { id:'MN-073', name:'Архангай', center:'Цэцэрлэг', lat:47.475, lon:101.451, group:'Төв' },
  { id:'MN-071', name:'Баян-Өлгий', center:'Өлгий', lat:48.968, lon:89.968, group:'Баруун' },
  { id:'MN-069', name:'Баянхонгор', center:'Баянхонгор', lat:46.194, lon:100.718, group:'Төв' },
  { id:'MN-067', name:'Булган', center:'Булган', lat:48.811, lon:103.534, group:'Төв' },
  { id:'MN-065', name:'Говь-Алтай', center:'Алтай', lat:46.373, lon:96.258, group:'Баруун' },
  { id:'MN-064', name:'Говьсүмбэр', center:'Чойр', lat:46.361, lon:108.361, group:'Зүүн' },
  { id:'MN-037', name:'Дархан-Уул', center:'Дархан', lat:49.486, lon:105.922, group:'Төв' },
  { id:'MN-063', name:'Дорноговь', center:'Сайншанд', lat:44.892, lon:110.138, group:'Зүүн' },
  { id:'MN-061', name:'Дорнод', center:'Чойбалсан', lat:48.08, lon:114.536, group:'Зүүн' },
  { id:'MN-059', name:'Дундговь', center:'Мандалговь', lat:45.76, lon:106.27, group:'Төв' },
  { id:'MN-057', name:'Завхан', center:'Улиастай', lat:47.741, lon:96.844, group:'Баруун' },
  { id:'MN-035', name:'Орхон', center:'Эрдэнэт', lat:49.027, lon:104.044, group:'Төв' },
  { id:'MN-055', name:'Өвөрхангай', center:'Арвайхээр', lat:46.263, lon:102.777, group:'Төв' },
  { id:'MN-053', name:'Өмнөговь', center:'Даланзадгад', lat:43.57, lon:104.425, group:'Өмнөд' },
  { id:'MN-051', name:'Сүхбаатар', center:'Баруун-Урт', lat:46.68, lon:113.28, group:'Зүүн' },
  { id:'MN-049', name:'Сэлэнгэ', center:'Сүхбаатар', lat:50.236, lon:106.207, group:'Төв' },
  { id:'MN-047', name:'Төв', center:'Зуунмод', lat:47.706, lon:106.953, group:'Төв' },
  { id:'MN-046', name:'Увс', center:'Улаангом', lat:49.985, lon:92.071, group:'Баруун' },
  { id:'MN-043', name:'Ховд', center:'Ховд', lat:48.005, lon:91.641, group:'Баруун' },
  { id:'MN-041', name:'Хөвсгөл', center:'Мөрөн', lat:49.632, lon:100.162, group:'Төв' },
  { id:'MN-039', name:'Хэнтий', center:'Чингис', lat:47.319, lon:110.66, group:'Зүүн' },
];
export const getRegion = id => regions.find(r => r.id===id);
export function weatherLabel(code) {
  if (code == null) return 'Өгөгдөлгүй';
  if (code===0) return 'Цэлмэг';
  if (code<=3) return 'Үүлэрхэг';
  if (code<=48) return 'Манантай';
  if (code>=71 && code<=77 || code===85 || code===86) return 'Цастай';
  if (code>=95) return 'Аянгатай';
  return 'Хур тунадастай';
}

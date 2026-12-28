import {levelFor, terraces, terraceBase} from './terraces.js';
import { airportIslandId, civicIslandId } from './islands.js';
import { okinawaPlaces } from './okinawa-places.js';
import { villageHomeOpening, villagePlaces, villageRoom } from './village-layout.js';
import { campusEntrance } from './entrances.js';

export const places = [
  { id: 'campus', island: 'soochow', name: '東吳校園', type: '校園', local: [0, -1], size: [13, 8], color: '#aa694d', model: 'campus', intro: '從學程簡介、課程到公共實踐，找到開始學習人權的入口。', source: 'https://lass.artsoc.scu.edu.tw/subabout/2/10', interior: true },
  { id: 'school', island: 'learning-island', name: '共學學校', type: '教育', local: [-2.6, -3.45], size: [6.6, 4.3], color: '#e3a651', model: 'school', intro: '圍繞庭院的教室讓孩子能在課間走到戶外。居民會來上課、遊戲和練習表達意見。', interior: true },
  { id: 'hospital', island: 'care-island', name: '社區醫院', type: '健康', local: [-1, -3.5], size: [8, 4.7], color: '#73a6a4', model: 'hospital', intro: '屋頂設有緊急救護停機坪。地面入口以緩坡連接步道、休息座椅與共融公園。', interior: true },
  { id: 'market', island: 'mall-island', name: '島民夜市', type: '飲食', local: [-4.75, 3.55], size: [7.6, 5.0], color: '#bd7750', model: 'market', intro: '居民會來工作與用餐。沿商業與工作島的步道可前往台北 101 商場及共創辦公樓。', source: 'https://agron.tainan.gov.tw/', interior: true },
  { id: 'police', island: civicIslandId, name: '社區警察局', type: '公共安全', local: [-5.75, 2.7], size: [4.0, 3.15], color: '#6d89a1', model: 'police', intro: '居民巡邏、受理失物並協助物品回到失主身邊。可以觀察服務過程。', interior: true },
  { id: 'fire', island: civicIslandId, name: '社區消防局', type: '公共安全', local: [4.5, 3.1], size: [4.6, 3.1], color: '#c47e63', model: 'fire', intro: '把消防、救護及防災學習帶進日常。消防隊沿島上道路出勤，完成演練後回到值勤車庫。', interior: true },
  { id: 'park', island: 'care-island', name: '共融公園', type: '休憩', local: [2.5, 5.05], size: [4.4, 4.5], color: '#80b18a', model: 'park', intro: '樹蔭下的彩色音管和高低鼓面，讓坐著和站著的訪客都能參與。長椅前方留有通道。' },
  { id: 'court', island: 'learning-island', name: '友誼籃球場', type: '運動', local: [3.6, 4.25], size: [5, 3.2], color: '#85b6b9', model: 'court', intro: '面海的雙籃架球場。居民會練習運球、投籃或在場邊休息。' },
  { id: 'garden', island: 'leisure-island', name: '樹蔭閱讀園', type: '休憩', local: [3.5, -1.8], size: [4.6, 3.2], color: '#a6b77a', model: 'park', intro: '弧頂書廊前有三張閱讀椅，夜晚簷下亮起暖燈。沿步道走，可以到達山徑觀景台。' },
  { id: 'lookout', island: 'leisure-island', name: '山徑觀景台', type: '地景', local: [2.4, 5.6], size: [3.1, 2.5], color: '#ba865d', model: 'lookout', intro: '從西側斜坡或正面短階登上木台，青綠的屋簷下有張面海長椅。望遠鏡旁留了一段低欄，可以看海岸和鐵道。' },
  { id: 'airport', island: airportIslandId, name: '遷徙共融候機室', type: '飛行', local: [-2.3, 4.65], size: [5, 2.2], color: '#859799', model: 'airport', intro: '從這裡搭乘小飛機前往潮港海外島。候機座位與跑道之間有清楚的動線。', interior: true },
  { id: 'villa', island: 'housing-services-island', name: '晨光住宅大樓', type: '居住', local: [-4.4, -2.6], size: [4.6, 4.1], color: '#c9977a', model: 'housing', intro: '三層樓共有 15 間獨立套房。選擇住戶，就能看看窗邊書桌和興趣展示櫃。', interior: true, floors: 3 },
  { id: 'tower', island: 'mall-island', name: '台北 101 商場', type: '商場', local: [0.7, -4.25], size: [8, 6], color: '#80a6a0', model: 'tower', intro: '居民可在商場買餐飲、書籍與生活用品，或使用島幣購買觀景體驗。', source: 'https://www.taipei-101.com.tw/', interior: true, floors: 5 },
  { id: 'harbor', island: 'harbor-island', name: '海灣漁港島', type: '港口', local: [0, -.4], size: [3.6, 2.2], color: '#89b59d', model: 'harbor', intro: '棧橋和碼頭連到漁港與渡輪航線，也提醒人們島上的交流始於一次跨海旅行。' },
  { id: 'wheel', island: 'leisure-island', name: '海風摩天輪', type: '休憩', local: [-5.25, -3.55], size: [3, 3], color: '#efba6b', model: 'wheel', intro: '居民走到登乘處、坐進車廂，繞行一圈後再回到島面。' },
  { id: 'beach', island: 'beach-island', name: '人權海灘', type: '水上活動', local: [.4, 0], size: [6.1, 4.3], color: '#dbc68e', model: 'beach', intro: '由步橋走到沙岸，從緩坡下到分開的游泳區和小艇水道。' },
  { id: 'office', island: 'mall-island', name: '海灣共創辦公樓', type: '工作', local: [6.8, 4.45], size: [4.6, 3.4], color: '#7b9a8f', model: 'office', intro: '共創團隊在綠屋頂下的辦公區工作。訪客可查看室內座席與辦公桌。', interior: true },
  { id: 'villa-east', island: 'housing-services-island', name: '海風住宅大樓', type: '居住', local: [4.1, 2.65], size: [4.6, 3.7], color: '#91a698', model: 'housing', intro: '15 位居民各有一間獨立套房。選擇住戶，可以看到各自的休憩角落、餐廚和床邊收藏。', interior: true, floors: 3 },
  { id: 'plaza', island: 'plaza', name: '想法廣場', type: '交流', local: [0, 0], size: [7, 5], color: '#a4c1a2', model: 'plaza', intro: '從學程後方的棧橋搭黃色小鴨船。旅人可以在廣場提出問題，也可以回應其他人留下的想法。' },
  ...okinawaPlaces,
  ...villagePlaces
];

export const placesById = new Map(places.map(place => [place.id, place]));

export function buildingAccess(place, floor = 0) {
  const access=streetAccess(place,floor);
  const rise=levelFor(place.id);
  if (!rise) return access;
  const t=terraces[place.id];
  const delta=terraceBase+rise-access.lobby[1];
  for(const key of ['lift','lobby','room']){
    const [x,y,z]=access[key];
    access[key]=[x,y+delta,z];
  }
  access.door=[t.x,terraceBase+rise,t.door];
  if (t.lobbyZ !== undefined) access.lobby=[t.x,terraceBase+rise,t.lobbyZ];
  return access;
}

// Stable street graph for the shared commute clock. Entrance paths are
// resolved separately so a ramp and stairs can use the same street node.
export function streetAccess(place, floor = 0) {
  const [x, z] = place.local;
  const [width, depth] = place.size;
  if (place.id === 'beach') return { door: [x, 1.65, 1.05] };
  const ground = 1.63;
  const y = ground + floor * 1.62;
  if (place.model === 'village-home') {
    const front = z + depth / 2;
    const base = villageHomeOpening.floor;
    const room = villageRoom(place, 2);
    return { approach: [x, 1.70, front + .83], door: [x, base, front + .29], lobby: [x, base, z + room.hallZ],
      room: [x + room.x, base, z + room.z] };
  }
  if (place.model.startsWith('village-')) {
    return { door: [x, y, z + depth / 2 + .29], lobby: [x, y, z + depth * .25],
      lift: [x, y, z + depth * .10], room: [x + width * .24, y, z - depth * .25] };
  }
  if (place.id === 'campus') {
    return { ...campusEntrance, lobby: [x, ground, z + depth * .24], lift: [x, y, z + depth * .04],
      room: [x + width * .23, y, z + depth * .04] };
  }
  return {
    door: [x - width * .30, ground, z + depth / 2 + .24],
    lobby: [x - width * .30, ground, z + (place.model === 'housing' ? .70 : depth * .24)],
    lift: place.model === 'housing' ? [x + width * .34, y, z + 1.28] : [x - width * .30, y, z + depth * .04],
    room: [x + width * .23, y, z + depth * .04]
  };
}

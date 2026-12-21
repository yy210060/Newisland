import { village } from './islands.js';

const reference = 'https://visitokinawajapan.com/destinations/yaeyama-islands/taketomi-island/';
const homes = [
  ['朝光宅', -8.2, -6.4, 4.35, 3.6], ['石榴宅', -3.0, -7.5, 4.15, 3.8],
  ['福木宅', 2.15, -8.15, 4.4, 3.7], ['紅花宅', 7.5, -6.35, 4.55, 3.7],
  ['長巷宅', -7.5, -.9, 4.1, 3.35], ['石井宅', -2.1, -.7, 4.45, 3.45],
  ['月見宅', 3.5, -1.0, 4.15, 3.62], ['青雨宅', 8.9, -.3, 4.3, 3.13],
  ['南風宅', -2.5, 5.4, 4.55, 3.5], ['夕潮宅', 3.0, 5.5, 4.3, 3.55]
];
export const villageHomes = homes.map(([name, x, z, w, d], index) => ({
  id: 'red-tile-home-' + (index + 1), island: village.id, type: '村莊住宅', name,
  local: [x, z], size: [w, d], model: 'village-home', interior: true, rooms: 2,
  color: ['#c57b57', '#bc7154', '#b97d64', '#cc8c65'][index % 4],
  intro: '白砂巷旁的紅瓦民宅。兩間臥室分別提供一位居民使用，庭前有石牆、木門和植栽。', source: reference
}));

export const villagePlaces = [...villageHomes,
  { id: 'village-store', name: '紅瓦村店', local: [-7.65, 4.7], size: [4.02, 3.15], model: 'village-store', type: '採買', color: '#b97952',
    interior: true, intro: '從白砂巷走進村店，可以看到居民備餐、採買結帳，或在茶桌旁歇腳。' },
  { id: 'village-hall', name: '福木公民館', local: [8.35, 4.95], size: [4.6, 3.4], model: 'village-hall', type: '公共活動', color: '#b0895d',
    intro: '村內舉辦讀書會、手作課和社區討論的場所。' },
  { id: 'village-workshop', name: '紅瓦村修車棚', local: [-11.55, -.25], size: [2.2, 1.9], model: 'village-workshop', type: '工作', color: '#859075',
    intro: '村民沿著巷道推車到這裡維護自行車和整理工具。' },
  { id: 'village-garden', name: '村民共用菜圃', local: [2.4, -12.0], size: [4.1, 2.35], model: 'village-garden', type: '休憩', color: '#88a078',
    intro: '由居民共用的菜圃，低矮畦間保留散步和照料作物的空間。' }
].map(place => ({ ...place, island: village.id, source: reference }));

export const villageHomeOpening = { width: 1.10, height: 1.85, floor: 1.63 };

// Store fixtures use local X and Z, shared by the artwork and the residents' stops.
export const villageShopPlan = {
  opening: { ...villageHomeOpening, width: 1.18 },
  goods: { x: -1.05, z: -1.26, width: 1.64, depth: .29 },
  register: { x: 1.16, z: -.56, width: 1.26, depth: .28 },
  prep: { x: 1.17, z: 1.21, width: 1.25, depth: .32 },
  tea: { x: -1.32, z: .22, width: .94, depth: .32 },
  stools: [[-1.55, .73], [-.91, .73]]
};

export function villageRoom(place, room) {
  const [width, depth] = place.size;
  const side = room === 1 ? -1 : 1;
  const x = side * width * .24;
  const bedDepth = 1.68;
  const bedZ = -depth / 2 + .095 + bedDepth / 2;
  return {
    x, z: bedZ, bedDepth, hallZ: depth * .21, bedsideZ: bedZ + bedDepth / 2 + .38,
    sleepZ: bedZ + bedDepth / 2 - .015,
    dresserX: x - side * .48, dresserZ: -depth * .27
  };
}

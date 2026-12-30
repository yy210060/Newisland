import { memorialId } from './memorial.js';

// The archipelago and its transport alignments share the same plan.
// Building sizes and pedestrian widths stay in local scene units.
export const planScale = 1.15;
const extraLand = {
  soochow:30, gender:15, justice:35, migration:30, disability:10, children:15,
  expression:20, labor:20, indigenous:15, housing:30, environment:20, plaza:25,
  'care-island':25, 'learning-island':30, 'leisure-island':30, 'civic-services-island':25,
  'mall-island':35, 'housing-services-island':50, 'beach-island':35, 'harbor-island':60,
  okinawa:25, 'red-tile-village':30
};
// Added surface area (not radius). Keep the channel between Migration and
// the fishing quay, the memorial and the distant mountains untouched.
const expansion = {
  soochow:8,gender:5,justice:5,disability:7,children:10,expression:5,
  labor:5,indigenous:5,housing:5,environment:5,plaza:5,
  'mall-island':15,'care-island':10,'learning-island':10,'red-tile-village':5
};
function site(land) {
  const north = ["okinawa","red-tile-village"].includes(land.id) ? -14 : land.id==='environment' ? -1.8 : 0;
  const center = ['soochow','okinawa','red-tile-village'].includes(land.id) ? 1 : planScale;
  // Keep the outport clear of the channel as the fishing apron grows.
  const east=land.id==='harbor-island'?1.7:0;
  // The 101 crossing and school bus connections are fixed to the original
  // boulevard axis. Give its widened pavement a deeper seaward verge.
  const axisRadius=land.radius*Math.sqrt(1+(extraLand[land.id]??0)/100);
  return {...land, ...(['mall-island','learning-island'].includes(land.id)?{ringRadius:axisRadius}:{}),x:land.x*center+east,z:land.z*center+north,
    radius:axisRadius*Math.sqrt(1+(expansion[land.id]??0)/100)};
}

export const regularIslands = [
  { id: 'soochow', name: '東吳人權學程', category: '學程主島', symbol: '學', color: '#efc176', biome: 'campus', x: 1, z: -1, radius: 15.2, along: .94, seed: 8, labelX: .3, labelZ: 5, summary: '從人權教育、研究到公共實踐，認識東吳的人權學習路徑。' },
  { id: 'gender', name: '性別平等島', category: '性別・家庭・平等', symbol: '性', color: '#d7a6cc', biome: 'gender', x: -22, z: -24, radius: 10.2, along: .94, seed: 29, labelX: -2, labelZ: 2, summary: '認識平等與免於性別歧視的權利，從生活中的刻板印象開始。' },
  { id: 'justice', name: '司法正義島', category: '公平審判・尊嚴・救濟', symbol: '法', color: '#c0b9db', biome: 'justice', x: 23, z: -32, radius: 10.5, along: .88, seed: 62, labelZ: 1.6, summary: '誰能聽見被告、被害人與家屬的聲音？從程序正義認識司法。' },
  { id: 'migration', name: '遷徙共融島', category: '移民・移工・語言', symbol: '遷', color: '#91cabc', biome: 'harbor', x: 8, z: -56, radius: 10.4, along: .91, seed: 95, labelZ: 2, summary: '跨越邊界後，人仍然有權安全工作、與家人相聚、參與社會。' },
  { id: 'disability', name: '障礙平權島', category: '無障礙・自主・參與', symbol: '共', color: '#99bee1', biome: 'access', x: -28, z: 1, radius: 10.2, along: .94, seed: 42, labelX: -2, labelZ: 3, summary: '障礙也來自空間、制度與態度。從設計開始，讓更多人自主參與。' },
  { id: 'children', name: '兒童權利島', category: '表意・遊戲・成長', symbol: '童', color: '#e8c575', biome: 'childhood', x: -21, z: 26, radius: 9.6, along: 1.05, seed: 104, labelX: -1, labelZ: 4, summary: '孩子有權玩耍、學習、受到保護，也有權表達和影響與自己有關的決定。' },
  { id: 'expression', name: '言論自由島', category: '表達・創作・集會', symbol: '言', color: '#e29d88', biome: 'voice', x: 32, z: -.8, radius: 10.8, along: .89, seed: 73, labelZ: 3, summary: '每個人都有表達意見和接收資訊的權利，也需要理解自由的界線。' },
  { id: 'labor', name: '勞動尊嚴島', category: '工時・安全・團結', symbol: '勞', color: '#e5b08b', biome: 'labor', x: -22, z: 51, radius: 10.4, along: .94, seed: 35, labelZ: 1, summary: '好的工作要能維持生活、保障安全，也要讓勞工集體表達意見。' },
  { id: 'indigenous', name: '原民土地島', category: '原住民族・文化・土地', symbol: '原', color: '#ddab91', biome: 'indigenous', x: 12, z: 44, radius: 10.8, along: .98, seed: 109, labelZ: 3.5, summary: '土地連著族群的語言、記憶與生活。規劃土地時，原住民族有權作主。' },
  { id: 'housing', name: '居住權利島', category: '適足居住・城市・安定', symbol: '居', color: '#e8a894', biome: 'housing', x: 16, z: 21, radius: 10.3, along: .82, seed: 19, labelZ: 3, summary: '安穩的家需要可負擔、安全、有基本服務，並能與社區保持連結。' },
  { id: 'environment', name: '環境正義島', category: '健康環境・氣候・世代', symbol: '森', color: '#aed094', biome: 'environment', x: -5, z: 72, radius: 10.1, along: .99, seed: 84, labelZ: 2, summary: '理解污染和氣候風險如何影響不同群體，一起找到更公平的做法。' }
].map(site);

export const memorialIsland = site({
  id: memorialId, name: '轉型正義島', category: '歷史記憶・政治檔案・權利回復', symbol: '憶',
  color: '#b9c6bd', biome: 'memorial', x: 37, z: -19.5, radius: 6.5, along: .94, seed: 94, labelZ: 2.4,
  summary: '從二二八與白色恐怖的史料理解政治迫害、追尋真相和權利回復。'
});
export const islands = [...regularIslands, memorialIsland];

export const inset = site({ id: 'plaza', name: '想法廣場', category: '群島公共交流', symbol: '想', color: '#f4c37d',
  x: -55, z: -42, radius: 12.7, along: .84, seed: 17, biome: 'plaza', labelZ: 2 });
export const mainMapIslands = [...islands, inset];

export const civicIslandId = 'civic-services-island';
export const airportIslandId = 'airport-island';

export const dailyIslands = [
  { id: airportIslandId, name: '遷徙共融候機島', x: -40, z: -72, radius: 13.7, along: .82, biome: 'harbor-outpost', seed: 114 },
  { id: 'care-island', name: '醫療與共融島', x: -71, z: 1, radius: 13.6, along: .94, biome: 'access', seed: 72 },
  { id: 'learning-island', name: '教育與運動島', x: -68, z: 48, radius: 13.7, along: .93, biome: 'childhood', seed: 55 },
  { id: 'leisure-island', name: '休閒島', x: -45, z: 84, radius: 13.4, along: .92, biome: 'environment', seed: 51 },
  { id: civicIslandId, name: '公共安全島', x: 66, z: -61, radius: 14.2, along: .94, biome: 'justice', seed: 62 },
  { id: 'mall-island', name: '101 商業與工作島', x: 75, z: -9, radius: 15.8, along: .94, biome: 'labor', seed: 91 },
  { id: 'housing-services-island', name: '居民住宅島', x: 69, z: 43, radius: 13.6, along: .94, biome: 'housing', seed: 118 },
  { id: 'beach-island', name: '人權海灘', x: -5, z: 99, radius: 6.6, along: .86, biome: 'beach', seed: 44 },
  { id: 'harbor-island', name: '海灣漁港島', x: 22, z: -51, radius: 3.55, along: 1.04, biome: 'harbor-outpost', seed: 115 }
].map(site);

export const districtLinks = [
  ['migration', airportIslandId],
  ['disability', 'care-island'],
  ['children', 'learning-island'],
  ['labor', 'leisure-island'],
  ['justice', civicIslandId],
  ['expression', 'mall-island'],
  ['housing', 'housing-services-island'],
  ['environment', 'beach-island']
];

export const villageLink = ['okinawa', 'red-tile-village'];
export const dailyLinks = [['migration', 'harbor-island'], ...districtLinks, villageLink];

export const ranges = [
  { x: -113, z: -66, radius: 23, along: 1.65, seed: 48, biome: 'mountain', profile: 'qixing', peak: 16, height: 1 },
  { x: 112, z: -54, radius: 18, along: 1.35, seed: 59, biome: 'mountain', profile: 'shamao', peak: 12, height: 1 },
  { x: -114, z: 52, radius: 19, along: 1.45, seed: 67, biome: 'mountain', profile: 'hehuan', peak: 11, height: 1 },
  { x: 109, z: 80, radius: 19, along: 1.47, seed: 56, biome: 'mountain', profile: 'tashan', peak: 13, height: 1 }
].map(site);

export const links = [
  ['migration', 'gender', '身分與性別交織的歧視'],
  ['migration', 'justice', '通譯與取得法律協助'],
  ['gender', 'disability', '交織處境與平等參與'],
  ['gender', 'soochow', '平等權的課堂與田野'],
  ['justice', 'soochow', '程序正義與人權學習'],
  ['justice', memorialId, '軍事審判與司法不法平復'],
  [memorialId, 'expression', '政治檔案與出版自由'],
  ['justice', 'expression', '公共討論與司法救濟'],
  ['disability', 'soochow', '校園中的合理調整'],
  ['disability', 'children', '融合教育與遊戲權'],
  ['soochow', 'housing', '用社區調查理解居住'],
  ['soochow', 'expression', '校園言論與公共空間'],
  ['soochow', 'children', '不受排除的學習環境'],
  ['children', 'labor', '照顧工作和兒童的生活'],
  ['housing', 'indigenous', '安居、遷移與文化地景'],
  ['labor', 'environment', '災害、職業安全與轉型'],
  ['indigenous', 'environment', '土地治理與世代正義'],
  ['housing', 'expression', '居住者參與地方決策']
];

export const islandById = new Map(islands.map(island => [island.id, island]));

export function topicName(island, chapters = false) {
  return chapters ? island?.name.replace(/島$/, '篇') : island?.name;
}

export const okinawa = site({ id: 'okinawa', name: '潮港海外島', x: 44, z: -166, radius: 31, along: .97, biome: 'okinawa', seed: 52 });

export const village = site({ id: 'red-tile-village', name: '紅瓦村島', x: 96, z: -205, radius: 17, along: .93, biome: 'village', seed: 162 });
export const overseasIslands = [okinawa, village];

export const groundById = new Map([...mainMapIslands, ...dailyIslands, ...overseasIslands].map(island => [island.id, island]));

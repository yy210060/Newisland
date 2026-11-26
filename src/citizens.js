import { villageHomes } from './village-layout.js';
import { civicIslandId, regularIslands } from './islands.js';
import { memorialId, memorialSources } from './memorial.js';

const people = [
  ['露絲・拜德・金斯伯格', '美國聯邦最高法院大法官', 'gender', '透過法律工作與司法促進性別平等。', 'https://www.womenshistory.org/education-resources/biographies/ruth-bader-ginsburg'],
  ['哈維・米爾克', '美國地方議員', 'gender', '關注同志社群在地方政治與公共生活中的代表性。', 'https://milkfoundation.org/about/harvey-milk-biography/'],
  ['納爾遜・曼德拉', '南非反種族隔離運動者', 'justice', '參與終結南非種族隔離與建立民主制度的歷程。', 'https://www.nobelprize.org/prizes/peace/1993/mandela/facts/'],
  ['戴斯蒙・屠圖', '南非人權倡議者', 'justice', '以非暴力方式反對種族隔離，並參與南非的真相與和解工作。', 'https://www.nobelprize.org/prizes/peace/1984/tutu/facts/'],
  ['弗里喬夫・南森', '難民救援工作者', 'migration', '協調戰後難民救援，與無國籍者旅行文件的發展有關。', 'https://www.nobelprize.org/prizes/peace/1922/nansen/facts/'],
  ['尤絲拉・馬爾迪尼', '游泳選手與難民倡議者', 'migration', '以運動生涯與公開倡議，讓難民的處境被更多人了解。', 'https://www.unhcr.org/about-unhcr/our-partners/prominent-supporters/goodwill-ambassadors/yusra-mardini'],
  ['茱蒂・休曼', '身心障礙權利倡議者', 'disability', '投入無障礙、反歧視和障礙者自主生活運動。', 'https://www.nps.gov/people/judy-heumann.htm'],
  ['艾德・羅伯茲', '自主生活運動者', 'disability', '推動障礙者在社區主導自己的生活及參與教育。', 'https://home.nps.gov/people/ed-roberts.htm'],
  ['馬拉拉・尤沙夫賽', '教育權倡議者', 'children', '持續倡議所有女孩都能安全、平等地接受教育。', 'https://www.nobelprize.org/prizes/peace/2014/yousafzai/facts/'],
  ['凱拉許・薩蒂亞爾蒂', '兒童權利倡議者', 'children', '致力改善童工處境，促進兒童受教育的機會。', 'https://www.nobelprize.org/prizes/peace/2014/satyarthi/facts/'],
  ['劉曉波', '作家與人權倡議者', 'expression', '以寫作與公民倡議關注表達自由、民主和人權。', 'https://www.nobelprize.org/prizes/peace/2010/xiaobo/facts/'],
  ['納爾吉斯・穆罕默迪', '伊朗人權倡議者', 'expression', '公開倡議婦女權利和人權，也關注獄中人員的處境。', 'https://www.nobelprize.org/prizes/peace/2023/mohammadi/facts/'],
  ['塞薩爾・查維斯', '美國農工組織者', 'labor', '與農場勞工共同組織，爭取更好的工資及工作條件。', 'https://www.nps.gov/cech/learn/historyculture/index.htm'],
  ['法蘭西絲・柏金斯', '美國勞工政策工作者', 'labor', '參與推進勞動條件改善與社會保障立法。', 'https://www.nps.gov/people/frances-perkins.htm'],
  ['里戈韋塔・曼楚', '馬雅原住民族權利倡議者', 'indigenous', '透過國際倡議讓瓜地馬拉原住民族的處境受到關注。', 'https://www.nobelprize.org/prizes/peace/1992/tum/facts/'],
  ['內蒙特・奈恩基莫', '瓦奧拉尼族環境倡議者', 'indigenous', '與社群共同倡議保護亞馬遜雨林與原住民族土地。', 'https://www.goldmanprize.org/recipient/nemonte-nenquimo/'],
  ['珍・雅各', '作家與城市倡議者', 'housing', '從街區生活出發，討論都市規劃與居民參與。', 'https://resource.rockarch.org/story/philanthropy-20th-century-urban-design-jane-jacobs-lincoln-center/'],
  ['珍・亞當斯', '社區工作者', 'housing', '以社區工作回應都市中的貧困、教育及移民生活需求。', 'https://www.nobelprize.org/prizes/peace/1931/addams/facts/'],
  ['旺加里・馬塔伊', '環境與民主倡議者', 'environment', '把植樹、女性參與和環境保護帶入社區行動。', 'https://www.nobelprize.org/prizes/peace/2004/maathai/facts/'],
  ['瑞秋・卡森', '作家與海洋生物學者', 'environment', '以科學寫作促進社會對農藥使用及生態風險的討論。', 'https://www.nps.gov/people/rachel-carson.htm'],
  ['祁家威', '台灣婚姻平權倡議者', 'gender', '長期倡議婚姻平權及愛滋感染者權益，曾獲總統文化獎社會改革獎。', 'https://www.president.gov.tw/News/21796'],
  ['鄭南榕', '台灣雜誌出版者', 'expression', '透過雜誌出版與公共倡議推動言論自由。', 'https://www.cy.gov.tw/News_Content.aspx?n=794&s=29724'],
  ['呂秀蓮', '台灣女性運動倡議者', 'gender', '以新女性主義及公共參與推動性別平等，曾任中華民國副總統。', 'https://women.nmth.gov.tw/?p=19340'],
  ['黃默', '台灣人權教育工作者', 'soochow', '關注人權思想、教育與公共倡議，曾於東吳大學任教。', 'https://web-ch.scu.edu.tw/index.php/human/teacher_resume/14971/2071'],
  ['舒米恩・魯碧', '阿美族音樂人', 'indigenous', '把阿美族母語帶進當代音樂創作，曾獲總統文化獎青年創意獎。', 'https://www.president.gov.tw/NEWS/21797'],
  ['陳菊', '台灣民主與人權工作者', 'soochow', '曾參與台灣民主運動，並投入勞動及人權制度工作。', 'https://nhrc.cy.gov.tw/News_Content.aspx?n=9838&s=6281']
];

export const representatives = people.map(([name, role, island, bio, source], index) => ({
  id: `figure-${index + 1}`, name, role, island, bio, source, kind: 'representative',
  usesWheelchair: index === 6 || index === 7,
  outfit: ['ocean', 'clay', 'moss', 'plum', 'ochre'][index % 5]
}));
representatives.push({
  id: 'figure-27', name: '雷震', role: '《自由中國》發行人', island: memorialId, kind: 'representative', staticExhibit: true,
  bio: '參與創辦《自由中國》，透過出版與組黨倡議推動民主。戒嚴時期遭軍事審判，案件後來列入司法不法平復公告。',
  source: memorialSources.leiCollection[1], outfit: 'moss'
});

export const outfits = {
  ocean: { name: '海霧藍', color: '#6d969c' },
  clay: { name: '磚瓦紅', color: '#b77c69' },
  moss: { name: '林地綠', color: '#6d8d61' },
  plum: { name: '淡梅紫', color: '#9a81a5' },
  ochre: { name: '暖砂黃', color: '#cea25e' }
};

const residentNames = ['小滿', '立夏', '青禾', '望山', '澄海', '靜潮', '夏木', '明汐', '望舒', '雨聲', '晴舟', '稚霧', '杉影', '小石', '碧灣', '晨露', '森竹', '藍岬', '北亭', '木荷', '雪帆', '向陽', '沐橋', '夕禾', '春雨', '秋岬', '敏樹', '浮島', '蓮池', '朗晴'];
const jobs = [
  { name: '共學學校助教', at: 'school', wage: 34 },
  { name: '醫院服務員', at: 'hospital', wage: 37 },
  { name: '夜市攤位助手', at: 'market', wage: 30 },
  { name: '商場書店店員', at: 'tower', wage: 38 },
  { name: '港灣接駁員', at: 'harbor', wage: 35 },
  { name: '校園活動助理', at: 'campus', wage: 32 },
  { name: '消防局行政志工', at: 'fire', wage: 33 }
];
const hobbies = [
  ['park', '公園聊天'], ['court', '投籃'], ['garden', '坐下閱讀'], ['wheel', '乘坐摩天輪'],
  ['lookout', '山徑健行'], ['school', '參與課程'], ['hospital', '就醫與候診'],
  ['market', '在夜市用餐'], ['fire', '參與防災演練'], ['beach', '游泳'], ['beach', '划小艇'], ['harbor', '整理漁獲'], ['airport', '候機休息']
];
export const originalResidents = residentNames.map((name, i) => {
  const former = jobs[(i * 3 + Math.floor(i / 9)) % jobs.length];
  const job = i % 7 === 6 ? { name: '海灣辦公樓共創員', at: 'office', wage: former.wage } : former;
  const [hobby, interest] = hobbies[(i * 5) % hobbies.length];
  return {
    id: `resident-${String(i + 1).padStart(2, '0')}`, name, kind: 'resident', role: '普通居民',
    island: regularIslands[(i * 3) % regularIslands.length].id, job, hobby, interest,
    home: i < 15 ? 'villa' : 'villa-east', floor: Math.floor(i % 15 / 5), room: i % 5 + 1, balance: 120,
    outfit: Object.keys(outfits)[i % 5], usesWheelchair: i % 8 === 6
  };
});
const villageNames = ['春奈', '結斗', '汐音', '拓海', '里帆', '晴希', '和葉', '夕真', '夏澄', '琴葉',
  '燈里', '海都', '美咲', '奏介', '小晴', '海鈴', '朝陽', '紗月', '直樹', '唯花'];
const villageJobs = [
  ['村店店員', 'village-store', 32], ['公民館管理員', 'village-hall', 36],
  ['自行車修理員', 'village-workshop', 38], ['菜圃照料員', 'village-garden', 30],
  ['村店備餐員', 'village-store', 34]
];
const villageHobbies = [['village-garden', '照料菜圃'], ['village-hall', '參加讀書會'],
  ['village-workshop', '整理自行車'], ['village-store', '在村店喝茶']];
export const villageResidents = villageNames.map((name, i) => {
  const home = villageHomes[Math.floor(i / 2)];
  const [jobName, at, wage] = villageJobs[i % villageJobs.length];
  const [hobby, interest] = villageHobbies[(i * 3 + 1) % villageHobbies.length];
  return { id: 'resident-' + (i + 31), name, kind: 'resident', role: '紅瓦村居民', island: home.island,
    job: { name: jobName, at, wage }, shop: 'village-store', hobby, interest, home: home.id,
    floor: 0, room: i % 2 + 1, balance: 120, outfit: Object.keys(outfits)[(i * 3 + 2) % 5],
    usesWheelchair: i === 14 };
});
export const residents = [...originalResidents, ...villageResidents];

export const servicePeople = [
  { id: 'service-police', name: '芷安', kind: 'service', facility: 'police', island: civicIslandId, role: '社區警員', outfit: 'ocean', bio: '在公共安全島巡邏、受理失物並協助民眾。' },
  { id: 'service-fire', name: '志澤', kind: 'service', facility: 'fire', island: civicIslandId, role: '社區消防員', outfit: 'clay', bio: '在值勤車庫檢查裝備，駕車到島上演練區後返隊。' }
];
export const residentsById = new Map(residents.map(resident => [resident.id, resident]));
export const figuresById = new Map(representatives.map(figure => [figure.id, figure]));
const animalNames = ['海鹽', '橘子', '米糰', '松子', '小棗', '栗殼', '海苔', '青柚', '南風', '松露', '糖霜', '薄荷'];
export const animals = animalNames.map((name, index) => ({
  id: `pet-${index + 1}`, name, kind: index % 2 ? 'dog' : 'cat', island: regularIslands[(index + 1) % regularIslands.length].id,
  color: ['#b58059', '#d8c5a0', '#898984', '#bc9e7c', '#b5a987', '#82684f'][index % 6]
}));
export const animalsById = new Map(animals.map(animal => [animal.id, animal]));

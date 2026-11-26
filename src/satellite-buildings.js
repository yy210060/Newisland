// One landmark for each existing learning node, in reading order.
export const satellitesByIsland = {
  soochow: [['學程接待館', 'hall'], ['課程諮詢室', 'office'], ['人權研究館', 'archive'], ['公共實踐工作室', 'studio']],
  gender: [['婚姻登記所', 'office'], ['學生自治會館', 'forum'], ['平權展館', 'gallery'], ['表單設計工作室', 'studio']],
  justice: [['判決檔案館', 'archive'], ['證據查核室', 'workshop'], ['審判法庭', 'hall'], ['班級聽證教室', 'classroom']],
  migration: [['家事勞動展館', 'gallery'], ['多語診所', 'clinic'], ['移民服務站', 'office'], ['指引設計工作室', 'studio']],
  disability: [['公約展館', 'archive'], ['社團教室', 'ramp'], ['輔具調整中心', 'workshop'], ['無障礙勘查站', 'lookout']],
  children: [['兒童權利展館', 'gallery'], ['遊戲場規劃亭', 'pavilion'], ['兒童議事館', 'forum'], ['諮詢教室', 'classroom']],
  expression: [['公共檔案館', 'archive'], ['校園新聞室', 'studio'], ['媒體教育館', 'gallery'], ['公共論壇會館', 'forum']],
  labor: [['職安展館', 'archive'], ['外送員休息站', 'pavilion'], ['工會會館', 'hall'], ['風險勘查工作室', 'workshop']],
  indigenous: [['原住民族權利展館', 'gallery'], ['步道諮詢站', 'pavilion'], ['部落議事所', 'forum'], ['社群規劃工作室', 'studio']],
  housing: [['居住權展館', 'gallery'], ['租屋通勤諮詢站', 'office'], ['適足住宅示範館', 'house'], ['看屋比較工作室', 'studio']],
  environment: [['環境權展館', 'gallery'], ['遮蔭休憩亭', 'pavilion'], ['環境資訊站', 'office'], ['校園熱觀測站', 'lookout']]
};

const types = {
  hall: [2.72, 1.76, 1.62, 'stone', 'flat'],
  office: [2.34, 1.62, 1.43, 'concrete', 'flat'],
  archive: [2.64, 1.83, 1.55, 'brick', 'flat'],
  studio: [2.25, 1.51, 1.78, 'timber', 'gable'],
  forum: [2.78, 1.66, 1.76, 'timber', 'gable'],
  gallery: [2.68, 1.57, 1.68, 'concrete', 'flat'],
  workshop: [2.54, 1.35, 1.70, 'brick', 'gable'],
  classroom: [2.76, 1.42, 1.53, 'brick', 'gable'],
  clinic: [2.58, 1.56, 1.57, 'concrete', 'flat'],
  ramp: [2.16, 1.46, 1.52, 'brick', 'gable'],
  pavilion: [2.52, 1.31, 1.76, 'timber', 'gable'],
  lookout: [1.78, 1.89, 1.42, 'timber', 'flat'],
  house: [2.45, 1.49, 1.80, 'brick', 'gable']
};

const pigments = ['#a96d58', '#a7a78f', '#b18975', '#b6a182', '#929fa9', '#b9a66c', '#a58b9f', '#ad816c',
  '#a08571', '#8da699', '#94a98d'];
const forest = ['#71956b', '#63978c', '#698c65', '#86a668'];

export function satelliteBuilding(k, island, node) {
  const [, type] = satellitesByIsland[island][node];
  const [w, h, d, wall, roof] = types[type];
  const tone = pigments[Object.keys(satellitesByIsland).indexOf(island)];
  const roofPaint = ['#715e51', '#878f80', '#657f7a', '#846b5d'][node];
  const base = 1.65, facade = d / 2, solid = type !== 'pavilion';
  k.part('masonry', 0, base + .06, 0, w + .13, .16, d + .16, '#d8c4a4', 0, 0, 'stone');
  if (solid) k.part('masonry', 0, base + h / 2, 0, w, h, d, tone, 0, 0, wall);
  else k.part('box', 0, base + h * .49, -facade, w, h, .13, tone, 0, 0, 'timber');
  const roofHeight = roof === 'gable' ? .66 : .18;
  k.part(roof === 'gable' ? 'roof' : 'masonry', 0, base + h + roofHeight / 2, 0,
    w + .38, roofHeight, d + .35, roofPaint, 0, 0, 'roof');
  k.part('box', 0, base + h + .063, facade + .10, w + .36, .078, .12, '#b7a18a', 0, 0, 'timber');
  if (solid) {
    const doorWidth = type === 'workshop' ? .82 : .56;
    k.part('box', 0, base + .48, facade + .04, doorWidth, .94, .08, '#685d51', 0, 0, 'timber');
    k.part('box', .01, base + .58, facade + .09, doorWidth * .67, .36, .021, '#42666f', 0, 0, 'glass');
    for (const side of [-1, 1]) {
      const x = side * w * .29;
      k.part('masonry', x, base + .91, facade + .04, w * .23, .49, .09, '#dfcba6', 0, 0, 'stone');
      k.part('box', x, base + .91, facade + .10, w * .18, .35, .028, '#567d81', 0, 0, 'glass');
      k.lamp(x, base + .91, facade + .117, w * .165, .32, .012, '#ffd49a');
      k.part('box', x, base + .71, facade + .10, w * .26, .057, .20, '#ccb99d', 0, 0, 'stone');
      k.part('box', side * (w / 2 + .015), base + .93, -.23, .044, .36, .38, '#5c8281', 0, 0, 'glass');
    }
  }
  if (['hall', 'forum', 'pavilion'].includes(type)) {
    const porch = facade + .35;
    k.part('box', 0, base + h * .87, porch, w + .15, .12, .72, roofPaint, 0, 0, 'timber');
    for (const side of [-1, 1]) k.part('column', side * w * .42, base + h * .43, porch + .19, .125, h * .85, .125, '#cab89e');
  }
  if (type === 'ramp') k.part('box', .58, base + .06, facade + .46, .48, .085, .90, '#ad9b7b', 0, -.10, 'stone');
  const sign = type === 'clinic' ? '#6c9588' : '#b99b73';
  k.part('masonry', 0, base + 1.14, facade + .119, w * .36, .15, .062, sign);
  k.part('box', 0, base + .016, facade + .71, .78, .035, 1.34, '#e6d9b4', 0, 0, 'stone');
  for (const side of [-1, 1]) {
    k.part('cylinder', side * 1.28, base + .07, 1.29, .32, .17, .32, tone, 0, 0, 'stone');
    k.part('sphere', side * 1.28, base + .26, 1.29, .32, .27, .34, forest[node]);
  }
  if (type === 'lookout') {
    k.part('column', .46, base + h + .36, -.21, .046, .65, .046, '#819a94');
    k.part('sphere', .46, base + h + .68, -.19, .21, .18, .21, '#d3bb91');
  }
}

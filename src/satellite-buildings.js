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

const roofs = {
  hall:'#546579', office:'#467f86', archive:'#83523e', studio:'#337977',
  forum:'#a14c3d', gallery:'#40647d', workshop:'#526e76', classroom:'#ac623b',
  clinic:'#387d68', ramp:'#496997', pavilion:'#3c857c', lookout:'#73604e', house:'#ba5b42'
};

// The roof datum sits just under the ridge. Skylights and dormers extend
// into the pitch, while their front glazing stays clear of the eaves.
const cream = '#f3dfb8', glass = '#6fadb4', wood = '#8d5939', frame = '#3a535c';
const sides = [-1,1];
function silhouette(k, type, w, d, y, paint) {
  const slab = (x,h,z,width,height,depth,color,shape='box',finish='paint') =>
    k.part(shape,x,y+h,z,width,height,depth,color,0,0,finish);
  const cap = (x,h,z,width,height,depth,color) => slab(x,h,z,width,height,depth,color,'roof','roof');
  switch(type) {
    case 'hall':
      slab(0,.19,.05,w*.69,.38,d*.64,cream);
      slab(0,.44,.05,w*.79,.15,d*.73,paint,'box','roof');
      for(const x of [-.55,0,.55]) {
        slab(x,.2,d*.36,.34,.225,.055,glass,'box','glass');
        k.lamp(x,y+.2,d*.36+.03,.29,.18,.013,'#ffdb93');
      }
      break;
    case 'office':
      for(const x of [-.58,.58]) {
        slab(x,.09,0,.88,.18,1.22,cream);
        for(const z of [-.38,0,.38]) slab(x,.199,z,.8,.05,.324,'#36637e','box','glass');
        slab(x,.23,0,.02,.02,1.1,frame);
      }
      break;
    case 'archive':
      for(let i=0;i<3;i++)
        slab(0,.085+i*.17,-.05,2.32-i*.43,.17,1.44-i*.32,i===1?cream:paint,'masonry','stone');
      break;
    case 'studio':
      slab(0,.13,0,.48,.52,1.45,glass,'box','glass');
      slab(0,.42,0,.62,.08,1.61,cream);
      for(const z of [-.68,0,.68]) slab(0,.16,z,.509,.45,.046,frame);
      break;
    case 'forum':
      slab(0,.075,0,.78,.49,.78,cream,'cylinder');
      slab(0,.14,0,.79,.139,.79,frame,'cylinder');
      slab(0,.46,0,1.13,.33,1.13,paint,'cone');
      slab(0,.65,0,.11,.16,.11,'#d8a456','sphere');
      break;
    case 'gallery':
      slab(0,.07,0,1.48,.14,1.48,cream,'cylinder');
      slab(0,.14,0,1.27,.84,1.27,glass,'sphere','glass');
      slab(0,.55,0,.16,.063,.16,cream,'cylinder');
      break;
    case 'workshop':
      for(const x of [-.8,-.38]) {
        slab(x,.01,-.46,.24,1.04,.24,wood,'column');
        slab(x,.53,-.46,.33,.12,.33,cream,'cylinder');
        slab(x,.59,-.46,.214,.024,.214,frame,'cylinder');
      }
      break;
    case 'classroom': {
      const front=d/2+.19;
      slab(0,.12,front-.28,.72,.76,.56,cream);
      cap(0,.65,front-.28,.93,.34,.76,paint);
      slab(0,.217,front+.008,.375,.375,.043,'#334e5c','hoop');
      slab(0,.288,front+.025,.036,.168,.04,wood);
      slab(.06,.217,front+.025,.14,.038,.04,wood);
      break;
    }
    case 'clinic':
      slab(0,.061,0,1.24,.13,1.24,cream,'cylinder');
      slab(0,.161,0,.32,.067,1.03,paint);
      for(const side of sides) slab(side*.339,.161,0,.36,.067,.32,paint);
      break;
    case 'ramp':
      for(const x of [-.82,.82]) slab(x,-.50,.715,.19,1.05,1.04,cream);
      slab(0,.005,1.16,1.9,.12,.43,paint);
      break;
    case 'pavilion':
      slab(0,.025,0,1.18,.38,1.36,cream);
      slab(0,.121,0,1.19,.12,1.37,frame);
      cap(0,.375,0,1.7,.39,1.66,paint);
      break;
    case 'lookout':
      for(const x of [-.82,.82]) for(const z of [-.64,.64]) slab(x,.32,z,.091,.68,.091,wood);
      for(const z of [-.64,.64]) slab(0,.65,z,1.75,.083,.104,cream);
      for(const x of [-.82,.82]) slab(x,.65,0,.104,.083,1.26,cream);
      cap(0,.87,0,2.05,.41,1.77,paint);
      for(const z of [-.64,.64]) slab(0,.28,z,1.68,.048,.051,cream);
      for(const x of [-.82,.82]) slab(x,.28,0,.051,.048,1.28,cream);
      slab(.36,.225,-.13,.134,.45,.134,frame,'column');
      k.part('cylinder',.36,y+.45,-.13,.155,.49,.155,cream,0,1.36,'metal');
      break;
    case 'house': {
      const front=d/2+.2;
      slab(-.69,-.08,-.35,.37,1.03,.43,wood,'box','brick');
      slab(-.69,.45,-.35,.48,.14,.53,cream);
      slab(.55,-.15,front-.36,.66,.70,.72,cream);
      cap(.55,.36,front-.36,.86,.37,.87,paint);
      slab(.55,-.145,front,.37,.29,.043,glass,'box','glass');
      k.lamp(.55,y-.145,front+.025,.342,.26,.013,'#ffdb93');
      slab(.55,-.145,front+.035,.031,.30,.022,wood);
      break;
    }
  }
}

// Facade details are local to the outer face. Ground-floor openings share
// a sill height so the night windows and their mullions remain aligned.
function frontage(k,type,w,h,base,front,paint) {
  const box=(x,y,z,a,b,c,tone,finish='timber')=>k.part('box',x,base+y,front+z,a,b,c,tone,0,0,finish);
  const wide = type==='workshop';
  const double = ['hall','clinic','forum','ramp'].includes(type);
  const doorWidth = wide ? .82 : double ? .69 : .56;
  if(type!=='pavilion'){
    box(0,.48,.04,doorWidth,.94,.08,'#685d51');
    if(double) {
      for(const side of sides)box(side*.157,.55,.09,.268,.584,.021,'#42666f','glass');
      box(0,.51,.109,.033,.826,.025,cream);
    } else box(0,.58,.09,doorWidth*.67,.36,.021,'#42666f','glass');
    box(double ? .052 : doorWidth*.36,.39,.109,.041,.14,.047,'#ddb876','metal');
    box(0,1.013,.063,doorWidth+.14,.074,.173,cream,'stone');
    for(const side of sides){
      box(side*(doorWidth/2+.027),.55,.046,.057,.87,.103,cream,'stone');
      const x=side*w*.29;
      k.part('masonry',x,base+.91,front+.04,w*.23,.49,.09,'#dfcba6',0,0,'stone');
      box(x,.91,.10,w*.18,.35,.028,'#567d81','glass');
      k.lamp(x,base+.91,front+.117,w*.165,.32,.012,'#ffd49a');
      box(x,.71,.10,w*.26,.057,.20,'#ccb99d','stone');
      box(x,.91,.135,.035,.35,.028,cream);
      box(side*(w/2+.015),.93,-front-.23,.044,.36,.38,'#5c8281','glass');
      box(side*(w/2+.038),.718,-front-.23,.102,.061,.485,cream,'stone');
      if(type==='house'||type==='office'){
        for(const edge of sides)box(x+edge*w*.132,.93,.12,.115,.475,.095,paint);
      }
      if(type==='archive'||type==='hall'||type==='forum'){
        box(side*w*.46,h/2,.048,.12,h,.115,cream,'stone');
        box(side*w*.46,.235,.065,.18,.21,.152,cream,'stone');
      }
      if(type==='archive'){
        for(const y of [.86,.97])box(x,y,.145,w*.20,.031,.038,wood);
        box(side*.46*w,h-.125,.063,.184,.117,.168,cream,'stone');
      }
      if(type==='lookout') {
        box(side*w*.43,1.07,.058,.095,1.63,.117,wood);
        box(x,1.49,.039,.38,.31,.082,glass,'glass');
        k.lamp(x,base+1.49,front+.081,.32,.255,.013,'#ffe8b8');
      }
      if(type==='gallery'){
        for(const n of [-1,0,1])box(x+n*.23,1.27,.047,.18,.16,.105,['#e7b25c','#ae544d',paint][n+1],'metal');
      }
      if(type==='studio'||type==='classroom'||type==='house') {
        box(x,.641,.151,w*.24,.127,.188,wood);
        for(const n of [-1,0,1]) k.part('sphere',x+n*.148,base+.73,front+.18,.161,.121,.154,n?'#73984e':'#df895c');
      }
    }
    if(type==='clinic'){
      box(0,1.26,.06,.45,.365,.135,cream,'stone');
      box(0,1.26,.142,.087,.30,.035,paint,'metal');
      box(0,1.26,.146,.30,.087,.035,paint,'metal');
    }else if(type==='workshop'){
      for(let i=-2;i<=2;i++)box(i*.15,.261,.088,.13,.20,.04,paint,'metal');
      box(0,1.164,.153,.986,.095,.39,paint,'metal');
    }else if(type!=='lookout'){
      box(0,1.147,.067,doorWidth,.135,.14,'#c99a64');
    }
  }else{
    // Seats stay on both sides of the open central aisle.
    for(const side of sides){
      box(side*.79,.338,-front-.09,.48,.095,1.14,wood);
      for(const z of [-.51,.31])box(side*.79,.232,-front+z,.42,.23,.096,frame,'metal');
    }
    box(0,.925,.089-2*front,.915,.448,.087,cream);
    box(0,.925,.146-2*front,.802,.36,.036,frame);
  }
  if(['hall','forum','pavilion'].includes(type)){
    const porch=h*.87;
    box(0,porch,.35,w+.15,.12,.72,paint,'roof');
    box(0,porch-.06,.675,w+.16,.065,.105,cream);
    for (const side of sides) {
      const x=side*w*.396;
      k.part('column',x,base+porch/2,front+.54,.125,porch,.125,'#cab89e');
      box(x,.132,.54,.205,.26,.21,cream,'stone');
      box(x,porch-.12,.54,.236,.128,.21,cream,'stone');
    }
    box(0,porch-.039,.715,.47,.077,.044,frame);
    k.lamp(0,base+porch-.04,front+.741,.42,.053,.021,'#ffe2b0');
    if(type==='pavilion'){
      for(const side of sides) {
        box(side*.79,.935,.118-2*front,.161,.318,.118,wood);
        k.lamp(side*.79,base+.935,.18-front,.129,.274,.015,'#ffd497');
      }
    }
  }
  if(type==='ramp'){
    for(const side of sides) {
      box(side*.82,.55,.38,.131,1.1,.126,cream,'stone');
      k.part('box',side*.445,base+.465,front+.834,.042,.052,1.42,frame,0,.082,'metal');
      for(const z of [.165,.834,1.515]){
        const top=.465+(.834-z)*Math.tan(.082);
        box(side*.445,top/2-.005,z,.042,top+.01,.042,frame,'metal');
      }
    }
    // The ramp reaches the plinth and meets the island surface at its toe.
    k.part('box',0,base+.047,front+.834,.895,.034,1.56,'#dcbb87',0,.082,'stone');
  }
}

export function satelliteBuilding(k, island, node) {
  const [, type] = satellitesByIsland[island][node];
  const [w, h, d, wall, roof] = types[type];
  const tone = pigments[Object.keys(satellitesByIsland).indexOf(island)];
  const paint = roofs[type], base = 1.65, facade = d / 2;
  k.part('masonry',0,base+.06,0,w+.13,.16,d+.16,'#d8c4a4',0,0,'stone');
  if(type==='pavilion'){
    for(const x of sides)k.part('column',x*w*.42,base+h/2,facade-.08,.15,h,.15,'#946848');
    k.part('box',0,base+h/2,-facade,w,h,.13,tone,0,0,'timber');
  }else k.part('masonry',0,base+h/2,0,w,h,d,tone,0,0,wall);

  const gable=roof==='gable', roofHeight=gable ? .66 : .18;
  k.part(gable?'roof':'masonry',0,base+h+roofHeight/2,0,w+.38,roofHeight,d+.35,paint,0,0,'roof');
  k.part('box',0,base+h-.018,0,w+.30,.077,d+.265,cream,0,0,'timber');
  if(gable){
    k.part('box',0,base+h+.64,0,.124,.09,d+.389,paint,0,0,'roof');
    for(const side of sides){
      k.part('box',side*(w/2+.129),base+h+.052,0,.083,.091,d+.35,wood,0,0,'timber');
    }
  }
  silhouette(k,type,w,d,base+h+roofHeight-.025,paint);
  frontage(k,type,w,h,base,facade,paint);
  if(type!=='ramp'){
    k.part('box',0,base+.014,facade+.71,.879,.045,1.34,'#e6d9b4',0,0,'stone');
    k.part('box',0,base+.065,facade+.17,1.02,.096,.21,cream,0,0,'stone');
    for(const side of sides) k.part('box',side*.45,base+.016,facade+.741,.051,.049,1.279,paint,0,0,'stone');
  }
  // Keep planters in the two pockets beside the landing, away from the approach.
  for(const side of sides){
    const x=side*1.35;
    if(node%2){
      k.part('masonry',x,base+.085,1.17,.325,.194,.64,cream,0,0,'stone');
      for(const z of [1.014,1.305]) k.part('sphere',x,base+.265,z,.35,.319,.378,forest[node]);
    }else{
      k.part('cylinder',x,base+.07,1.29,.38,.17,.38,tone,0,0,'stone');
      k.part('sphere',x,base+.26,1.29,.36,.31,.374,forest[node]);
    }
  }
}

import { courtyardArt } from './courtyard-art.js';
import { islandById } from './islands.js';
import { districtPlots, layoutConstraints, publicPlotFits } from './district-layout.js';
import { elevation, random } from './terrain.js';

const designs = {
  soochow: [
    // Leave an open sightline from the south walk through the campus gate.
    ['campus-court', -3.78, 10.10, 4.10, 2.45], ['campus-rain', 8.55, 1.10, 2.60, 3.20],
    ['campus-landing', -4.25, -9.05, 2.45, 1.65]
  ],
  gender: [['equality', 2.62, 6.55, 4.6, 3.0], ['mosaic-bench', -6.2, 1.0, 2.32, 1.12]],
  justice: [['justice', 2.95, 3.41, 3.48, 2.23], ['wayfinding', -5.9, 4.4, 2.16, 1.15]],
  migration: [['migration', -1.59, -5.36, 3.96, 2.54], ['harbor-waypost', -4.95, 4.8, 2.10, 1.32]],
  disability: [['access', -4.30, 5.30, 4.25, 2.65], ['rest-ledge', 5.40, 5.0, 2.10, 1.34]],
  children: [['play', 4.18, 4.70, 4.32, 2.65], ['adults-bench', 1.64, 7.40, 2.05, 1.20]],
  expression: [['expression', 3.65, 4.50, 4.35, 2.81], ['notice-niche', -5.60, 5.3, 2.31, 1.25]],
  labor: [['labor', 3.86, 4.35, 4.36, 2.71], ['repair-stop', -4.81, 4.60, 2.42, 1.22]],
  indigenous: [['indigenous', -1.35, -5.5, 3.48, 2.17], ['landscape-panel', 4.92, 4.53, 2.15, 1.32]],
  housing: [['housing', 3.98, 3.95, 4.55, 2.93], ['porch', -4.48, 4.8, 2.1, 1.28]],
  environment: [['environment', -3.98, 2.94, 4.23, 2.81], ['inlet', 4.44, 3.50, 2.18, 1.35]]
};

function locatePlots(island, specs) {
  const constraints = layoutConstraints(island);
  constraints.boxes.push(districtPlots[island.id]);
  if (island.id === 'soochow') constraints.boxes.push([4.3, 5.35, 1, 1]);
  return specs.map(([kind, x, z, w, d]) => {
    const candidates = [];
    for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
      candidates.push([x + i * .52, z + j * .52, i * i + j * j]);
    }
    candidates.sort((a, b) => a[2] - b[2]);
    for (const scale of [1, .86, .69, .54]) {
      const width = w * scale, depth = d * scale;
      for (const [px, pz] of candidates) {
        const plot = [px, pz, width, depth];
        if (!publicPlotFits(island, plot, constraints)) continue;
        constraints.boxes.push(plot);
        return { kind, local: [px, pz], size: [width, depth] };
      }
    }
    throw new Error('No clear streetscape site for ' + island.id + ' ' + kind);
  });
}

export const urbanPlots = Object.fromEntries(Object.entries(designs).map(([id, entries]) => [id, locatePlots(islandById.get(id), entries)]));

// Keep the seat surface and the cat's landing point in the same coordinates.
const seatHeight = .338, seatDepth = .68;
export function childrenBench() {
  const island = islandById.get('children');
  const { local:[x,z], size:[width,depth] } = urbanPlots.children.find(p=>p.kind==='adults-bench');
  return { x:island.x+x+.11*width, y:elevation(x,z,island)-.055+seatHeight, z:island.z+z, depth:seatDepth*depth };
}

const iron = '#475d5c', wood = '#9c7250', shrub = '#69945c', leaf = '#7da167';
const rainbow = ['#d96b70','#e8a364','#e3c364','#77ac82','#6b9bb2','#ab88b8'];

const formerPlatformPlots = new Set(['campus-court', 'campus-rain', 'environment', 'campus-landing', 'equality', 'justice', 'migration', 'access', 'play',
  'expression', 'labor', 'indigenous', 'housing', 'mosaic-bench', 'rest-ledge', 'adults-bench', 'porch', 'inlet']);

function buildPlot(kit, island, plot, labels) {
  const { kind, local: [x,z], size: [width,depth] } = plot;
  const floor = elevation(x, z, island) - (formerPlatformPlots.has(kind) ? .055 : 0);
  const rng = random(island.seed + kind.length * 91);
  const part = (shape, u, y, v, w, h, d, color, material = 'paint', yaw = 0, tilt = 0) =>
    kit.part(shape, x + width*u, floor + y, z + depth*v, width*w, h, depth*d, color, yaw, tilt, material);
  const box = (u,y,v,w,h,d,paint,finish='paint',yaw=0) => part('box',u,y,v,w,h,d,paint,finish,yaw);
  const column = (u, h, v, paint = iron) => part('column',u,h/2,v,.046,h,.070,paint,'metal');
  const spot = (u,v,paint='#ffe0a4') => {
    part('cylinder',u,.106,v,.070,.21,.096,'#65665a','metal');
    kit.lamp(x + u*width,floor+.209,z+v*depth,width*.064,.056,depth*.085,paint);
  };
  const bench = (u,v,w,paint=wood, back=true) => {
    box(u,.27,v,w,.105,.155,paint,'timber');
    for (const side of [-1,1]) box(u + side*w*.31,.127,v,.025,.255,.13,iron,'metal');
    if (back) {
      box(u,.475,v-.074,w,.133,.035,paint,'timber');
      for (const side of [-1,1]) box(u + side*w*.34,.344,v-.076,.022,.42,.035,iron,'metal');
    }
  };
  const sign = (u,v,w,h,lines,paint='#41565e') => {
    column(u, 1.16,v);
    box(u,1.01,v,w,h,.048,paint,'metal');
    labels.push({ x: x+u*width, y: floor+1.01, z: z+(v+.031)*depth, width: width*w*.94, height:h*.90, text:lines, color:paint });
  };
  const flowers = (u,v,w,d,color,low = false) => {
    box(u,low ? .088 : .179,v,w,low ? .13 : .27,d,'#a89b79','stone');
    box(u,low ? .161 : .325,v,w*.93,.034,d*.90,'#725f4c');
    for (let i=0;i<6;i++) {
      const du=(rng()-.5)*w*.77,dv=(rng()-.5)*d*.58;
      part('canopy',u+du,(low ? .24 : .42)+rng()*.12,v+dv,w*.28,.20+rng()*.15,d*.46,i % 3 ? shrub : color);
    }
  };
  const tree = (u,v,size,paint=leaf) => {
    part('column',u,size*.48,v,.047,size,.065,'#78634f','timber');
    for (const [dx,dy,dz,scale] of [[0,.1,0,1],[.068,.02,.032,.75],[-.071,-.04,-.042,.77]]) {
      part('canopy',u+dx,size*(.86+dy),v+dz,.26*scale,size*.56*scale,.36*scale,paint);
    }
  };
  const slabTable = (u,v,w,col='#a88055') => {
    box(u,.61,v,w,.103,.28,col,'timber');
    for(const side of [-1,1]) box(u+side*w*.34,.30,v,.043,.60,.065,iron,'metal');
  };
  const shelter = paint => {
    for(const u of [-.41,.41]) for(const v of [-.29,.29]) column(u,1.51,v);
    for(let i=0;i<8;i++) box(-.41+i*.117,1.52,0,.065,.077,.74,paint,'timber');
  };
  const ring = (u,v,r,paint) => {
    part('cylinder',u,.059,v,r,.040,r * width / depth,paint,'stone');
    part('cylinder',u,.084,v,r*.77,.019,r*.77 * width / depth,'#b59f86','stone');
  };

  courtyardArt(kind,{part,box,column,width,depth});
  switch(kind) {
    case 'campus-court':
      for(let i=0;i<8;i++) for(const v of [-.39,.39]) box((i-3.5)*.110,.065,v,.094,.021,.13,i%2?'#e5ce9d':'#dbc19b','brick',Math.PI / 4);
      // Keep the path from the south walk to the two gate signs visible.
      tree(-.35,-.23,1.58); flowers(.33,.17,.25,.21,'#d9637b',true);
      bench(-.12,.23,.39); flowers(.17,-.25,.36,.27,'#b68071',true); spot(.43,.36);
      break;
    case 'campus-rain':
    case 'environment':
      // A funnel and downpipe make rain collection visible from a distance.
      column(-.355,1.39,-.31,'#497e7e');
      for(let i=0;i<4;i++) part('cylinder',-.355,1.35+i*.084,-.31,.085+i*.063,.096,.12+i*.075,'#63afaa','metal');
      part('cylinder',-.355,1.655,-.31,.23,.025,.29,'#305e68','glass');
      box(0,.066,0,.78,.043,.61,'#7a8a72','stone');
      box(0,.093,0,.68,.043,.19,'#56958c','glass');
      for (const v of [-.116,.116]) box(0,.15,v,.73,.14,.051,'#9fa48a','stone');
      for(const v of [-.21,.21]) for(let i=0;i<4;i++) {
        part('canopy',-.31+i*.21,.184+(.06*i),v,.20,.30+(.04*i),.23,i%2?'#a4b468':'#65875f');
      }
      for(let i=0;i<5;i++) box(-.28 + i*.061,.127,.02,.048,.032,.23,'#9e8b64','timber');
      sign(.34,.30,.25,.22,kind === 'environment'?['集水溝','水位觀測']:['雨水花園']);
      for(let i=0;i<4;i++) box(.31,.14+i*.118,-.28,.105,.037,.047,i%2?'#e8dbb2':'#6b715e');
      break;
    case 'campus-landing':
      shelter('#be9c6f'); bench(0,-.16,.69);
      sign(.22,.33,.36,.29,['小鴨船','碼頭 →']); spot(-.36,.32);
      break;
    case 'equality':
      // Coloured ribs form a walk-through arcade above the mosaic.
      for (const [i,paint] of rainbow.entries()) {
        const u = -.365+i*.146, h = 1.29+.55*Math.sin(i*Math.PI/5);
        for(const v of [-.36,.18]) column(u,h,v,paint);
        box(u,h,-.09,.082,.118,.65,paint,'metal');
      }
      for(let row=0;row<6;row++) for(let i=0;i<7;i++) box(-.36+i*.12,.067,-.34+row*.138,.104,.026,.097,
        rainbow[(row + (i > 2 ? 1 : 0))%rainbow.length],'stone');
      for(const [u,v,rotation] of [[-.30,.33,.39],[.01,.41,0],[.31,.33,-.39]]) box(u,.238,v,.27,.237,.111,'#ecc39b','timber',rotation);
      spot(-.41,-.39); spot(.41,-.39);
      break;
    case 'justice':
      for (const u of [-.32,.12]) column(u,1.64,-.34,'#e1d5bc');
      box(-.1,1.66,-.21,.58,.13,.47,'#51677b','metal');
      for (const u of [-.31,-.17,-.03,.11]) box(u,1.74,-.21,.018,.05,.47,'#d9c8a3');
      for(const v of [-.23,.12]) box(0,.072,v,.83,.027,.014,'#beac84','metal');
      for(const u of [-.38,.38]) flowers(u,0,.18,.78,'#a5b378',true);
      tree(.24,-.22,1.35,'#748a77'); bench(-.11,-.19,.44,'#8a8c86');
      sign(.29,.25,.24,.20,['等候區'],'#56626e');
      break;
    case 'migration':
      for(const u of [-.40,-.14,.12]) {
        column(u,1.50,-.34,'#2e7474');
        part('box',u,1.53,-.17,.25,.09,.49,'#e6be7d','roof',0,-.24);
      }
      for(const [i,paint] of ['#e7c38b','#def1cb','#78c4b6'].entries()) {
        const v=-.27+i*.25;
        box(-.10,.063,v,.68,.020,.042,paint,'paint',-.18+i*.16);
        part('cylinder',-.40,.081,v,.10,.022,.15,paint,'stone');
        part('cylinder',.24,.081,v+.175,.096,.022,.16,paint,'stone');
      }
      for(const u of [.23,.41]) column(u,1.39,.30);
      box(.32,1.42,.20,.31,.11,.36,'#dcc090','roof');
      bench(.24,.27,.34,'#ae955f');
      sign(-.28,.27,.36,.35,['碼頭・Pier','Dermaga']);
      break;
    case 'access':
      for (const u of [-.38,.084]) column(u,1.60,-.39,'#4a789b');
      box(-.148,1.58,-.37,.54,.18,.15,'#ffce65','metal');
      for (const u of [-.32,-.15,.02]) box(u,1.586,-.287,.075,.075,.034,'#334b63');
      box(-.15,.147,-.37,.46,.061,.20,'#d5dad3','stone');
      box(-.15,.064,.325,.46,.061,.22,'#d5dad3','stone');
      part('box',-.15,.105,-.025,.46,.058,.56,'#c3cdca','stone',0,Math.atan2(.083,.56*depth));
      for (let i=0;i<7;i++) for(const u of [.17,.24]) box(u,.073,-.36+i*.118,.032,.035,.049,'#e9c679','stone');
      for(const u of [-.38,.084]) {
        for(const v of [-.31,.26]) column(u,.58,v);
        for(const h of [.36,.57]) box(u,h,-.03,.016,.037,.63,'#82938a','metal');
      }
      bench(.33,.34,.25,'#789eab'); break;
    case 'play':
      for (const u of [-.426,.425]) column(u,1.44,-.34,'#497c81');
      box(0,1.45,-.34,.91,.104,.09,'#497c81');
      for(let i=0;i<6;i++) {
        const u=-.36+i*.143;
        box(u,1.20,-.35,.012,.50,.018,iron);
        part('sphere',u,1.14,-.35,.095,.34,.123,rainbow[i]);
      }
      for(const [i,paint] of rainbow.entries()) {
        const u=-.36+i*.143,v=.10+Math.sin(i*1.25)*.16;
        part(i % 2 ? 'cylinder' : 'sphere',u,.12+i%3*.055,v,.123,.17+i%3*.09,.25,paint);
      }
      for(const [i,paint] of rainbow.entries()) box(-.35+i*.127,.42+(i%3)*.065,-.35,.069,.59+(i%3)*.13,.09,paint,'timber');
      bench(.22,.32,.38,'#9b7967'); spot(-.42,.34);
      break;
    case 'expression':
      for(const u of [-.37,.37]) column(u,1.6,-.34);
      for(let i=0;i<7;i++) part('box',-.375+i*.125,1.61,-.17,.119,.105,.56,i%2?'#ffce87':'#b76a58','roof',0,-.16);
      ring(0,.09,.42,'#d4a37f');
      box(0,.62,-.35,.87,1.22,.10,'#8a7892','brick');
      for(const [i,paint] of ['#e39778','#a8bdab','#e6c586','#7a9aa9','#a887be'].entries()) {
        const u=-.33+i*.165;
        box(u,.51+i%2*.18,-.288,.15,.57,.028,paint,'paint');
        box(u+.025,.39+i%2*.18,-.267,.072,.027,.026,'#e5dcc2','paint');
      }
      for(const [i,u] of [-.30,.0,.30].entries()) box(u,.14,.36-.05*(i%2),.23,.235,.13,'#d4b097','timber');
      spot(.4,-.26); break;
    case 'labor':
      shelter('#aa8566');
      bench(-.12,-.18,.47); slabTable(.16,.08,.36);
      for(const u of [-.06,.05,.16]) box(u,.685,.07,.052,.055,.15,u>0?'#744b46':'#9aa29a','metal');
      column(-.35,.68,.23);
      part('cylinder',-.35,.68,.23,.14,.076,.18,'#a0b6b2','metal');
      for (let i=0;i<3;i++) {
        const u=.22+i*.075;
        part('hoop',u,.24,.30,.055,.37,.14,'#82968f','metal');
      }
      spot(-.38,-.31);
      break;
    case 'indigenous':
      for(const u of [-.39,.39]) column(u,1.48,-.03,wood);
      part('cone',0,1.87,-.03,.945,.86,.90,'#9f6945','timber');
      part('cylinder',0,1.46,-.03,.95,.087,.91,'#e2b37e','timber');
      ring(0,.03,.50,'#867f69');
      for(let i=0;i<7;i++) {
        const angle=.46+i*.83;
        box(Math.sin(angle)*.32,.209,.04+Math.cos(angle)*.32,.16,.25,.127,'#a39b81','stone',angle);
      }
      flowers(-.35,-.30,.20,.23,'#b58270',true); flowers(.36,-.22,.20,.31,'#a4a475',true);
      sign(.31,.30,.31,.27,['土地與生活'],'#645952'); break;
    case 'housing':
      for(const u of [-.42,.27]) column(u,1.38,-.36,wood);
      box(-.075,1.36,-.36,.77,.11,.078,wood,'timber');
      for(let i=0;i<7;i++) {
        const u=-.38+i*.10;
        box(u,1.45,-.22,.04,.093,.48,wood,'timber');
        part('canopy',u,1.51,-.25,.14,.27,.32,i%2?leaf:shrub);
      }
      for(const [i,u] of [-.29,-.04,.22].entries()) flowers(u,-.20,.21,.38,i%2?'#d9af6a':'#be856e',i===1);
      part('cylinder',.37,.34,-.13,.135,.63,.17,'#6c8f86','timber');
      slabTable(-.12,.19,.34); bench(.22,.25,.31,'#997257',false);
      sign(.34,.32,.25,.18,['共耕']); break;
    case 'mosaic-bench':
      for(let i=0;i<6;i++) box(-.36+i*.144,.066,.25,.116,.028,.21,rainbow[i],'stone');
      bench(0,-.10,.67,'#c09279'); break;
    case 'wayfinding': sign(0,.1,.69,.29,['法庭導覽','→']); flowers(-.34,-.12,.24,.37,'#a9a67b',true); break;
    case 'harbor-waypost': sign(0,.11,.76,.35,['轉乘 Transfer','Chuyển tuyến']); spot(-.39,.31); break;
    case 'rest-ledge': bench(-.19,.02,.44,'#7e9aa1'); box(.22,.079,.14,.37,.04,.49,'#e3c178','stone'); break;
    case 'adults-bench':
      // Six boards and two runners fit inside the existing public plot.
      for (let i=0;i<6;i++) box(.065,seatHeight-.034,(i-2.5)*seatDepth/6,.72,.068,seatDepth/6-.008,
        i%2 ? '#ac7c51' : wood,'timber');
      for (const u of [-.21,.34]) {
        box(u,.154,0,.032,.31,.58,iron,'metal');
        box(u,.26,-.34,.031,.059,.165,iron,'metal');
        box(u,.375,-.417,.029,.66,.036,iron,'metal');
      }
      box(.065,.617,-.417,.72,.18,.055,wood,'timber');
      tree(-.366,-.28,1.19);
      break;
    case 'notice-niche': sign(0,-.074,.75,.58,['街區公告','公開發言'],'#68557d'); spot(.31,.30); break;
    case 'repair-stop': slabTable(0,0,.66); box(.02,.70,.013,.41,.081,.20,'#9d7457','metal'); spot(-.31,.31); break;
    case 'landscape-panel': sign(.07,.10,.66,.37,['地景與記憶'],'#665744'); flowers(-.30,-.16,.23,.45,'#ae956f',true); break;
    case 'porch': bench(.06,-.05,.56,'#a67854'); flowers(-.34,.14,.19,.33,'#bc8e69'); break;
    case 'inlet':
      box(0,.069,.05,.67,.057,.31,'#626c5e','metal');
      for(let i=0;i<6;i++) box(-.29+i*.116,.109,.05,.024,.035,.32,'#a5a393','metal');
      flowers(0,-.29,.71,.25,'#95a477',true); break;
  }
}

export function buildCityBeautification(kit, island) {
  const plots = urbanPlots[island.id];
  if (!plots) return null;
  const labels = [];
  for (const plot of plots) buildPlot(kit, island, plot, labels);
  return { plots, labels };
}

import { seatsFor } from './seat-layout.js';
import { villageHomeOpening, villageRoom, villageShopPlan } from './village-layout.js';
import { buildingAccess } from './places.js';

const oak = '#a38265', walnut = '#765847', cream = '#efe2c9', metal = '#667477', cinder = '#617575';
const colors = ['#b78572', '#7e9d8b', '#ab915f', '#7695a8', '#9a7990'];

function pieces(k, y) {
  return {
    box(x, up, z, w, h, d, color, surface = 'paint') {
      k.part('box', x, y + up, z, w, h, d, color, 0, 0, surface);
    },
    soft(x, up, z, w, h, d, color) {
      k.part('cushion', x, y + up, z, w, h, d, color, 0, 0, 'linen');
    },
    leaf(x, up, z, w, h, d, color, angle, tilt) {
      k.part('canopy', x, y + up, z, w, h, d, color, angle, tilt);
    },
    detail(x, up, z, w, h, d, color, surface = 'paint') {
      k.part('masonry', x, y + up, z, w, h, d, color, 0, 0, surface);
    },
    round(x, up, z, w, h, color, surface = 'paint') {
      k.part('cylinder', x, y + up, z, w, h, w, color, 0, 0, surface);
    },
    lamp(x, up, z, w, h, d, color) { k.lamp(x, y + up, z, w, h, d, color); }
  };
}

function table(p, x, z, w, d, height = .66, wood = oak, surface = 'timber') {
  p.detail(x, height, z, w, .068, d, wood, surface);
  p.box(x, height - .09, z, w * .91, .10, d * .89, wood, surface);
  for (const xx of [-1, 1]) for (const zz of [-1, 1]) {
    p.box(x + xx * w * .42, (height - .10) * .5, z + zz * d * .39, .052, height - .10, .054, wood, surface);
  }
}

function chair(p, x, z, paint, facing = 1, width = .36, drop = 0) {
  p.soft(x, .35 - drop, z, width, .082, .36, paint);
  p.box(x, .299 - drop, z, width*.96, .038, .33, walnut, 'timber');
  p.soft(x, .53 - drop, z - facing * .182, width, .33, .068, paint);
  for (const xx of [-1, 1]) for (const zz of [-1, 1]) {
    p.box(x + xx * width * .38, .16 - drop / 2, z + zz * .133, .044, .32 - drop, .044, metal, 'metal');
  }
}

function cabinet(p, x, z, w, d, h, paint = oak) {
  p.detail(x, h * .5 + .034, z, w, h, d, paint, 'timber');
  p.box(x, h + .059, z, w + .045, .051, d + .055, walnut, 'timber');
  for (const side of [-1, 1]) {
    p.box(x + side * w * .246, h * .5 + .07, z + d * .523, w * .47, h - .109, .044, paint, 'timber');
    p.box(x + side * w * .084, h * .59, z + d * .565, .033, .087, .027, '#bca17a', 'metal');
  }
}

function shelf(p, x, z, w, height, seed, books = true) {
  const d = .29;
  p.box(x, height * .5, z - d * .42, w, height, .067, walnut, 'timber');
  for (const side of [-1, 1]) p.box(x + side * (w - .064) / 2, height * .5, z, .065, height, d, oak, 'timber');
  for (let tier = 0; tier < 4; tier++) {
    const y = .082 + (height - .10) * tier / 3;
    p.box(x, y, z, w, .049, d, oak, 'timber');
    if (tier === 3) continue;
    const count = Math.max(3, Math.floor(w / .105));
    for (let row = 0; row < count; row++) {
      const px = x + ((row + .5) / count - .5) * (w - .14);
      const color = colors[(row * 5 + tier + seed + Math.floor(row / 3)) % colors.length];
      if (books) {
        const height = .135 + (row + tier + seed) % 4 * .029;
        p.box(px, y + height / 2 + .025, z, w / count * .68, height, .173, color);
        if (row % 3 === 0) p.box(px, y + .095, z + .090, w / count * .50, .022, .007, '#e5cda4');
      } else p.round(px, y + .073, z, Math.min(.14, w / count * .71), .096, color, 'metal');
    }
  }
}

function bench(p, x, z, w, paint, back = true, drop = 0) {
  p.soft(x, .34 - drop, z, w, .084, .33, paint);
  if (back) p.soft(x, .53 - drop, z - .18, w, .29, .065, paint);
  for (const side of [-1, 1]) {
    p.box(x + side * w * .39, .16 - drop / 2, z, .052, .32 - drop, .233, metal, 'metal');
    p.box(x + side * w * .49, .437 - drop, z, .039, .033, .32, metal, 'metal');
  }
}

function screen(p, x, y, z, w, h, color = '#56807d') {
  p.detail(x, y, z, w, h, .040, '#4f5e5b', 'metal');
  p.box(x, y + .006, z + .023, w * .87, h * .79, .010, color, 'glass');
}
function plant(p, x, z, up = 0, size = 1) {
  p.round(x, up + .10 * size, z, .18 * size, .20 * size, '#af7b63', 'stone');
  p.round(x, up + .184*size, z, .206*size,.045*size,'#c99276','stone');
  p.round(x, up + .209*size, z, .162*size,.012*size,walnut);
  for (let i=0;i<7;i++) {
    const a = i * 2.4;
    p.leaf(x+Math.sin(a)*size*.061,up+(.298+i*.011)*size,z+Math.cos(a)*size*.061,
      .092*size,.237*size,.052*size,['#387055','#699053','#96ac62'][i%3],a,.84-i*.09);
  }
}
function rug(p, x, z, w, d, paint) {
  p.box(x, .013, z, w, .024, d, paint, 'linen');
  for (const sign of [-1,1]) {
    p.box(x + sign*w*.455,.027,z,.028,.008,d*.84,cream);
    for(let i=-4;i<=4;i++) p.box(x+w*i*.089,.028,z+sign*d*.345,.072,.009,.055,'#e6b166','linen');
  }
  p.box(x, .027, z - d * .41, w * .91, .008, .039, cream);
  p.box(x, .027, z + d * .41, w * .91, .008, .039, cream);
}

const floors = {
  campus: ['#b79a80', 'timber'], school: ['#bcaa80', 'timber'], hospital: ['#afc2ad', 'terrazzo'],
  police: ['#a0aaae', 'stone'], fire: ['#979b93', 'concrete'], airport: ['#a1b8ae', 'terrazzo'],
  market: ['#bba58b', 'terrazzo'], office: ['#b6a394', 'timber'], tower: ['#bfaf96', 'terrazzo'],
  'souvenir-shop': ['#ad957c', 'timber'], 'village-store': ['#b49c77', 'timber']
};

function entryWidth(place) {
  if (place.model === 'village-home') return villageHomeOpening.width;
  if (place.model === 'village-store') return villageShopPlan.opening.width;
  return place.size[0] * .24;
}

function entrySides(place) {
  const [w] = place.size;
  const center = buildingAccess(place).door[0] - place.local[0];
  const halfOpening = entryWidth(place) / 2;
  return [[-w / 2, center - halfOpening], [center + halfOpening, w / 2]];
}

export function interiorFloorSize(place) {
  return [place.size[0] + .12, place.size[1] + .15];
}

export function interiorFloor(k, place, y, floor) {
  const p = pieces(k, y);
  const [w,d] = place.size;
  const housing = ['housing', 'village-home'].includes(place.model);
  const [base, material] = floors[place.id] ?? [
    place.model === 'village-home' ? '#c5a277' : place.id === 'villa-east' ? '#aeba9d' : '#b9a181', 'timber'
  ];
  const paint = place.id === 'tower' ? ['#b6ad91','#bd9d82','#a8b8a4','#bbac9d','#a6adb3'][floor] : base;
  const [width, depth] = interiorFloorSize(place);
  p.box(0, -.09, 0, width, .18, depth, paint, material);
  for (const side of [-1,1]) {
    p.box(side * w * .50, .052, 0, .08, .105, d + .026, cream);
  }
  p.box(0, .052, -d * .50, w, .105, .08, cream);
  for (const [left, right] of entrySides(place)) p.box((left + right) / 2, .052, d * .50, right - left, .105, .08, cream);
  if (housing) rug(p, 0, d * .28, w * .86, d * .28, place.id === 'villa-east' ? '#638d88' : '#9d725d');
  if (place.id === 'fire') for (const x of [-w * .47, -w * .15]) p.box(x, .011, 0, .054, .020, d * .94, '#f0c253');
}

export function interiorWall(k, place, y, side) {
  const p = pieces(k, y);
  const [w,d] = place.size;
  const colored = { hospital: '#cad9cb', fire: '#c99d8b', police: '#aebdcc', airport: '#a7c4bd', school: '#d9bb8e' };
  const home = place.model === 'village-home' || place.model === 'housing';
  const paint = colored[place.id] ?? (home ? '#f0d7af' : '#e0d3bb');
  const accent = home ? colors[Number(place.id.split('-').at(-1)) % colors.length] ?? '#867163'
    : ({ campus:'#326869', school:'#427e84', airport:'#357392', hospital:'#468887', fire:'#b55946', police:'#4e6889' })[place.id] ?? '#876758';
  const back = side === 'back', lateral = side === 'left' || side === 'right';
  const direction = side === 'left' || back ? -1 : 1;
  const height = side === 'front' ? .23 : lateral ? .81 : 1.18;
  const wTo = lateral ? .10 : w + .12, dTo = lateral ? d + .12 : .101;
  const x = lateral ? w * .5 * direction : 0, z = lateral ? 0 : d * .51 * direction;
  if (side === 'front') {
    for (const [left, right] of entrySides(place)) {
      p.box((left + right) / 2, height * .5, z, right - left, height, dTo, paint, 'concrete');
    }
  } else {
    p.box(x, height * .5, z, wTo, height, dTo, paint, 'concrete');
    p.box(x, height + .026, z, wTo + .035, .064, dTo + .035, cream, 'stone');
  }
  if (back || lateral) {
    const at = (up, h, thickness, distance, color, finish) => p.box(
      x - (lateral ? direction * distance : 0), up, z + (back ? distance : 0),
      lateral ? thickness : w - .11, h, lateral ? d - .1 : thickness, color, finish);
    at(.245,.37,.04,.065,accent,home ? 'timber' : 'paint');
    at(.44,.047,.067,.084,cream,'timber');
    at(.09,.11,.07,.085,walnut,'timber');
    if (lateral) for(let i=0;i<4;i++)
      p.box(x-direction*.094,.255,d*(i-1.5)*.234,.025,.309,.034,cream,'timber');
  }
  if (back) for (const s of [-1,1]) {
    const px = w * .26 * s, f = z + .069;
    p.detail(px, .895, f, w * .245, .38, .08, cream, 'timber');
    p.box(px, .895, f + .046, w * .203, .30, .018, '#739594', 'glass');
    p.box(px, .895, f + .059, .034, .31, .024, cream);
    p.box(px, .708, f + .064, w * .263, .055, .15, oak, 'timber');
    p.box(px, .932, f + .061, w*.21,.022,.026,cream);
    p.box(px,1.125,f+.095,w*.29,.045,.064,walnut,'timber');
    if (home) for (const end of [-1,1]) for (let i=0;i<3;i++) {
      const cx = px + end*w*(.12-i*.014);
      p.soft(cx,.869,f+.103+(i%2)*.018,w*.02,.495,.063, i===1 ? cream : accent);
      p.box(cx,.787,f+.144+(i%2)*.018,w*.02,.035,.02,'#d8b271');
    }
    if (w>4 && home) plant(p,px+s*w*.053,f+.086,.74,.68);
    const lampX = s * w * .439;
    p.box(lampX,.92,f,.157,.285,.072,walnut,'timber');
    p.round(lampX,.924,f+.09,.14,.204,'#ffe2a8');
    p.lamp(lampX,.924,f+.16,.108,.16,.026,'#ffdc8c');
  }
}

function bed(p, x, z, w, d, tint) {
  p.detail(x, .116, z, w, .19, d, walnut, 'timber');
  p.soft(x, .238, z, w - .024, .119, d - .022, '#e6dfcc');
  p.soft(x, .303, z + d * .164, w * .97, .067, d * .65, tint);
  p.soft(x, .316, z - d * .302, w * .74, .080, d * .23, '#efdec2');
  p.soft(x,.35,z - d*.113,w*.965,.042,d*.096,'#f6e4c3');
  for (const side of [-1,1]) p.box(x+side*w*.372,.338,z+d*.17,.016,.009,d*.51,'#edc893','linen');
  p.box(x, .141, z + d * .427, w + .026, .080, .041, walnut, 'timber');
  p.box(x, .32, z - d * .498, w, .30, .066, oak, 'timber');
  for (const side of [-1,1]) p.box(x, .346, z + d * (.17 + side * .09), w * .88, .012, .018, '#d8c8ae');
}

function housing(p, place, floor, collection, keep) {
  const [w,d] = place.size, village = place.model === 'village-home';
  const count = place.rooms ?? 5, spacing = village ? w * .48 : .74;
  const tint = place.id === 'villa-east' ? '#7e9b8b' : '#bc977b';
  for (let i = 0; i < count; i++) {
    const at = village ? villageRoom(place, i + 1) : { x: (i - 2) * spacing, z: -d / 2 + 1.21 };
    const color = colors[(i + floor * 2 + (village ? Number(place.id.split('-').at(-1)) : 0)) % colors.length];
    const bedW = Math.min(.74, spacing * .73);
    bed(p, at.x, at.z, bedW, village ? at.bedDepth : 1.68, color);
    const dresserZ = village ? at.dresserZ : -d * .5 + .19;
    const dresserX = village ? at.dresserX : at.x;
    const width = village ? .54 : .48;
    cabinet(p, dresserX, dresserZ, width, .209, .34, tint);
    for (const [slot, souvenir] of (collection[i] ?? []).entries()) {
      keep(souvenir.item, dresserX + (slot - 1) * .15, .419, dresserZ, .75);
    }
    if (!collection[i]?.length) {
      taskLight(p,dresserX+width*.225,.425,dresserZ);
      for(let n=0;n<3;n++) p.box(dresserX-width*.22,.45+n*.036,dresserZ,.174,.033,.131,colors[(n+i)%5]);
    }
    p.box(at.x, .042, village ? dresserZ + .38 : at.z + .68, spacing * .80, .020, .26, tint);

    if (i < count - 1) {
      p.box(at.x + spacing * .50, .36, -d * .28, .053, .72, d * .36, '#bbaa8e');
      p.box(at.x + spacing * .50, .735, -d * .28, .085, .051, d * .36, '#dec9a9', 'timber');
    }
    if (village) {
      const tableX = at.x + (i ? .72 : -.72);
      table(p, tableX, d * .23, .53, .30, .52);
      cup(p,tableX,.554,d*.23);
      chair(p, tableX, d * .33, color, -1, .25);
      plant(p, at.x + (i ? .67 : -.67), -d * .42, 0, .8);
    }
  }
  if (!village) {
    const [liftX, , liftZ] = buildingAccess(place, floor).lift;
    const x = liftX - place.local[0], z = liftZ - place.local[1];
    for (const side of [-1, 1]) p.box(x + side * .40, .64, z, .055, 1.28, .27, '#81908a', 'metal');
    p.box(x, 1.31, z, .855, .06, .27, '#81908a', 'metal');
    p.box(x, .64, z + .15, .86, 1.28, .035, '#74837d', 'metal');
    for (const side of [-1,1]) {
      p.box(x+side*.19,.62,z+.187,.366,1.207,.036,'#92a4a4','metal');
      p.box(x+side*.19,.87,z+.212,.178,.41,.025,'#466568','glass');
    }
    p.box(x,1.203,z+.215,.252,.129,.04,'#2e4846');
    for (let i=0;i<=floor;i++) p.box(x+(i-floor/2)*.055,1.202,z+.241,.024,.071,.012,'#ffdb8c');
    p.box(x+.415,.79,z+.192,.081,.185,.032,cinder);
    for (const s of [-1,1]) p.box(x+.415,.79+s*.041,z+.214,.031,.036,.016,'#ffd499');
  }
}

// Small objects stay on existing worktops, leaving the walking graph untouched.
function notebook(p,x,y,z,cover) {
  p.detail(x,y+.024,z,.26,.048,.32,cover,'timber');
  p.box(x+.014,y+.053,z,.208,.017,.289,'#f9ebce');
  for (let i=0;i<4;i++) p.box(x+.008,y+.064,z-.097+i*.046,.145-i*.009,.005,.011,'#708686');
  p.box(x+.14,y+.035,z,.022,.023,.247,'#e5a33d');
}
function taskLight(p,x,y,z) {
  p.round(x,y+.019,z,.181,.038,walnut,'metal');
  p.round(x,y+.144,z,.026,.26,'#b38243','metal');
  p.round(x,y+.287,z,.188,.107,'#326458','metal');
  p.round(x,y+.23,z,.158,.019,'#fff1be');
  p.lamp(x,y+.214,z,.114,.02,.106,'#ffe1a5');
}
function cup(p,x,y,z) {
  p.round(x,y+.054,z,.099,.108,'#f8ebd4','stone');
  p.round(x,y+.111,z,.078,.008,'#744023');
  p.detail(x+.055,y+.06,z,.044,.051,.031,cream);
}
function workstation(p,x,y,z) {
  p.box(x,y+.018,z,.28,.036,.14,metal,'metal');
  p.box(x,y+.14,z,.046,.24,.053,cinder,'metal');
  screen(p,x,y+.29,z,.51,.29,'#46818b');
  p.box(x,y+.021,z+.19,.32,.042,.11,'#495963','metal');
  for (let i=0;i<3;i++) p.box(x,y+.045,z+.16+i*.029,.287,.006,.012,'#afbebd');
  for (let i=0;i<4;i++) p.box(x-.055+i*.009,y+.35-i*.037,z+.032,.235-i*.027,.016,.009,i?'#dbe4d4':'#ebc471');
}

function campusOrSchool(p, place, w, d) {
  const school = place.id === 'school';
  screen(p, 0, 1.12, -d * .46, w * .30, .42, '#537c70');
  table(p, school ? w*.255 : 0, -d * .33, w * .29, .52, .69);
  p.box(school ? w * .20 : -.67, .744, -d * .33, .15, .036, .18, '#b29d7d');
  if (school) shelf(p, -w * .33, -d * .34, w * .21, 1.12, 1);
  workstation(p,school?w*.27:0,.724,-d*.34);
  plant(p,school?w*.36:w*.09,-d*.33,.724,1);
  for(let i=0;i<3;i++) p.box(-w*.052,1.192-i*.069,-d*.46+.033,w*(.10-i*.016),.021,.012,'#f3e4bd');
  if (school) {
    for (const [x, seatZ, facing] of seatsFor('school', w, d)) {
      const z = seatZ - .42;
      table(p, x, z, w * .15, .39, .54);
      chair(p, x, seatZ, '#729690', facing, .51, .17);
      notebook(p,x+.06,.574,z,'#c58d53');
    }
  } else {
    for (const x of [-w * .22, w * .22]) {
      const z = d * .10;
      rug(p, x, z, w * .33, d * .48, x < 0 ? '#849584' : '#b99777');
      table(p, x, z, w * .22, .90, .67);
      for (const side of [-1,1]) {
        for (const pos of [-.83,0,.83]) {
          chair(p,x+pos,z+side*.71,side>0?'#53877e':'#bf7956',-side,.51);
          notebook(p,x+pos,.704,z+side*.239,side>0?'#ac6a4d':'#438891');
        }
        taskLight(p,x+side*1.21,.704,z);
      }
      plant(p,x, z,.704,1.08);
      shelf(p,x,d*-.4, w*.28, 1.17, x<0?2:4);
      plant(p,x+Math.sign(x)*w*.165,-d*.36,0,2.4);
    }
    for(const side of [-1,1]) {
      const x = side*w*.335;
      table(p,x,d*.39,w*.19,.50,.76);
      workstation(p,x,.794,d*.378);
      taskLight(p,x-.86,.794,d*.39);
      plant(p,x+.85,d*.39,.794,1.3);
    }
    rug(p,0,-d*.17,w*.17,d*.32,'#437777');
  }
}

function clinic(p,w,d) {
  table(p, w * .26, d * .28, w * .32, .48, .73, '#97afa4');
  workstation(p,w*.30,.764,d*.27);
  plant(p,w*.39,d*.28,.764,1.12);
  notebook(p,w*.175,.764,d*.28,'#5f8b83');
  for (let i=0;i<6;i++) {
    const at = -w*.32 + (i-2.5)*.218;
    p.round(at,.877,-d*.37,.133,.195,cream);
    p.round(at,.989,-d*.37,.14,.04,i%2?'#589186':'#c25842');
    p.box(at,.88,-d*.37+.065,.111,.051,.016,'#688f9b');
  }
  p.box(0,.88,-d*.44,.79,.79,.07,cream);
  p.box(0,.88,-d*.44+.047,.16,.56,.032,'#c45142');
  p.box(0,.88,-d*.44+.055,.56,.16,.032,'#c45142');
  for (const z of [-d * .13, d * .16]) bench(p, -w * .28, z, w * .31, '#708e88', true, .162);
  cabinet(p, -w * .32, -d * .37, w * .23, .32, .70, '#b5c7b0');
  const x = w * .28,z = -d * .27;
  bed(p, x, z, .57, 1.42, '#91ac9d');
  p.round(x + .48, .52, z, .32, .060, metal, 'metal');
  p.box(x + .48, .26, z, .044, .52, .044, metal, 'metal');
  for (let i = 0; i < 9; i++) p.detail(x - .46, .78, z + (i - 4) * .127,
    .047 + i % 2 * .020, .71, .13, '#b8c8b4');
  p.box(x - .46, 1.16, z, .053, .044, 1.20, metal, 'metal');
  screen(p, x + .43, .91, z - .63, .29, .22, '#659685');
  p.round(x + .45, .539, z - .57, .10, .050, metal, 'metal');
}

function service(p,place,w,d) {
  const fire = place.id === 'fire';
  table(p, w * .26, d * .09, w * .43, .64, .73, fire ? '#a57d68' : '#879aa5');
  workstation(p,w*.33,.764,d*.061);
  notebook(p,w*.158,.764,d*.086,fire?'#ba5343':'#385688');
  chair(p,w * .23,d * .02 - .41, fire ? '#b38066' : '#738c93');
  if (fire) {
    for (let i = 0; i < 3; i++) {
      const x = w * .08 + i * w * .146;
      cabinet(p,x,-d * .37,.49,.30,1.02,'#ad7963');
      p.round(x,.10,-d * .21,.15,.17,'#4c5658');
      p.round(x + .11,.64,-d * .22,.17,.13,'#deb168');
    }
    p.box(-w * .46,.65,-d * .23,.078,.51,.84,'#b58161','metal');
    p.box(-w * .39,.89,-d * .25,.17,.08,.82,metal,'metal');
  } else {
    shelf(p,w * .30,-d * .37,w * .30,1.08,3);
    bench(p,-w * .28,-d * .24,w * .28,'#739594');
    cabinet(p,-w * .20,-d * .41,.43,.31,.81,'#96a39a');
  }
}

function airport(p,w,d) {
  for (const [x, z] of seatsFor('airport', w, d)) bench(p, x, z, .54, '#719b90', true, .162);
  for (const side of [-1, 1]) {
    p.box(side * w * .21,.55,-d * .31,w * .18,.018,.048,metal,'metal');
  }
  cabinet(p,.60,d * .31,1.0,.35,.67,'#b1ae9a');
  screen(p,.63,.86,d * .23,.26,.16);
  for(let i=0;i<3;i++) p.box(.52,.838-i*.077,-d*.45+.031,.21,.025,.012,'#f2d078');
  screen(p,-.10,1.14,-d * .45,.98,.28,'#4f7473');
  for (let i = 0; i < 4; i++) {
    p.box(-.41 + i * .19,1.174,-d * .45+.027,.116,.017,.006,'#c8e1ae');
    p.box(-.41 + i * .19,1.111,-d * .45+.027,.094,.014,.006,'#efdc9e');
  }
  p.detail(w * .42,.16,-.16,.18,.27,.22,'#a78068');
  p.box(w * .42,.33,-.16,.065,.030,.032,metal);
}

function market(p,w,d) {
  for (const side of [-1,1]) {
    const x = side * w * .34;
    cabinet(p,x,-d * .22,w * .21,.67,.58,side < 0 ? '#ae7d60' : '#9e8c64');
    for (let row = 0; row < 3; row++) {
      const px = x + (row - 1) * .35;
      p.detail(px,.676,-d * .22,.28,.07,.30,'#947960','metal');
      for (let n = 0; n < 4; n++) p.round(px + (n % 2 ? .060 : -.060),.723,-d * .22 + (n > 1 ? .067 : -.067),
        .085,.058,['#cf9367','#d7b66e','#77996b'][row]);
    }
    p.box(x,.87,-d * .15,w * .22,.30,.018,'#7da4a0','glass');
    table(p,x,d * .26,w * .19,.60,.58);
    for (const diner of [-1,1]) {
      const bx = x+diner*w*.062;
      p.round(bx,.66,d*.26,.261,.093,'#ebddb9','stone');
      p.round(bx,.71,d*.26,.219,.013,'#bc7336');
      for (let i=0;i<3;i++) p.round(bx-.045+i*.043,.726,d*.26,.04,.028,'#70954a');
    }
    cup(p,x,.614,d*.26);

  }
  for (const [x,z,facing] of seatsFor('market', w, d)) chair(p,x,z,'#8d9b76',facing,.51,.17);
  const z = -d * .39;
  cabinet(p,0,z,w * .21,.40,.58,'#a08471');
  p.round(.21,.684,z,.29,.11,'#5b6564','metal');
  p.round(.21,.747,z,.084,.030,'#9cb2a9','metal');
  p.round(-.27,.699,z,.16,.16,'#736b5e','metal');
}

function office(p,w,d) {
  for (const [x,z,facing] of seatsFor('office', w, d)) chair(p,x,z,'#688e84',facing,.51,.17);
  for (const side of [-1,1]) {
    table(p,side * w * .26,-d * .13,w * .28,.70,.66);
    workstation(p,side*w*.26,.694,-d*.17);
    cup(p,side*w*.26+.4,.694,-d*.09);
    taskLight(p,side*w*.26-.46,.694,-d*.16);

  }
  shelf(p,-w * .30,-d * .39,w * .26,1.10,6);
  table(p,w * .26,d * .30,w * .29,.53,.56);
  p.round(w * .32,.65,d * .30,.135,.062,'#a37559','stone');
  plant(p,w * .40,-d * .37,0,1.4);
}

function pottery(p,w,d,keep) {
  const items = ['wind-lion','pottery','bingata'];
  for (const [i,id] of items.entries()) {
    const x = (i - 1) * w * .24;
    cabinet(p,x,-d * .30,.62,.41,.57,'#a3795a');
    keep(id,x,.642,-d*.30,1.1);
  }
  table(p,-w * .28,d * .22,.54,.39,.53);
  p.round(-w * .29,.59,d * .22,.35,.058,metal,'metal');
  p.round(-w * .29,.662,d * .22,.19,.13,'#b18866','stone');
  cabinet(p,w * .31,d * .18,.69,.39,.62,'#a98f69');
  shelf(p,-w * .43,-d * .02,.33,.94,4,false);
}

function tower(p,w,d,floor) {
  const paint = ['#a48c70','#78978b','#a39c77','#9584a1','#8ea4a4'][floor];
  if (floor === 4) {
    for (const s of [-1,1]) {
      p.box(s * w *.22,.56,-d*.41,w*.41,1.12,.043,'#8fadb3','glass');
      p.box(s * w *.22,1.18,-d*.41,w*.42,.088,.10,'#bdc8be','metal');
      for (let i=-2;i<=2;i++) p.box(s*w*.22+i*w*.073,.55,-d*.37,.061,1.11,.052,'#c3cac0','metal');
      bench(p,s*w*.24,d*.11,w*.28,paint);
      p.round(s*w*.31,.49,-d*.28,.046,.64,metal,'metal');
      screen(p,s*w*.31,.84,-d*.28,.26,.14);
    }
    rug(p,0,0,w*.28,d*.40,'#7f9295');
    return;
  }
  if (floor === 3) {
    for(const s of [-1,1]) {
      rug(p,s*w*.25,-d*.06,w*.34,d*.62,s>0?'#7e9a83':'#b69991');
      bench(p,s*w*.26,-d*.28,w*.25,paint);
      table(p,s*w*.25,d*.06,1.08,.62,.39);
      p.round(s*w*.25,.461,d*.06,.15,.087,cream,'stone');
    }
    plant(p,0,-d*.31,0,1.4);
    return;
  }
  for (const side of [-1,1]) {
    if (floor === 1) {
      shelf(p,side*w*.26,-d*.29,w*.29,1.19,side+3);
      table(p,side*w*.28,d*.03,1.26,.70,.69);
      notebook(p,side*w*.28,.724,d*.05,'#b7987d');
      taskLight(p,side*w*.28+.39,.724,d*.03);
    } else {
      cabinet(p,side*w*.24,-d*.23,w*.27,.72,.64,paint);
      for (let i=0;i<5;i++) {
        p.detail(side*w*.24+(i-2)*w*.043,.767,-d*.23,.19,.22,.23,colors[(i+floor)%colors.length]);
        p.box(side*w*.24+(i-2)*w*.043,.786,-d*.23+.124,.120,.058,.012,cream);
      }
    }
  }
  table(p,w*.16,d*.30,w*.32,.50,.73,'#a1af93');
  workstation(p,w*.224,.764,d*.29);
  for (let i=0;i<5;i++) p.box(-w*.28+i*.16,.019,d*.30,.028,.030,.59,'#b5a183');
}

export function buildVillageShopFurniture(k, floor) {
  const p = pieces(k, floor);
  const { goods, register, prep, tea, stools } = villageShopPlan;
  shelf(p, goods.x, goods.z, goods.width, 1.32, 2, false);
  cabinet(p, register.x, register.z, register.width, register.depth, .71, '#ab9876');
  screen(p, register.x + .18, .94, register.z - .03, .23, .17, '#79a19b');
  p.box(register.x - .22, .816, register.z, .23, .051, .16, '#e6d4ad', 'stone');

  table(p, prep.x, prep.z, prep.width, prep.depth, .74);
  p.detail(prep.x - .36, .80, prep.z, .32, .047, .205, '#9c7355', 'timber');
  for (let i = 0; i < 3; i++) {
    const x = prep.x + i * .165;
    p.box(x, .819, prep.z, .135, .089, .155, '#c19c69', 'timber');
    p.box(x, .874, prep.z, .142, .024, .163, ['#d2aa82', '#86a492', '#b67d6d'][i]);
  }

  table(p, tea.x, tea.z, tea.width, tea.depth, .58, '#aa805f');
  p.round(tea.x, .689, tea.z, .137, .14, '#74a19a', 'stone');
  p.round(tea.x, .774, tea.z, .087, .035, '#bbd2bd', 'stone');
  for (const [x, z] of stools) {
    p.round(x, .315, z, .29, .057, '#af7759', 'timber');
    p.round(x, .147, z, .084, .29, walnut, 'timber');
    p.round(x, .033, z, .215, .051, walnut, 'timber');
    p.round(x, .655, tea.z + .013, .077, .079, '#e1dcc5', 'stone');
  }
  for (const x of [-.84, .84]) {
    p.round(x, 1.67, -.36, .22, .077, '#b58862', 'metal');
    p.lamp(x, 1.63, -.36, .14, .047, .14, '#ffdd9b');
  }
}

export function buildInterior(k, place, y, floor, collection, keepsake) {
  const p = pieces(k, y), [w,d] = place.size;
  interiorFloor(k, place, y, floor);
  const prop = (item,x,up,z,scale) => keepsake(k,item,x,y+up,z,scale);
  if (place.model === 'housing' || place.model === 'village-home') housing(p, place, floor, collection, prop);
  else if (place.id === 'tower') tower(p,w,d,floor);
  else if (place.id === 'campus' || place.id === 'school') campusOrSchool(p,place,w,d);
  else if (place.id === 'hospital') clinic(p,w,d);
  else if (place.id === 'fire' || place.id === 'police') service(p,place,w,d);
  else if (place.id === 'airport') airport(p,w,d);
  else if (place.id === 'market') market(p,w,d);
  else if (place.id === 'office') office(p,w,d);
  else if (place.id === 'souvenir-shop') pottery(p,w,d,prop);
  else if (place.model === 'village-store') {
    buildVillageShopFurniture(k, y);
    return;
  }

}

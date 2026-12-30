import { workbench, petCorner, travelMiniatures } from './home-studio.js';
import { readJournal } from './resident-journal.js';
import { journalWall } from './interior-journal.js';
import { good } from './home-goods.js';
import { homeItem, bedX, homeStyle } from './resident-home.js';
import { schoolSeating, seatsFor } from './seat-layout.js';
import { villageHomeOpening, villageRoom, villageShopPlan } from './village-layout.js';
import { terraces } from './terraces.js';
import { buildingAccess } from './places.js';

const oak = '#a38265', walnut = '#765847', cream = '#efe2c9', metal = '#667477', cinder = '#617575';
const colors = ['#b78572', '#7e9d8b', '#ab915f', '#7695a8', '#9a7990'];

function pieces(k, y, offsetZ = 0) {
  return {
    seat(x,z,height,facing){
      k.visitorSeats?.push({x,z:z+offsetZ,height,facing});
    },
    box(x, up, z, w, h, d, color, surface = 'paint') {
      k.part('box', x, y + up, z + offsetZ, w, h, d, color, 0, 0, surface);
    },
    soft(x, up, z, w, h, d, color) {
      k.part('cushion', x, y + up, z + offsetZ, w, h, d, color, 0, 0, 'linen');
    },
    leaf(x, up, z, w, h, d, color, angle, tilt) {
      k.part('canopy', x, y + up, z + offsetZ, w, h, d, color, angle, tilt);
    },
    detail(x, up, z, w, h, d, color, surface = 'paint') {
      k.part('masonry', x, y + up, z + offsetZ, w, h, d, color, 0, 0, surface);
    },
    round(x, up, z, w, h, color, surface = 'paint', tilt = 0) {
      k.part('cylinder', x, y + up, z + offsetZ, w, h, w, color, 0, tilt, surface);
    },
    lamp(x, up, z, w, h, d, color) { k.lamp(x, y + up, z + offsetZ, w, h, d, color); }
  };
}

function table(p, x, z, w, d, height = .66, wood = oak, surface = 'timber') {
  p.detail(x, height, z, w, .068, d, wood, surface);
  p.box(x, height - .09, z, w * .91, .10, d * .89, wood, surface);
  for (const xx of [-1, 1]) for (const zz of [-1, 1]) {
    p.box(x + xx * w * .42, (height - .10) * .5, z + zz * d * .39, .052, height - .10, .054, wood, surface);
  }
}

function chair(p, x, z, paint, facing = 1, width = .36, drop = 0, available=true) {
  // Tiny decorative chairs and the occupied classroom desks are not public seats.
  if(available&&width>=.36)p.seat(x,z,.391-drop,facing);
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
  const count=Math.max(1,Math.floor(w/.62));
  for(let i=0;i<count;i++)p.seat(x+w*((i+.5)/count-.5),z,.382-drop,1);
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
  const center = place.occupant ? 0 : buildingAccess(place).door[0] - place.local[0];
  const halfOpening = place.occupant ? .72 : entryWidth(place) / 2;
  return [[-w / 2, center - halfOpening], [center + halfOpening, w / 2]];
}

// The front part of the original lot now holds the outdoor entrance.
// Move only the front wall. Keep the rear wall and seats in world space.
export function interiorShell(place) {
  if (place.id === 'campus') {
    const [x,z,w,d] = terraces.campus.lot;
    return { ...place, local:[x,z], size:[w-.12,d-.15] };
  }
  if (place.id !== 'school' && place.id !== 'hospital') return place;
  const [,cz,,depth] = terraces[place.id].lot;
  const [x,z] = place.local, [w,d] = place.size;
  const inset = z + interiorFloorSize(place)[1]/2 - (cz + depth/2);
  return { ...place, local:[x,z-inset/2], size:[w,d-inset] };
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
  const style = place.occupant && homeStyle(place.occupant);
  p.box(0, -.09, 0, width, .18, depth, style?.floor ?? paint, style?.name==='工業' ? 'concrete' : material);
  for (const side of [-1,1]) {
    p.box(side * w * .50, .052, 0, .08, .105, d + .026, cream);
  }
  p.box(0, .052, -d * .50, w, .105, .08, cream);
  for (const [left, right] of entrySides(place)) p.box((left + right) / 2, .052, d * .50, right - left, .105, .08, cream);
  if (housing && !place.occupant) rug(p, 0, d * .28, w * .86, d * .28, place.id === 'villa-east' ? '#638d88' : '#9d725d');
  if (place.id === 'fire') for (const x of [-w * .47, -w * .15]) p.box(x, .011, 0, .054, .020, d * .94, '#f0c253');
}

// A shallow layered view, attached to the removable wall. The horizon and
// lit details share the existing facade batches, including the night switch.
function windowScene(p, place, x, z, width, side) {
  const harbor = ['airport','market','souvenir-shop'].includes(place.id);
  const village = place.model === 'village-home' || place.model === 'village-store';
  const garden = ['school','campus','hospital'].includes(place.id);
  const sky = harbor ? '#add5e0' : garden ? '#c1d8d2' : '#b5cbdc';
  const patch = (u, y, layer, w, h, color) =>
    p.box(x + u * width, y, z + layer, w * width, h, .004, color);
  patch(0,.894,.059,1,.294,sky);
  p.lamp(x,.894,z+.063,width,.294,.003,'#293e61');
  patch(0,.79,.067,1,.084,harbor ? '#4a97ad' : garden || village ? '#679380' : '#7a98a6');
  if (harbor) {
    for (let i = 0; i < 3; i++) {
      patch(side * (i * .24 - .26), .762 + .023 * i, .071, .12, .007, '#bfe0dc');
    }
    const mast = -.22 * side;
    patch(mast,.865,.073,.014,.126,walnut);
    patch(mast,.816,.078,.20,.019,'#b8573a');
    for (let i = 0; i < 4; i++) patch(mast + .012 * i, .842 + i * .019, .079, .119 - i * .024, .019, cream);
    p.lamp(x + mast * width,.937,z+.079,.014,.014,.006,'#ffdaa0');
  } else {
    for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) / 6;
      const h = .058 + .026 * ((i * 3 + side + place.id.length) % (village ? 2 : 5));
      const facade = village ? '#f2d5af' : i % 2 ? '#507080' : '#678894';
      if (garden) {
        p.leaf(x + u * width,.801 + h * .19,z + .074, width * .195, h + .043, .018,
          ['#477668','#83a273','#668865'][i % 3],0,0);
      } else {
        patch(u,.79 + h / 2,.072,.152,h,facade);
        if (village) patch(u,.798 + h,.077,.16,.021,'#b96549');
        if (i % 3 !== 1) p.lamp(x + u * width,.79 + h * .67,z+.079,width * .052,.013,.005,'#ffda90');
      }
    }
  }
  for (const end of [-1, 1]) patch(end * .5,.895,.085,.018,.307,'#b89c73');
}

export function interiorWall(k, place, y, side) {
  const p = pieces(k, y);
  const [w,d] = place.size;
  const colored = { hospital: '#cad9cb', fire: '#c99d8b', police: '#aebdcc', airport: '#a7c4bd', school: '#d9bb8e' };
  const home = place.model === 'village-home' || place.model === 'housing';
  const paint = good(place.occupant?.furnishings?.wall)?.color ?? (place.occupant && homeStyle(place.occupant).wall) ?? colored[place.id] ?? (home ? '#f0d7af' : '#e0d3bb');
  const accent = place.occupant ? suiteTint(place.occupant) : home ? colors[Number(place.id.split('-').at(-1)) % colors.length] ?? '#867163'
    : ({ campus:'#326869', school:'#427e84', airport:'#357392', hospital:'#468887', fire:'#b55946', police:'#4e6889' })[place.id] ?? '#876758';
  const back = side === 'back', lateral = side === 'left' || side === 'right';
  const direction = side === 'left' || back ? -1 : 1;
  const height = side === 'front' ? .23 : lateral ? .81 : 1.18;
  const wTo = lateral ? .10 : w + .12, dTo = lateral ? d + .12 : .101;
  const x = lateral ? w * .5 * direction : 0, z = lateral ? 0 : d * .51 * direction;
  if (place.occupant && side === 'left') {
    for (const [cz,span] of [[-2.31,1.03],[1.41,2.83]]) {
      p.box(x,.419,cz,.097,.838,span,paint);
      p.box(x,.852,cz,.13,.052,span,walnut);
    }
    return;
  }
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
  if (back && place.occupant) {
    const {wood,trim}=homeStyle(place.occupant);
    journalWall(k,y,z,readJournal(place.occupant.id),wood,trim,accent);
  }
  if (back) for (const s of [-1,1]) {
    const px = (place.occupant ? 1.92 : w*.26) * s, f = z + .069;
    p.detail(px, .895, f, w * .245, .38, .08, cream, 'timber');
    p.box(px, .895, f + .046, w * .203, .30, .018, '#739594', 'glass');
    if (place.occupant) {
      p.box(px,.88,f+.057,1.92,.296,.009,'#95cad4');
      p.box(px,.792,f+.064,1.899,.102,.01,'#408899');
      for (let i=0;i<9;i++) {
        const h=.05+.105*(1+Math.sin(i*1.75+s))*.5;
        p.box(px+(i-4)*.207,.841+h/2,f+.072,.201,h,.012,i%2?'#698687':'#456876');
      }
      p.round(px+.47,.993,f+.089,.075,.055,'#ffe0a2');
    }
    if (!place.occupant) windowScene(p, place, px, f, w * .201, s);
    p.box(px, .895, f + .087, .034, .31, .021, cream);
    p.box(px, .708, f + .064, w * .263, .055, .15, oak, 'timber');
    p.box(px, .932, f + .085, w*.21,.022,.014,cream);
    p.box(px,1.125,f+.095,w*.29,.045,.064,walnut,'timber');
    if (!home) {
      // Shallow timber valances fit behind the furniture on the cutaway wall.
      p.box(px, 1.079, f + .104, w * .241, .067, .045, accent);
      p.box(px, 1.044, f + .127, w * .244, .022, .036, '#e3c492', 'timber');
    }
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
  const teacherZ = school ? -1.865 : -d * .33;
  screen(p, 0, 1.12, -d * .46, w * .30, .42, '#537c70');
  table(p, school ? w*.255 : 0, teacherZ, w * .29, school ? .33 : .52, .69);
  p.box(school ? w * .20 : -.67, .744, teacherZ, .15, .036, .18, '#b29d7d');
  if (school) shelf(p, -w * .33, teacherZ, w * .21, 1.12, 1);
  workstation(p,school?w*.27:0,.724,teacherZ-d*.01);
  plant(p,school?w*.36:w*.09,teacherZ,.724,1);
  for(let i=0;i<3;i++) p.box(-w*.052,1.192-i*.069,-d*.46+.033,w*(.10-i*.016),.021,.012,'#f3e4bd');
  // A pair of scales sketched in chalk beside the lesson notes.
  const boardX = w * .067, face = -d * .46 + .034;
  p.box(boardX,1.114,face,.018,.207,.011,cream);
  p.box(boardX,1.02,face,.151,.019,.012,cream);
  p.box(boardX,1.188,face,w * .072,.017,.012,'#f8cf89');
  for (const sign of [-1,1]) {
    const pan = boardX + sign * w * .03;
    p.box(pan,1.142,face,.011,.083,.010,cream);
    p.box(pan,1.097,face,w * .022,.021,.012,'#f8cf89');
  }
  p.box(0,.931,face+.031,w*.297,.035,.09,oak,'timber');
  p.box(w*.086,.956,face+.056,.12,.016,.016,cream);
  if (school) {
    for (const [x,z,facing] of schoolSeating(w).observers) chair(p,x,z,'#507e85',facing,.49,.17);
    for (const [x, seatZ, facing] of seatsFor('school', w, d)) {
      const z = seatZ - .38;
      table(p, x, z, w * .15, .33, .54);
      const publicSeat=schoolSeating(w).residents.some(([u,v])=>u===x&&v===seatZ);
      chair(p, x, seatZ, '#729690', facing, .51, .17,publicSeat);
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
      shelf(p,x*1.19,d*-.4, w*.226, 1.17, x<0?2:4);
      plant(p,x+Math.sign(x)*w*.189,-d*.36,0,2.4);
    }
    for(const side of [-1,1]) {
      const x = side*w*.335;
      table(p,x,d*.39,w*.19,.50,.76);
      workstation(p,x,.794,d*.378);
      taskLight(p,x-.86,.794,d*.39);
      plant(p,x+.85,d*.39,.794,1.3);
    }
    rug(p,0,-d*.151,w*.094,d*.29,'#437777');
  }
}

function clinic(p,w,d,walk) {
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
  for (const z of [-d * .13, d * .16]) bench(p, walk ? -w*.055 : -w*.28, z, w * .31, '#708e88', true, .162);
  cabinet(p, -w * .32, -d * .37, w * .23, .32, .70, '#b5c7b0');
  const x = w * .28,z = -d * .27;
  bed(p, x, z, .57, 1.42, '#91ac9d');
  p.round(x + .48, .52, z, .32, .060, metal, 'metal');
  p.box(x + .48, .26, z, .044, .52, .044, metal, 'metal');
  for (let i = 0; i < 9; i++) p.detail(x - .46, .78, z + (i - 4) * .127,
    .047 + i % 2 * .020, .71, .13, '#b8c8b4');
  p.box(x - .46, 1.16, z, .053, .044, 1.20, metal, 'metal');
  screen(p, x + .43, .91, z - .63, .29, .22, '#659685');
  p.round(x + .43, .033, z - .66, .22, .050, metal, 'metal');
  p.box(x + .43, .46, z - .66, .038, .84, .036, metal, 'metal');
  for (const end of [-1,1]) {
    p.box(x - .46, .589, z + end * .562, .041, 1.151, .041, metal, 'metal');
    p.box(x - .46, .038, z + end * .562, .24, .056, .076, metal, 'metal');
  }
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
      p.box(x,.55,-d * .256,.445,.057,.422,walnut,'timber');
      p.box(x,.038,-d * .255,.445,.058,.444,walnut,'timber');
      p.round(x,.149,-d * .21,.15,.17,'#4c5658');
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

function market(p,w,d,walk) {
  for (const side of [-1,1]) {
    const x = side * w * .34;
    cabinet(p,x,-d * .22,w * .21,.67,.58,side < 0 ? '#ae7d60' : '#9e8c64');
    for (let row = 0; row < 3; row++) {
      const px = x + (row - 1) * .35;
      p.detail(px,.676,-d * .22,.28,.07,.30,'#947960','metal');
      for (let n = 0; n < 4; n++) p.round(px + (n % 2 ? .060 : -.060),.723,-d * .22 + (n > 1 ? .067 : -.067),
        .085,.058,['#cf9367','#d7b66e','#77996b'][row]);
    }
    const front = -d * .15;
    p.box(x,.819,front,w * .205,.294,.018,'#7da4a0','glass');
    for (const sign of [-1, 1]) p.box(x + sign*w*.10,.819,front,.051,.332,.064,metal,'metal');
    p.box(x,.981,front-.070,w * .211,.043,.208,walnut,'timber');
    p.box(x,.683,front,w * .211,.052,.074,'#bb9158','metal');
    p.lamp(x,.957,front-.066,w*.191,.013,.048,'#ffe6ad');
    for (let row = -1; row <= 1; row++) {
      p.box(x + row*.406,.804,front+.019,.29,.105,.016,cream);
      p.box(x + row*.406,.804,front+.031,.174,.031,.013,['#b45727','#b18934','#4f8659'][row+1]);
    }
    if(walk&&side<0)continue;
    table(p,x,d * .26,w * .19,.60,.58);
    for (const diner of [-1,1]) {
      const bx = x+diner*w*.062;
      p.round(bx,.66,d*.26,.261,.093,'#ebddb9','stone');
      p.round(bx,.71,d*.26,.219,.013,'#bc7336');
      for (let i=0;i<3;i++) p.round(bx-.045+i*.043,.726,d*.26,.04,.028,'#70954a');
    }
    cup(p,x,.614,d*.26);

  }
  for (const [x,z,facing] of seatsFor('market', w, d)) if(!walk||x>0)chair(p,x,z,'#8d9b76',facing,.51,.17);
  const z = -d * .39;
  cabinet(p,0,z,w * .21,.40,.58,'#a08471');
  p.round(.21,.684,z,.29,.11,'#5b6564','metal');
  p.round(.21,.747,z,.084,.030,'#9cb2a9','metal');
  p.round(-.27,.699,z,.16,.16,'#736b5e','metal');
}

function office(p,w,d,walk) {
  for (const [x,z,facing] of seatsFor('office', w, d)) if(!walk||x>0)chair(p,x,z,'#688e84',facing,.51,.17);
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

function pottery(p,w,d,keep,walk) {
  const items = ['wind-lion','pottery','bingata'];
  for (const [i,id] of items.entries()) {
    const x = (i - 1) * w * .24;
    cabinet(p,x,-d * .30,.62,.41,.57,'#a3795a');
    keep(id,x,.642,-d*.30,1.1);
  }
  if(!walk){
    table(p,-w * .28,d * .22,.54,.39,.53);
    p.round(-w * .29,.59,d * .22,.35,.058,metal,'metal');
    p.round(-w * .29,.662,d * .22,.19,.13,'#b18866','stone');
  }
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
      bench(p,s*w*.24,s<0 ? -d*.143 : d*.11,w*.28,paint);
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
      const tableZ=s<0 ? -d*.146 : d*.06;
      table(p,s*w*.25,tableZ,1.08,.62,.39);
      p.round(s*w*.25,.461,tableZ,.15,.087,cream,'stone');
    }
    plant(p,0,-d*.31,0,1.4);
    return;
  }
  for (const side of [-1,1]) {
    if (floor === 1) {
      shelf(p,side*w*.26,-d*.29,w*.29,1.19,side+3);
      // The west lift discharges towards the centre aisle on every floor.
      const readingZ=side<0 ? -d*.146 : d*.03;
      table(p,side*w*.28,readingZ,1.26,.70,.69);
      notebook(p,side*w*.28,.724,readingZ+d*.02,'#b7987d');
      taskLight(p,side*w*.28+.39,.724,readingZ);
    } else {
      // An illuminated display niche sits wholly on the existing shop counter.
      const cx = side*w*.24, cz = -d*.23;
      cabinet(p,cx,cz,w*.27,.72,.64,paint);
      for (const end of [-1,1]) p.box(cx + end*w*.122,.968,cz-.20,.044,.505,.057,metal,'metal');
      p.box(cx,1.222,cz-.155,w*.261,.062,.264,walnut,'timber');
      p.lamp(cx,1.184,cz-.115,w*.235,.021,.075,'#ffeac9');
      p.box(cx,.76,cz,w*.239,.077,.399,'#d5b880','timber');
      for (let i=0;i<5;i++) {
        const px = cx + (i-2)*w*.043, h = .18 + (i%3) * .046;
        p.detail(px,.794+h/2,cz,.19,h,.23,colors[(i+floor)%colors.length]);
        p.box(px,.803+h/2,cz+.118,.120,.058,.012,cream);
        p.box(px,.806+h,cz,.205,.033,.236,paint,'timber');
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
  for (let row=0; row<3; row++) {
    const up = .083 + 1.22 * row / 3;
    p.box(goods.x,up,goods.z+.141,goods.width-.08,.045,.029,'#b47f54','timber');
    for (let col=-1; col<=1; col++) {
      const cx = goods.x + col*.486;
      p.box(cx,up,goods.z+.155,.168,.048,.017,cream);
      p.box(cx,up+.205,goods.z-.096,.314,.133,.049,colors[row+col+1]);
    }
  }
  p.box(goods.x,1.352,goods.z,goods.width+.069,.063,.335,'#784730','timber');
  cabinet(p, register.x, register.z, register.width, register.depth, .71, '#ab9876');
  p.box(register.x + .18, .842, register.z - .036, .087, .105, .043, metal, 'metal');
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
    p.seat(x,z,.3435,tea.z>z?1:-1);
    p.round(x, .315, z, .29, .057, '#af7759', 'timber');
    p.round(x, .147, z, .084, .29, walnut, 'timber');
    p.round(x, .033, z, .215, .051, walnut, 'timber');
    p.round(x, .655, tea.z + .013, .077, .079, '#e1dcc5', 'stone');
  }
  for (const side of [-1,1]) {
    const x = goods.x + side * goods.width * .298;
    p.box(x, 1.354, goods.z + .166, .053, .042, .142, metal, 'metal');
    p.round(x, 1.315, goods.z + .222, .156, .077, '#b58862', 'metal');
    p.lamp(x, 1.279, goods.z + .222, .102, .037, .102, '#ffdd9b');
  }
}

export function buildInterior(k, place, y, floor, collection, keepsake, shell = interiorShell(place)) {
  const offsetZ = shell === place ? 0 : place.local[1] - shell.local[1];
  const p = pieces(k, y, offsetZ), [w,d] = place.size;
  interiorFloor(k, shell, y, floor);
  const prop = (item,x,up,z,scale) => keepsake(k,item,x,y+up,z,scale);
  if (place.occupant) furnishSuite(k, p, y, place.occupant, collection[place.occupant.room - 1] ?? [], prop);
  else if (place.model === 'housing' || place.model === 'village-home') housing(p, place, floor, collection, prop);
  else if (place.id === 'tower') tower(p,w,d,floor);
  else if (place.id === 'campus') campusOrSchool(p,place,...shell.size);
  else if (place.id === 'school') campusOrSchool(p,place,w,d);
  else if (place.id === 'hospital') clinic(p,w,d,place.walking);
  else if (place.id === 'fire' || place.id === 'police') service(p,place,w,d);
  else if (place.id === 'airport') airport(p,w,d);
  else if (place.id === 'market') market(p,w,d,place.walking);
  else if (place.id === 'office') office(p,w,d,place.walking);
  else if (place.id === 'souvenir-shop') pottery(p,w,d,prop,place.walking);
  else if (place.model === 'village-store') {
    buildVillageShopFurniture(k, y);
    return;
  }

}

function suiteTint(person) {
  return ['#427c81','#bc6751','#578464','#596c97','#ce913c','#a25f79','#378f86'][Number(person.id.slice(-2)) % 7];
}

function displayModel(k, p, y, item, tint) {
  const x = .36, z = -2.35, base = .63;
  const red = '#cc4932', navy = '#254b60', gold = '#f0ae46';
  const shape = (type, dx, dy, dz, w, h, d, color) =>
    k.part(type, x+dx, y+base+dy, z+dz, w, h, d, color);
  const box = (...args) => shape('masonry', ...args);
  const ring = (dx, dy, dz, size, color) => shape('hoop', dx, dy, dz, size, size, .24, color);
  const wheel = dx => ring(dx,.132,.045,.23,navy);
  p.detail(x,base-.023,z,1.14,.046,.55,'#eddab8','timber');
  switch (item) {
    case '星環夜燈':
      p.round(x,base+.034,z,.417,.068,walnut);
      p.round(x,base+.16,z,.038,.26,gold);
      shape('sphere',0,.422,0,.377,.377,.377,gold);
      k.part('hoop',x,y+base+.422,z,.684,.684,.257,cream,0,1.18);
      p.lamp(x,base+.422,z+.187,.123,.105,.02,'#fff0ba');
      break;
    case '籃球':
      shape('sphere',0,.243,0,.49,.49,.49,'#df7133');
      for (const a of [0,Math.PI/2]) k.part('hoop',x,y+base+.243,z,.49,.49,.12,navy,a,Math.PI/4);
      break;
    case '游泳圈':
      ring(0,.32,0,.55,red);
      for (const side of [-1,1]) {
        box(side*.275,.32,0,.083,.105,.061,cream);
        box(0,.32+side*.275,0,.105,.083,.061,cream);
      }
      break;
    case '摩天輪模型':
      ring(0,.405,0,.6,navy);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        for(let n=1;n<5;n++) box(Math.cos(a)*n*.065,.405+Math.sin(a)*n*.065,0,.022,.024,.026,gold);
        box(Math.cos(a)*.3,.395+Math.sin(a)*.3,.043,.118,.11,.108,i%2?red:gold);
      }
      box(0,.21,.083,.07,.42,.06,tint);
      box(0,.031,.083,.43,.06,.16,navy);
      break;
    case '客機模型':
      box(0,.08,0,.055,.16,.05,metal);
      shape('sphere',0,.21,0,.94,.164,.16,cream);
      box(0,.225,0,.76,.044,.149,navy);
      box(.03,.19,0,.16,.037,.69,tint);
      box(-.33,.32,0,.125,.198,.036,red);
      box(-.33,.25,0,.147,.029,.34,cream);
      break;
    case '帆船模型':
    case '漁船模型':
      box(0,.081,0,.84,.16,.277,navy);
      box(0,.165,0,.9,.038,.29,red);
      box(-.067,.405,0,.025,.46,.02,walnut);
      if (item==='帆船模型') {
        for (let i=0;i<10;i++) {
          const w=.349-i*.034;
          box(w/2-.043,.225+i*.041,0,w,.043,.037,cream);
          box(-.09-w*.36,.225+i*.034,0,w*.72,.036,.037,gold);
        }
      } else {
        box(.19,.285,0,.29,.2,.22,cream);
        box(.19,.3,.112,.24,.084,.013,navy);
        box(.19,.4,0,.33,.04,.25,tint);
      }
      break;
    case '自行車模型':
      wheel(-.29); wheel(.29);
      for (const side of [-1,1]) {
        for(let i=0;i<=9;i++) box(side*(.29-i*.015),.135+i*.023,.045,.033,.04,.035,red);
        box(side*.147,.365,.045,.14,.052,.055,navy);
      }
      box(0,.25,.045,.46,.055,.049,gold);
      box(-.12,.135,.045,.34,.032,.043,red);
      break;
    case '消防車模型':
    case '夜市餐車模型': {
      const fire = item==='消防車模型';
      wheel(-.29); wheel(.29);
      box(0,.25,-.07,.84,.24,.222,fire?red:gold);
      box(.292,.43,-.07,.25,.19,.22,cream);
      box(.292,.45,.046,.207,.112,.015,navy);
      if (fire) {
        box(.292,.55,0,.108,.058,.067,red);
        for(let i=0;i<6;i++) box(-.36+i*.088,.421,-.065,.045,.073,.225,metal);
      } else {
        for (const dx of [-.395,.14]) box(dx,.45,0,.026,.25,.03,walnut);
        for(let i=0;i<7;i++) box(-.401+i*.092,.575,-.024,.09,.055,.305,i%2?red:cream);
      }
      break;
    }
    case '野餐籃':
      ring(0,.28,0,.38,walnut);
      for(let i=0;i<5;i++) box(0,.032+i*.061,0,.48+i*.027,.058,.36,i===4?red:i%2?oak:gold);
      break;
    case '彩色筆筒':
      p.round(x,base+.123,z,.262,.246,tint);
      colors.forEach((color,i)=>box((i-2)*.041,.31,0,.032,.235+(i%3)*.087,.031,color));
      break;
    case '急救箱':
      ring(0,.36,0,.22,navy);
      box(0,.18,0,.57,.36,.275,cream);
      box(0,.18,.144,.22,.063,.02,red);
      box(0,.18,.144,.063,.22,.02,red);
      break;
    case '陶製茶具':
      shape('sphere',0,.144,0,.37,.285,.304,tint);
      ring(-.19,.17,0,.15,walnut);
      box(.19,.183,0,.157,.072,.078,tint);
      p.round(x,base+.28,z,.214,.046,walnut);
      for (const dx of [-.39,.39]) cup(p,x+dx,base,z+.095);
      break;
    case '山景盆栽':
    case '香草盆栽':
      plant(p,x,z,base,1.53);
      for(const side of [-1,1]) {
        if(item==='香草盆栽') plant(p,x+side*.332,z,base,.95);
        else shape('cone',side*.287,.163,0,.34,.326,.332,metal);
      }
      break;
    case '精裝書':
      colors.forEach((color,i)=>box((i-2)*.126,.21,0,.12,.42,.302,color));
      box(0,.34,.154,.6,.024,.009,gold);
      break;
  }
}

function furnishSuite(k,p,y,person,souvenirs,keep) {
  const seed = Number(person.id.slice(-2)), tint = suiteTint(person);
  const {wood} = homeStyle(person);
  const {bed:sheet,display,sofa} = person.furnishings ?? {};
  const cloth = good(sofa)?.color ?? cream;
  p.detail(0,-.213,0,10.62,.096,5.95,walnut,'timber');
  rug(p,bedX,-1.37,2.07,2.49,'#e2c697');
  bed(p,bedX,-1.36,1.4,2.1,good(sheet)?.color ?? tint);
  cabinet(p,-.79,-2.365,.805,.57,.45,wood);
  for(const [i,s] of souvenirs.slice(0,3).entries()) keep(s.item,-.79+(i-(Math.min(3,souvenirs.length)-1)/2)*.25,.535,-2.36,1.23);
  if (!souvenirs.length) taskLight(p,-.78,.535,-2.36);
  plant(p,-2.987,-2.32,0,1.89);
  cabinet(p,.36,-2.35,1.34,.66,.5,wood);
  displayModel(k,p,y,good(display)?.name ?? homeItem(person),tint);

  table(p,2.22,-2.251,1.984,.804,.66,wood);
  taskLight(p,1.5,.695,-2.43);
  if (['village-garden','village-store','market'].includes(person.job.at)) plant(p,2.28,-2.32,.694,1.21);
  else if (['office','campus','hospital','tower','village-hall'].includes(person.job.at)) workstation(p,2.29,.695,-2.302);
  else notebook(p,2.25,.695,-2.2,tint);
  cup(p,2.894,.695,-2.122);
  chair(p,2.21,-1.48,tint,-1,.51);
  shelf(p,2.71,-.822,1.09,1.335,seed);
  plant(p,1.718,-.81,0,1.33);

  if (sofa) for (const sign of [-1,1]) {
    const side = seed%4<2;
    const x = side ? -2.81 : -2+sign*.979, z = side ? 1.699+sign*.921 : 2.116;
    if (sofa==='rattan') {
      for(let i=-2;i<=2;i++) p.round(x+(side?i*.118:0),.42,z+(side?0:i*.118),.044,.424,wood);
      p.detail(x,.649,z,side?.62:.093,.058,side?.093:.62,wood,'timber');
    } else p.soft(x,.476,z,side?.61:.106,sofa==='velvet'?.32:.225,side?.106:.61,cloth);
  }
  rug(p,-1.98,1.67,2.411,1.897,tint);
  if (seed % 4 < 2) {
    p.detail(-2.816,.215,1.699,.677,.308,1.863,wood,'timber');
    for (const side of [-1,1]) {
      p.soft(-2.766,.406,1.699+side*.452,.57,.158,.892,cloth);
      p.soft(-3.053,.607,1.699+side*.452,.172,.526,.90,cloth);
      p.soft(-2.823,.602,1.699+side*.664,.205,.326,.332,side===1?tint:'#de9748');
    }
    table(p,-1.764,1.667,.563,1.145,.339,wood);
    notebook(p,-1.76,.374,1.46,tint);
    cup(p,-1.74,.374,1.949);
  } else {
    p.detail(-2,.215,2.12,1.961,.308,.684,wood,'timber');
    for(const side of [-1,1]) {
      p.soft(-2+side*.47,.406,2.083,.92,.158,.57,cloth);
      p.soft(-2+side*.47,.607,2.371,.944,.526,.172,cloth);
      p.soft(-2+side*.722,.602,2.146,.332,.326,.205,side===1?tint:'#de9748');
    }
    table(p,-2,1.203,1.132,.54,.339,wood);
    notebook(p,-2.21,.374,1.2,tint);
    cup(p,-1.69,.374,1.22);
  }
  plant(p,-.828,2.38,0,1.3);

  cabinet(p,2.26,.394,1.926,.595,.672,tint);
  p.detail(2.26,.78,.394,2,.061,.647,cream,'stone');
  p.detail(2.677,.818,.399,.613,.027,.425,metal,'metal');
  p.detail(2.677,.832,.399,.531,.022,.361,'#425859','metal');
  p.round(2.689,.935,.146,.043,.25,metal,'metal');
  p.detail(2.689,1.057,.244,.043,.041,.224,metal,'metal');
  for(const dx of [1.596,1.987]) p.round(dx,.828,.389,.309,.036,'#304649','metal');
  table(p,2.156,1.715,1.635,.748,.654,wood);
  for(const dx of [1.726,2.583]) {
    p.round(dx,.705,1.723,.338,.032,cream,'stone');
    cup(p,dx+.208,.689,1.56);
    chair(p,dx,2.368,tint,-1,.457);
  }
  plant(p,3.069,2.426,0,1.44);
  p.round(1.726,.738,1.723,.219,.049,'#e99c46');
  for (let n=0;n<3;n++) p.round(1.66+n*.055,.769,1.687,.046,.034,n===1?'#b84c42':'#568355');
  // A second setting for the neighbour, including a folded napkin and bread.
  p.soft(2.575,.755,1.727,.214,.082,.146,'#d89952');
  p.soft(2.589,.785,1.727,.037,.038,.123,cream);
  p.box(2.342,.698,1.716,.092,.012,.216,tint);
  homeAnnex(p,person,tint);
  travelMiniatures(p,readJournal(person.id));
  petCorner(p,person.companionKind,tint,wood);
}

// Keep wet fixtures on the kitchen side and leave the centre aisle open.
function homeAnnex(p,person,tint) {
  const {wood,trim,name} = homeStyle(person);
  const tile = name==='工業'?'#637176':'#8cb5ae';
  for(let i=0;i<5;i++) for(let j=0;j<6;j++) {
    p.box(3.596+i*.33,.016,-2.51+j*.355,.322,.032,.348,(i+j)%2?tile:'#e0e0cf','stone');
  }
  p.box(3.385,.592,-1.65,.072,1.185,2.29,trim,'timber');
  p.box(4.77,.365,-.555,.61,.73,.068,tile,'stone');
  // Rain shower, frosted partition, wash basin, mirror and towels.
  p.detail(4.594,.091,-2.114,.938,.131,1.09,cream,'stone');
  p.round(4.562,.781,-2.558,.048,1.31,metal,'metal');
  p.box(4.562,1.411,-2.334,.052,.055,.478,metal,'metal');
  p.round(4.562,1.37,-2.102,.308,.067,metal,'metal');
  p.box(4.084,.629,-2.28,.041,1.15,.846,'#7cb3bc','glass');
  p.box(4.084,1.208,-2.28,.055,.034,.846,metal,'metal');
  cabinet(p,3.758,-2.215,.532,.595,.53,wood);
  p.round(3.76,.654,-2.17,.42,.092,cream,'stone');
  p.round(3.76,.702,-2.17,.327,.015,tile);
  p.detail(3.761,.969,-2.607,.531,.516,.05,'#a8d1da','glass');
  p.detail(4.723,.282,-1.184,.532,.456,.668,cream,'stone');
  p.detail(4.723,.555,-1.444,.53,.533,.169,cream,'stone');
  p.soft(4.723,.526,-1.082,.508,.064,.443,'#e3dcc8');
  p.box(3.49,.868,-1.204,.079,.035,.559,metal,'metal');
  p.soft(3.531,.683,-1.204,.063,.416,.386,tint);
  // Fridge, pull handles and a pair of photo magnets.
  p.detail(4.666,.699,.206,.789,1.372,.771,name==='工業'?metal:cream,'metal');
  p.box(4.666,.916,.599,.759,.031,.036,trim);
  for (const y of [.665,1.114]) p.detail(4.388,y,.638,.037,.246,.056,metal,'metal');
  for (const x of [4.7,4.899]) p.detail(x,1.143,.603,.143,.153,.017,x<4.8?tint:'#d3934d');
  plant(p,4.827,1.082,0,1.38);
  cabinet(p,4.33,2.192,1.401,.854,.81,wood);
  workbench(p,person,tint);
  // A built-in wardrobe and a sheltered balcony overlooking the water.
  cabinet(p,-4.119,-2.264,1.393,.649,1.47,wood);
  for(const x of [-4.42,-3.816]) p.box(x,.79,-1.893,.03,1.19,.022,trim);
  for(let i=0;i<8;i++) p.box(-4.922+i*.202,.017,-.88,.196,.033,1.706,wood,'timber');
  for(let i=0;i<8;i++) p.box(-4.982,.364,-1.651+i*.23,.041,.684,.042,trim);
  p.box(-4.982,.72,-.841,.085,.065,1.795,trim);
  plant(p,-4.659,-1.385,.038,1.42);
  plant(p,-4.513,-.437,.038,1.02);
  p.round(-3.864,.188,-1.139,.118,.341,metal,'metal');
  p.round(-3.864,.379,-1.139,.58,.072,wood,'timber');
  cup(p,-3.864,.415,-1.099);
  // A washable animal bed, bowl and two toys.
  p.soft(-4.12,.079,1.89,1.244,.151,1.362,tint);
  p.soft(-4.12,.147,1.89,1.029,.072,1.139,cream);
  for (const side of [-1,1]) p.soft(-4.12+side*.563,.158,1.89,.142,.184,1.344,tint);
  p.round(-4.671,.082,.591,.423,.154,tint,'stone');
  p.round(-4.671,.161,.591,.337,.025,'#936041');
  for (const x of [-4.76,-4.63]) p.round(x,.184,.566,.081,.044,wood);
  p.soft(-3.533,.136,.62,.248,.258,.249,'#e2864b');
  p.soft(-3.533,.14,.62,.258,.069,.26,cream);
  p.soft(-3.79,.057,.965,.254,.089,.073,'#a37c59');
  for(const x of [-3.93,-3.65]) p.soft(x,.065,.965,.089,.122,.173,cream);
  if (name==='和風') {
    for(let i=0;i<7;i++) p.box(-4.646+i*.174,.812,-1.882,.021,1.277,.023,trim);
    for(let i=0;i<4;i++) p.box(-4.123,.31+i*.32,-1.864,1.25,.022,.017,trim);
  } else if (name==='工業') {
    for(const x of [-4.78,-3.46]) p.round(x,.839,-1.864,.055,1.634,metal,'metal');
    p.box(-4.12,1.632,-1.868,1.383,.083,.078,metal,'metal');
  } else if (name==='北歐') {
    for(const x of [-4.455,-3.786]) p.detail(x,.93,-1.872,.486,.739,.026,'#adc4c4','glass');
  } else {
    for(const x of [-4.48,-3.802]) plant(p,x,-2.202,1.554,1.21);
  }
}

import { axis, deck } from './civic-access.js';
import { cornerArcade, streetFrontage } from './street-frontages.js';
import { roofscape } from './roofscape.js';
import { towerCenter, towerElevation, towerStretch, towerTier } from './tower-layout.js';
import { campusFootprint } from './entrances.js';
import { memorialId } from './memorial.js';

const stone = '#d7c8ad';
const brick = '#a86652';
const glass = '#5c868a';

function trim(k, x, y, z, w, d, paint = stone) {
  k.part('box', x, y, z, w, .16, d, paint, 0, 0, 'stone');
}

function arcade(k, x, z, w, count, base = 1.63, paint = stone) {
  for (let i = 0; i <= count; i++) {
    const px = x + w * (i / count - .5);
    k.part('box', px, base + .84, z, .24, 1.68, .32, paint);
    if (i === count) continue;
    k.part('streetArch', px + w / count / 2, base + 1.61, z, w / count, .92, .4, paint);
  }
  trim(k, x, base + 2.03, z, w + .65, .65, paint);
}

export const landmarkLots = {
  soochow: campusFootprint, gender: [-1.3, -1.5, 6.6, 4.8], justice: [-.5, -2.6, 7.2, 3.9],
  migration: [-1.5, -1.8, 6.5, 3.9], disability: [-3.8, -4.4, 3.8, 3.7], children: [2.1, -3.2, 4, 3.1],
  expression: [1.7, -2.1, 4.5, 3.1], labor: [3.8, -2.9, 3.35, 4], indigenous: [-.65, -1.65, 6.7, 4.6],
  housing: [3.05, -2.55, 4.2, 4.5], environment: [-2.7, -3.65, 5.0, 3.4],
  [memorialId]: [.95, -1.55, 4.18, 2.45]
};

export function buildLandmark(k, id, building) {
  const plot = landmarkLots[id];
  if (!plot) return;
  const [x, z, w, d] = plot;
  const b = (bx, bz, bw, bd, floors, paint, roof, options = {}) =>
    building(k, bx, 1.63, bz, bw, bd, floors, paint, roof, { flat: true, district: id, ...options });
  const front = z + d / 2;
  switch (id) {
    case memorialId:
      b(x, z, w, d, 1, '#aaaca1', '#777f78', { detail: true, surface: 'concrete', centerEntrance: true });
      trim(k, x, 3.15, front + .19, w + .25, .70, '#878f86');
      for (const side of [-1, 1]) {
        k.part('column', x + side * 1.69, 2.37, front + .39, .13, 1.48, .13, '#bfc0b2', 0, 0, 'stone');
        k.part('box', x + side * 1.40, 2.53, front + .115, .64, .55, .035, '#466567', 0, 0, 'glass');
      }
      k.part('box', x, 2.57, front + .127, .98, .26, .050, '#394a45', 0, 0, 'stone');
      k.part('masonry', x + 1.55, 1.99, .91, .96, .62, .21, '#a2a397', 0, 0, 'stone');
      k.part('box', x + 1.55, 2.09, 1.026, .74, .20, .023, '#4f5f53', 0, 0, 'metal');
      break;
    case 'soochow':
      b(x, z, w, d, 4, '#a66e58', '#a98973', { trim: '#ac836d', detail: true, recessed: true, surface: 'brick', centerEntrance: true });
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const px = x + side * (1.45 + i * .87);
          k.part('masonry', px, 4.07, front + .044, .126, 3.98, .157, '#ba8d73', 0, 0, 'brick');
        }
      }
      k.part('masonry', x, 2.64, front + .20, 3.05, 1.9, .25, '#4d5750', 0, 0, 'concrete');
      k.part('box', x, 2.63, front + .333, 2.78, 1.69, .038, glass, 0, 0, 'glass');
      for (let pane = -3; pane <= 3; pane++) {
        k.part('box', x + pane * .459, 2.66, front + .366, .041, 1.71, .067, '#9a9586', 0, 0, 'metal');
      }
      for (let pane = -2; pane <= 2; pane++) k.lamp(x + pane * .55, 2.69, front + .342, .47, 1.51, .035, '#ffd897');
      trim(k, x, 3.54, front + .62, 3.71, 1.41, '#b8a896');
      k.part('box', x, 3.496, front + 1.332, 3.72, .094, .043, '#75523b', 0, 0, 'metal');
      k.part('box', x, 3.559, front + 1.344, 3.66, .045, .052, '#cda15f', 0, 0, 'metal');
      for (const sign of [-1,1]) {
        k.part('box', x + sign * .11, 2.40, front + .407, .041, .46, .082, '#d5b474', 0, 0, 'metal');
        k.lamp(x + sign * .85, 3.456, front + 1.11, 1.22, .023, .047, '#ffe7ba');
      }
      for (const column of [-1.52, 1.52]) k.part('masonry', x + column, 2.60, front + .34, .19, 1.88, .19,
        '#b2a392', 0, 0, 'stone');
      break;
    case 'gender':
      b(x, z, w, d, 3, '#d4bdb0', '#ac958f', { glass: '#6e7e88' });
      b(x + 2.55, z - .23, 1.7, 3.5, 4, '#ded1be', '#a8958e');
      for (let i = -2; i <= 2; i++) k.part('box', x + i * .75, 3.99, front + .11, .58, .36, .16, '#8d7e8c');
      break;
    case 'justice':
      b(x, z, w, d, 2, '#d9cfc1', '#a9a79a', { detail: true, recessed: true, surface: 'stone' });
      b(x, z - .46, 2.85, 2.68, 4, '#d9cfc1', '#a9a79a', { detail: true, recessed: true, surface: 'stone' });
      k.part('roof', x, 6.83, z - .46, 2.5, 1.37, 2.32, '#8ba890');
      arcade(k, x, front + .50, w * .83, 5, 1.67, '#e1d7be');
      for (let i = 0; i <= 5; i++) {
        const pier = x + w * .83 * (i / 5 - .5);
        k.part('masonry', pier, 1.76, front + .50, .36, .18, .46, '#c8bba3', 0, 0, 'stone');
        k.part('box', pier, 3.16, front + .50, .34, .14, .43, '#d8cab2', 0, 0, 'stone');
      }
      trim(k, x, 3.83, front + .33, w * .96, .82, '#c4b69d');
      trim(k, x, 6.45, z - .46, 2.67, 2.53, '#bcae99');
      k.part('cylinder', x, 6.05, z + .92, .56, .10, .56, '#e8d8af', 0, Math.PI / 2);
      break;
    case 'migration':
      for (let i = -1; i <= 1; i++) {
        b(x + i * w / 3, z - .18, w / 3 - .03, d, i === 0 ? 3 : 2, i === 0 ? '#b87761' : '#c1906f', '#9b6d58', { surface: 'brick' });
        k.part('box', x + i * w / 3, 3.51, front + .03, 1.43, .69, .12, '#b6a086');
      }
      arcade(k, x, front + .51, w - .15, 3, 1.62, '#ca9b78');
      break;
    case 'disability':
      b(x, z, w, d, 3, '#d6caba', '#a0a797', { glass: '#578289' });
      k.part('box', x + .25, 3.77, front + .14, 1.8, 3.78, .28, '#739b9a', 0, 0, 'glass');
      for (const pane of [-1, 0, 1]) {
        k.lamp(x + .25 + pane * .49, 3.80, front + .287, .40, 3.39, .026, '#ffd99f');
      }
      for (let i = 0; i < 4; i++) k.part('box', x - .44 + i * .49, 3.76, front + .30, .07, 3.76, .12, '#c1d0bd');
      break;
    case 'children':
      b(x, z, w, d, 2, '#d6c49e', '#cf9860');
      for (const [i, paint] of ['#c67968', '#e2b75f', '#80a988', '#6b9ca4'].entries()) {
        const px = x + (i - 1.5) * .91;
        k.part('box', px, 3.03, front + .19, .69, 1.81, .35, paint);
        k.part('box', px, 3.03, front + .38, .46, .66, .064, '#dae1c7');
      }
      break;
    case 'expression':
      b(x, z, w, d, 3, '#ae7465', '#8c6d60', { glass: '#4d6c72', trim: '#b18875' });
      for (const [i, y] of [3.12, 4.28].entries()) {
        const bx = x + (i ? -.48 : .68);
        trim(k, bx, y, front + .31, 2.56, .62);
        k.part('box', bx, y + .29, front + .59, 2.54, .33, .09, '#967e70');
      }
      break;
    case 'labor':
      b(x, z, w, d, 3, '#e0d8c8', '#969c93', { glass: '#557d82' });
      for (const y of [3.28, 4.44]) k.part('box', x, y, front + .11, w * .79, .37, .11, '#62827f');
      k.part('box', x - w * .36, 3.6, front + .16, .23, 3.75, .16, '#d6b396');
      break;
    case 'indigenous':
      b(x, z, w, d, 2, '#a19381', '#80747c', { flat: false, stone: '#a99d8d', surface: 'stone' });
      k.part('roof', x, 4.21, front - .10, 3.02, 1.54, 1.75, '#78646a');
      arcade(k, x, front + .56, 2.9, 2, 1.66, '#b9a58c');
      for (let i = -3; i <= 3; i++) k.part('box', x + i * .48, 3.81, front + .90, .23, .24, .055, i % 2 ? '#916167' : '#e6c494');
      break;
    case 'housing':
      b(x - .61, z, w * .71, d, 5, '#c8ae98', '#a59785', { trim: '#d8cdb4' });
      b(x + 1.18, z + .28, w * .43, d * .82, 3, '#c9c9b0', '#85917c');
      for (let i = 0; i < 4; i++) trim(k, x - .61 + (i % 2 ? .5 : -.4), 3.21 + i * 1.15, front + .26, 1.5, .52);
      break;
    case 'environment':
      b(x, z, w, d, 2, '#bda588', '#7c9586', { flat: false, glass: '#648788', surface: 'timber' });
      k.part('box', x, 3.21, front + .10, w * .79, .83, .14, '#6b9991', 0, 0, 'glass');
      for (let pane = -2; pane <= 2; pane++) k.lamp(x + pane * w * .147, 3.22, front + .178, w * .13, .64, .025, '#ffdaa2');
      trim(k, x, 1.73, front + .86, w + .4, 1.73, '#a98b69');
      for (let i = -4; i <= 4; i++) k.part('box', x + i * .58, 2.06, front + 1.66, .11, .58, .14, '#967859');
      break;
  }
  streetFrontage(k, id, x, front, w);
}

export function mall(k, x, z, w, d) {
  const podium = '#c8bfb0';
  const [shaft, back] = towerCenter(x, z, d);
  trim(k, x, 1.57, z, w, d);
  trim(k, x, 3.20, z, w + .17, d + .17, podium);
  trim(k, x, 4.57, z, w + .30, d + .30, podium);
  for (const side of [-1, 1]) {
    k.part('box', x + side * w / 2, 3.08, z, .12, 2.88, d, '#8eaaa6', 0, 0, 'glass');
    for (let i = 0; i < 6; i++) {
      k.part('box', x + side * w / 2, 3.07, z - d * .41 + i * d * .164, .2, 2.98, .08, podium);
    }
  }
  k.part('box', x, 3.06, z - d / 2, w, 2.9, .14, '#a5b8ac', 0, 0, 'glass');
  // The bottom floor keeps a real opening at the left-side doors.
  for (const [offset, width] of [[-.435, .13], [.14, .72]]) {
    k.part('box', x + w * offset, 2.40, z + d / 2, w * width, 1.52, .15, '#7ea8a9', 0, 0, 'glass');
    k.part('box', x + w * offset, 2.30, z + d / 2 + .13, w * width, .075, .12, podium);
  }
  for (let i = 0; i < 9; i++) {
    const windowX = x + w * (i - 4) / 9;
    k.part('box', windowX, 3.86, z + d / 2, w / 9 - .06, 1.15, .16, i % 2 ? '#82a5a1' : '#9fb8af', 0, 0, 'glass');
    k.lamp(windowX, 3.86, z + d / 2 + .09, w / 10 - .09, .89, .026, i % 3 ? '#ffdba0' : '#ffeecc');
    if (i >= 3) k.lamp(windowX, 2.61, z + d / 2 + .092, w / 10 - .10, .62, .03, '#f9d58e');
  }
  // A bronze-framed entrance and recessed shopfront with sun fins. The end
  // jambs sit to either side of the full door opening [-.37w, -.22w].
  const front = z + d / 2;
  const rail = (dx, y, dz, width, height, depth, paint) =>
    k.part('box', x + dx, y, front + dz, width, height, depth, paint, 0, 0, 'metal');
  for (let i = -4; i <= 4; i++) {
    rail(i * w / 9, 3.89, .141, .052, 1.195, .156, '#4a7270');
    rail(i * w / 9, 3.89, .226, .032, 1.195, .031, '#dbbb85');
  }
  for (let i = 0; i <= 6; i++) rail(w * (-.22 + i * .12) + (i === 0 ? .041 : -.03), 2.39, .108,
    .07, 1.50, .09, '#567675');
  rail(-w * .37 - .051, 2.39, .12, .098, 1.50, .13, '#9b753f');
  rail(-w * .22 + .051, 2.39, .16, .098, 1.50, .126, '#9b753f');
  rail(.14 * w, 2.939, .208, w * .72, .115, .35, '#416467');
  rail(.14 * w, 2.969, .404, w * .72, .055, .066, '#ddbb85');
  rail(-w * .295, 3.17, .24, 1.79, .14, .74, '#346064');
  rail(-w * .295, 3.172, .62, 1.82, .077, .056, '#d5aa65');
  k.lamp(x - w * .295, 3.096, front + .49, 1.46, .024, .056, '#ffda95');
  // Low coping around the podium. Leave the central climbing face free.
  for (const sign of [-1,1]) {
    rail(sign * (w / 2 + .025), 4.711, -d / 2, .108, .138, d + .18, '#658583');
    rail(0, 4.711, -d / 2 + sign * (d / 2 + .03), w, .137, .116, '#658583');
  }
  cornerArcade(k, x, front, w);
  const upper = {
    part(shape, px, y, pz, width, height, depth, ...appearance) {
      k.part(shape, px, towerElevation(y), pz, width, height * towerStretch, depth, ...appearance);
    },
    lamp(px, y, pz, width, height, depth, paint) {
      k.lamp(px, towerElevation(y), pz, width, height * towerStretch, depth, paint);
    }
  };
  upper.part('box', shaft, 6.0, back, w * .45, 3.15, d * .57, '#628e91', 0, 0, 'glass');
  for (const side of [-1, 1]) {
    for (let bay = -3; bay <= 3; bay++) {
      const pane = shaft + bay * w * .060;
      upper.part('box', pane + .12, 5.84, back + side * (d * .286 + .022),
        .045, 2.77, .062, '#95ada6', 0, 0, 'metal');
      for (let floor = 0; floor < 5; floor++) {
        const y = 4.71 + floor * .48;
        if ((bay + floor * 3 + side) % 4 === 0) continue;
        upper.lamp(pane - .08, y + .19, back + side * (d * .286 + .015),
          .22, .085, .026, '#e1e6be');
      }
    }
    for (let floor = 0; floor < 5; floor++) {
      const y = 4.71 + floor * .48;
      upper.part('box', shaft, y, back + side * (d * .286 + .024),
        w * .452, .047, .064, '#99b1a8', 0, 0, 'metal');
      upper.part('box', shaft + side * w * .227, y, back,
        .065, .047, d * .572, '#99b1a8', 0, 0, 'metal');
    }
  }
  upper.part('box', shaft, 11.88, back, w * .257, 9.08, d * .344, '#577a7d', 0, 0, 'glass');
  for (let floor = 0; floor < 8; floor++) {
    const { y, taper: size } = towerTier(floor);
    for (let step = 0; step < 4; step++) {
      const taper = size * (.81 + step * .058);
      upper.part('box', shaft, y + step * .25, back, w * .48 * taper, .28, d * .62 * taper, ['#699598','#709e9e','#789e9d','#83a5a1'][step], 0, 0, 'glass');
      trim(upper, shaft, y + step * .25 + .12, back, w * .49 * taper, d * .64 * taper, '#92b1a6');
    }
    // Repeating curtain-wall fins follow each tier's widening profile.
    for (const face of [-1, 1]) {
      const taper = size * .926;
      for (const pane of [-2, -1, 0, 1, 2]) {
        upper.part('box', shaft + pane * w * taper * .079, y + .51,
          back + face * d * .31 * taper, .046, .35, .056, '#a8b9ab', 0, 0, 'metal');
      }
      upper.part('box', shaft, y + .91, back + face * d * .31 * size, w * .426 * size,
        .065, .075, '#c5cdb7', 0, 0, 'metal');
    }
    for (const side of [-1, 1]) {
      // Narrow end fins instead of a solid spandrel hiding the side windows.
      const sideX = shaft + side * w * .224 * size;
      for (const edge of [-1,1]) {
        upper.part('box', sideX, y + .49, back + edge * d * .226 * size,
          .087, .79, .061, '#a8b9ab', 0, 0, 'metal');
      }
      upper.part('box', shaft + side * w * .242 * size, y + .91, back,
        .074, .065, d * .537 * size, '#c5cdb7', 0, 0, 'metal');
      for (const pane of [-1, 0, 1]) {
        if ((floor + pane + side) % 4 === 0) continue;
        const depth = d * .62 * size * .926;
        upper.lamp(shaft + pane * w * size * .105, y + .50, back + side * (depth / 2 + .018), w * .067 * size, .14, .035, '#c8e0c7');
        upper.lamp(shaft + side * w * .48 * size * .926 / 2, y + .50, back + pane * d * size * .13, .046, .14, d * .085 * size, '#c8e0c7');
      }
    }
  }
  upper.part('box', shaft, 16.51, back, 1.46, .96, 1.34, '#709e9c');
  upper.part('column', shaft, 17.42, back, .38, 1.36, .38, '#a5bfad');
  upper.part('column', shaft, 18.17, back, .11, .95, .11, '#dfd8b5');
  upper.lamp(shaft, 18.64, back, .20, .17, .20, '#fff1bc');
}

export function civicBuilding(k, x, z, w, d, fire) {
  const accent = fire ? '#a65348' : '#506d8c';
  const wall = fire ? '#b68c77' : '#d5cec0';
  trim(k, x, 1.578, z, w, d, '#c5b294');
  // Open the facing wall and land the passage flush with an actual
  // second-floor recess. The roof clears the standing figure at either end.
  const side = fire ? -1 : 1, pocket = 1.10;
  const edge = x + side * (w - pocket)/2;
  k.part('box', x, deck - .077, z, w, .154, d, wall);
  k.part('box', x - side * pocket/2, deck + .86, z, w - pocket, 1.72, d, wall);
  for (const [a,b] of [[z - d/2, axis - .554], [axis + .554, z + d/2]]) {
    k.part('box', edge, deck + .86, (a+b)/2, pocket, 1.72, b-a, wall);
  }
  k.part('box', edge - side * .546, deck + .826, axis, .045, 1.65, 1.04, accent);
  k.lamp(edge, deck + 1.69, axis, .75, .04, .24, '#ffe7b4');
  trim(k, x, deck + 1.79, z, w + .19, d + .24, fire ? '#8b7770' : '#9a9d9d');
  k.part('box', x, 2.37, z - d / 2, w, 1.46, .12, wall);
  for (const side of [-1, 1]) k.part('box', x + side * w / 2, 2.36, z, .15, 1.44, d, wall);
  roofscape(k, fire ? 'fire' : 'police', x, deck + 1.87, z, w, d);
  const opening = x - w * .30;
  if (fire) {
    for (const offset of [-.48, -.09, .38]) k.part('box', x + w * offset, 2.37, z + d / 2, .25, 1.48, .26, accent);
    k.part('box', x + w * .15, 2.35, z + d / 2, w * .32, 1.44, .19, '#855b51');
  } else {
    // Match the cutaway's clear opening centred on the police entry at -.30w.
    k.part('box', x + w * .16, 2.36, z + d / 2, w * .66, 1.43, .15, wall);
  }
  trim(k, x, 3.11, z + d / 2 + .15, w + .14, .44, accent);
  const face = (dx, y, dz, width, height, depth, paint, finish = 'metal') =>
    k.part('box', x + dx, y, z + d / 2 + dz, width, height, depth, paint, 0, 0, finish);
  face(0, 4.79, .04, w + .05, .091, .14, accent);
  face(0, 3.32, .085, w + .06, .079, .205, '#eadcc0', 'stone');
  for (let i = -2; i <= 2; i++) {
    const wx = i * w / 5.5;
    face(wx, 4.046, .056, w * .152, 1.156, .129, '#364950');
    face(wx, 4.047, .124, w * .13, 1.042, .034, glass, 'glass');
    face(wx, 4.244, .165, w * .145, .042, .055, '#dfd1aa');
    k.lamp(x + wx, 3.943, z + d / 2 + .148, w * .106, .62, .023, '#ffd99a');
  }
  // Keep the fire appliance bay and the police entrance open at street level.
  if (fire) {
    for (let slat = 0; slat < 7; slat++)
      face(w * .15, 1.83 + slat * .151, .104, w * .30, .135, .052, '#ad7561');
    face(w * .15, 2.406, .141, w * .284, .22, .041, '#456166', 'glass');
    for (const side of [-1,1]) face(w * .15 + side * .19, 2.406, .169, .036, .225, .04, '#ceaa8f');
  } else {
    face(w * .135, 2.526, .093, w * .52, .72, .086, '#365468');
    face(w * .135, 2.53, .142, w * .49, .60, .036, '#668992', 'glass');
    for (let i = -1; i <= 1; i++) face(w * .135 + i * w * .123, 2.51, .175, .035, .687, .066, '#cfccb6');
    face(w * .135, 2.153, .14, w * .55, .076, .23, '#d7cebb', 'stone');
    k.lamp(x + w * .135, 2.536, z + d / 2 + .165, w * .465, .483, .016, '#ffd699');
  }
  k.lamp(opening, 3.07, z + d / 2 + .383, fire ? 1.08 : .63, .105, .037, '#ffe5aa');
}

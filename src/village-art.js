import { villageHomeOpening, villagePlaces, villageShopPlan } from './village-layout.js';
import { walkwayOpen } from './routes.js';
import { random, shore } from './terrain.js';

const referenceStone = ['#b9ab92', '#c6b99d', '#948876', '#a3977c', '#b4a991'];
const tiles = ['#aa593d', '#b96846', '#ad6045', '#c17b52', '#9e6046'];
const timber = '#6e5440';

function stoneWall(k, x, z, length, beside, seed) {
  const rng = random(seed);
  for (let row = 0; row < 3; row++) {
    const pieces = Math.max(2, Math.ceil(length / .30));
    const size = length / pieces;
    for (let j = 0; j < pieces; j++) {
      const along = (j + .5) * size - length / 2 + (rng() - .5) * .043;
      const at = [x + (beside ? 0 : along), z + (beside ? along : 0)];
      k.part('masonry', at[0], 1.72 + row * .118, at[1], beside ? .18 : size * .99, .13 + rng() * .029,
        beside ? size * .99 : .18, referenceStone[Math.floor(rng() * referenceStone.length)], 0, 0, 'stone');
    }
  }
}

function flowers(k, x, z, y, rng) {
  k.part('cylinder', x, y - .08, z, .25, .16, .25, '#986249', 0, 0, 'stone');
  for (let i = 0; i < 4; i++) {
    const angle = rng() * Math.PI * 2;
    const dx = Math.sin(angle) * .16, dz = Math.cos(angle) * .16;
    k.part('sphere', x + dx, y + .14 + rng() * .16, z + dz, .32, .29, .36, '#527b49');
    k.part('sphere', x + dx * 1.20, y + .27 + rng() * .12, z + dz * 1.17, .12, .11, .12, i % 2 ? '#ba456a' : '#e16e82');
  }
}

function tiledRoof(k, x, z, w, d, base, seed) {
  const height = .82 + (seed % 3) * .07;
  k.part('roof', x, base + height * .48, z, w + .50, height, d + .58, tiles[seed % tiles.length], 0, 0, 'roof');
  for (let n = 0; n < Math.round(d / .18); n++) {
    const tileZ = z + (n / Math.round(d / .18) - .5) * (d + .4);
    for (const side of [-1, 1]) {
      const mid = (w + .37) / 4;
      k.part('cylinder', x + side * mid, base + height * .465, tileZ, .052, .074, .057,
        n % 4 ? '#e4c6aa' : '#bc9c87');
    }
    // The roof profile slopes across X. Repeat curved tile caps along the crest.
    k.part('cylinder', x, base + height * .96, tileZ, .082, .186, .082, tiles[(n + seed) % tiles.length], 0, Math.PI / 2);
  }
  for (const side of [-1, 1]) k.part('masonry', x + side * w * .50, base + .02, z, .17, .096, d + .59, '#815140', 0, 0, 'timber');
  const lion = x + (seed % 2 ? .12 : -.22);
  const ly = base + height + .05;
  k.part('masonry', lion, ly, z + .13, .18, .15, .20, '#bd9a77', 0, 0, 'stone');
  k.part('sphere', lion, ly + .11, z + .225, .22, .21, .19, '#c09471');
  for (const side of [-1, 1]) k.part('cone', lion + side * .064, ly + .22, z + .225, .066, .094, .067, '#ae825e');
}

export function buildVillagePlace(k, place) {
  const [x, z] = place.local, [w, d] = place.size;
  const index = villagePlaces.indexOf(place);
  const rng = random(924 + Math.max(0, index) * 97);
  if (place.model === 'village-garden') {
    for (let row = -1; row <= 1; row++) {
      k.part('masonry', x, 1.73, z + row * .60, w, .14, .44, '#897452', 0, 0, 'concrete');
      for (let i = 0; i < 12; i++) {
        k.part('sphere', x + (i - 5.5) * .32, 1.88 + rng() * .10, z + row * .60,
          .23, .27, .27, i % 3 ? '#779448' : '#4f783e');
      }
    }
    return;
  }

  const front = z + d / 2, wall = place.color;
  const home = place.model === 'village-home';
  const shop = place.model === 'village-store';
  const open = home || shop;
  const { width: opening, height: lintel, floor } = shop ? villageShopPlan.opening : villageHomeOpening;
  const wallHeight = open ? lintel + .13 : 1.52;
  const bottom = open ? floor : 1.65, roofY = bottom + wallHeight + .08;
  k.part('masonry', x, bottom + (open ? -.075 : .065), z, w + .06, .15, d + .10, '#b3a486', 0, 0, 'stone');
  if (open) {
    const frontage = (w - opening) * .5;
    const centerY = bottom + wallHeight * .5;
    for (const side of [-1, 1]) {
      k.part('box', x + side * (opening + frontage) * .5, centerY, front - .055, frontage, wallHeight, .11, wall, 0, 0, 'timber');
      k.part('box', x + side * (w * .5 - .055), centerY, z, .11, wallHeight, d, wall, 0, 0, 'timber');
    }
    k.part('box', x, centerY, z - d * .5 + .055, w, wallHeight, .11, wall, 0, 0, 'timber');
    k.part('box', x, bottom + (wallHeight + lintel) * .5, front - .055, opening, wallHeight - lintel, .11, timber, 0, 0, 'timber');
    // The open leaf folds back against the facade, outside the clear opening.
    k.part('box', x + opening * .5 + .40, bottom + .80, front + .137, .77, 1.57, .063, '#5f5245', 0, 0, 'timber');
    k.part('box', x + opening * .5 + .69, bottom + .72, front + .177, .032, .05, .028, '#c7ac76', 0, 0, 'metal');
  } else {
    k.part('box', x, bottom + wallHeight / 2, z, w - .15, wallHeight, d - .15, wall, 0, 0, 'timber');
    k.part('box', x, bottom + .65, front + .076, .78, 1.18, .076, '#5f5245', 0, 0, 'timber');
    k.part('box', x, bottom + .52, front + .123, .032, .05, .028, '#c7ac76', 0, 0, 'metal');
  }
  tiledRoof(k, x, z, w, d, roofY, index + 12);
  for (const side of [-1, 1]) {
    k.part('box', x + side * (w / 2 - .08), bottom + wallHeight * .48, front + .006,
      .136, wallHeight, .15, timber, 0, 0, 'timber');
    const windowOffset = open ? Math.max(w * .27, opening * .5 + w * .16 + .03) : w * .27;
    const windowX = x + side * windowOffset, wy = bottom + .78;
    k.part('box', windowX, wy, front + .017, w * .28, .62, .094, timber, 0, 0, 'timber');
    k.part('box', windowX, wy, front + .07, w * .24, .49, .016, '#50736c', 0, 0, 'glass');
    k.lamp(windowX, wy + .025, front + .083, w * .223, .46, .008, '#fcd397', 0, home ? (side < 0 ? 1 : 2) : undefined);
    for (let n = -1; n <= 1; n++) k.part('box', windowX + n * w * .073, wy, front + .098, .045, .54, .026, timber);
    k.part('box', windowX, wy, front + .099, w * .26, .04, .028, timber);
    k.part('box', windowX, wy - .32, front + .105, w * .32, .074, .15, '#94775c');
    k.part('box', x + side * (w / 2 + .002), bottom + .83, z + d * .03,
      .063, .48, d * .32, '#668782', 0, 0, 'glass');
  }
  k.part('box', x, bottom + (open ? -.01 : .018), front + .34, open ? opening + .10 : 1.05, .048, .72, '#c8b79a', 0, 0, 'stone');
  if (home) {
    const accent = ['#457984','#9b5040','#3e745c','#a27140','#64517a'][index % 5];
    const awning = roofY - .18;
    // A deep, post-free canopy shelters the entrance without narrowing the ramp.
    k.part('box',x,roofY+.04,front+.54,opening+.46,.082,1.28,accent,0,.085,'linen');
    k.part('box',x,roofY-.046,front+1.161,opening+.49,.092,.061,timber);
    for (const s of [-1,1]) {
      const sx = x + s*w*.315;
      k.part('box', sx, awning, front+.269, w*.32,.082,.50,timber,0,.14,'timber');
      for (let j=-2;j<=2;j++) {
        k.part('box', sx + j*w*.062, awning-.16, front+.487,w*.058,.225,.028,accent,0,0,'linen');
        k.part('box', sx + j*w*.062, awning-.211, front+.505,w*.058,.021,.014,'#f2dba6');
      }
      k.part('cylinder',sx+s*w*.12,awning-.32,front+.33,.099,.52,.099,'#70412a',0,0,'timber');
      k.part('sphere',sx+s*w*.12,awning-.42,front+.33,.22,.31,.22,'#d25938');
      k.lamp(sx+s*w*.12,awning-.42,front+.436,.09,.135,.024,'#ffb55b');
    }
    for (const side of [-1, 1]) stoneWall(k, x + side * w * .415, z, d - .55, true, index * 81 + (side + 1));
    if (index % 2 === 0) flowers(k, x - w * .29, front + .26, bottom + .18, rng);
    else for (let n = 0; n < 3; n++) k.part('cylinder', x + w * (.22 + n * .063), bottom + .15, front + .24,
      .18 + n * .023, .28 - n * .04, .18 + n * .02, ['#a1725c', '#7b8a73', '#bf9970'][n], 0, 0, 'paint');
    if (index % 3 === 0) {
      for (const side of [-1, 1]) k.part('column', x + w * .26 + side * .35, bottom + .31, front + .33,
        .036, .60, .036, '#a5a38e', 0, 0, 'metal');
      for (let n = 0; n < 3; n++) k.part('box', x + w * .26 + (n - 1) * .19, bottom + .49, front + .35,
        .14, .22, .023, ['#ece4cd', '#809a96', '#c7867c'][n]);
    }
  } else if (shop) {
    k.part('box', x, roofY - .025, front + .24, w * .64, .19, .11, '#72664e', 0, 0, 'timber');
    for (const side of [-1, 1]) {
      k.lamp(x + side * w * .28, roofY - .045, front + .303, .079, .11, .033, '#ffcf8f');
      k.part('box', x + side * w * .39, 1.91, front + .085, .27, .29, .21, '#8eaa93', 0, 0, 'timber');
    }
  } else {
    k.part('box', x, roofY - .26, front + .24, w * .62, .22, .11, '#6f6650', 0, 0, 'timber');
    for (const side of [-1, 1]) k.lamp(x + side * w * .28, 2.72, front + .185, .073, .16, .047, '#ffcb80');
    for (const side of [-1, 1]) k.part('masonry', x + side * w * .32, 1.83, front + .36, .45, .29, .31,
      side === -1 ? '#7d9990' : '#ac7564', 0, 0, 'timber');
  }
}

export function buildVillageScenery(k, island, details = []) {
  const lots = [...villagePlaces, ...details];
  const rng = random(island.seed * 21);
  for (let i = 0; i < 58; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = shore(angle, island.radius, island.seed) * (.59 + rng() * .32);
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius * island.along;
    if (!walkwayOpen(island, x, z, .43) ||
      lots.some(place => Math.abs(x - place.local[0]) < place.size[0] * .5 + .80 &&
        Math.abs(z - place.local[1]) < place.size[1] * .5 + .75)) continue;
    const scale = .69 + rng() * .47;
    const y = 1.65;
    k.part('column', x, y + .65 * scale, z, .11 * scale, 1.29 * scale, .10 * scale, '#817457', 0, 0, 'timber');
    for (const [dx, dy, dz] of [[0,1.33,0], [.24,1.14,.12], [-.23,1.17,-.14], [.05,1.57,-.10]]) {
      k.part('canopy', x + dx * scale, y + dy * scale, z + dz * scale, .86 * scale, .56 * scale, .68 * scale,
        ['#608347', '#426c46', '#547d49', '#77974e'][i % 4], 0, 0, 'foliage');
    }
  }
}

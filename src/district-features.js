import { t, english } from './language.js';
import * as THREE from 'three';
import { districtDesigns, waterCourt } from './district-designs.js';
import { districtPlots } from './district-layout.js';
import { elevation } from './terrain.js';

const metal = '#415969';
const warm = '#e9ba7b';
const timber = '#8b593c';
const pale = '#f0e2c4';
const ink = '#101318';

export function buildDistrictFeature(kit, island) {
  const design = districtDesigns[island.id];
  if (!design || island.id === 'promo-island') return null;
  const [x, z, width, depth] = districtPlots[island.id];
  const [, main] = design;
  const base = elevation(x, z, island);
  const labels = [];
  const part = (shape, dx, y, dz, w, h, d, color, material = 'paint', yaw = 0, tilt = 0) => {
    kit.part(shape, x + dx * width, base + y, z + dz * depth, w * width, h, d * depth, color, yaw, tilt, material);
  };
  const box = (dx, y, dz, w, h, d, color, finish = 'paint') => part('box', dx, y, dz, w, h, d, color, finish);
  const post = (dx, dz, height, color = metal) => box(dx, height / 2 + .015, dz, .024, height, .049, color, 'metal');
  const light = (dx, y, dz, w = .08, color = warm) => kit.lamp(x + dx * width, base + y, z + dz * depth, w * width, .057, .089, color);
  const sign = (dx, y, dz, w, h, text, color = '#2b4651', foreground = pale) => {
    box(dx, y, dz, w, h, .045, color, 'metal');
    labels.push({ x: x + dx * width, y: base + y, z: z + (dz + .025) * depth, width: w * width, height: h, text, color, foreground });
  };
  const seat = (dx, dz, w = .32, color = timber) => {
    box(dx, .24, dz, w, .13, .19, color, 'timber');
    for (const side of [-1, 1]) box(dx + side * w * .32, .105, dz, .038, .24, .15, metal);
  };
  const plant = (dx, dz, scale, color = '#5e874f') => {
    box(dx, .18, dz, scale * .56, .37, scale * .82, '#988969', 'stone');
    for (const side of [-1, 1]) part('canopy', dx + side * scale * .13, .47, dz, scale * .35, .39, scale * .54, color);
  };
  const postsFor = (h, paint = metal) => {
    for (const side of [-1, 1]) for (const end of [-1, 1]) post(side * .40, end * .34, h, paint);
  };
  const risers = (dx, dz, w, face) => {
    for (let i = 0; i < 3; i++) box(dx, .11 + i * .125, dz - i * .17, w - i * .065, .22 + i * .25, .17, face, 'stone');
  };

  switch (island.id) {
    case 'soochow':
      box(0, .125, .03, .94, .25, .78, '#bb8061', 'brick');
      box(0, .69, -.30, .88, 1.21, .16, main, 'brick');
      box(0, 1.32, -.30, .92, .10, .21, pale, 'stone');
      for (const dx of [-.27, 0, .27]) {
        box(dx, .74, -.195, .21, .58, .044, '#dcd6b9', 'timber');
        box(dx, 1.09, -.16, .221, .075, .132, timber, 'timber');
        for (const k of [-1, 0, 1]) box(dx, .72 + k * .11, -.165, .145, .034, .013, '#795c4a');
        light(dx, 1.04, -.13, .14);
      }
      // Three linked notice bays with a continuous lintel and rolled eaves.
      box(0, 1.39, -.21, .93, .11, .34, timber, 'timber');
      for (const dx of [-.405, -.135, .135, .405])
        box(dx, .80, -.19, .032, 1.14, .107, pale, 'stone');
      for (const dx of [-.302, 0, .302])
        part('vault', dx, 1.568, -.207, .302, .34, .49, '#30766f', 'metal');
      plant(-.32, .23, .29);
      seat(.22, .24, .36);
      break;
    case 'gender':
      for (let n = 0; n < 5; n++) {
        const dx = -.36 + n * .18, dz = -.23 + n % 2 * .19, height = .57 + (n * 3 % 5) * .13;
        box(dx, .13, dz, .17, .25, .32, '#9b5770', 'stone');
        part('box', dx, .22 + height / 2, dz, .125, height, .053, ['#f5b859', '#56b2ab', '#e3888b', '#a58cd0', '#dc78a6'][n], 'glass');
        // Freestanding coloured glass fins, capped and framed on both edges.
        for (const side of [-1, 1]) box(dx + side * .066, .24 + height / 2, dz, .011, height, .074, metal, 'metal');
        box(dx, .238 + height, dz, .144, .043, .074, pale, 'metal');
        box(dx, .33 + height * .52, dz, .122, .026, .056, '#f7dbbc');
        light(dx, .25, dz + .06, .11, '#eabb90');
      }
      seat(-.23, .33, .35, '#c7948b');
      seat(.27, .27, .32, '#c7948b');
      break;
    case 'justice':
      for (const dx of [-.38, -.13, .13, .38]) part('column', dx, .73, -.31, .076, 1.46, .13, '#c2cad4', 'stone');
      box(0, 1.50, -.18, .94, .20, .44, '#c8cfde', 'stone');
      box(0, 1.64, -.18, .96, .085, .53, '#647ba5', 'stone');
      for (const dx of [-.38, -.13, .13, .38]) {
        for (const y of [.084, 1.35]) box(dx, y, -.31, .114, .14, .19, pale, 'stone');
      }
      part('roof', 0, 1.907, -.18, .911, .49, .49, '#667aaa', 'roof');
      box(0, 1.51, .044, .84, .044, .023, warm, 'metal');
      post(-.27, .16, .77);
      sign(-.27, .75, .16, .24, .51, ['法庭導覽', 'COURT']);
      seat(.19, -.05, .45, '#586684');
      light(.20, 1.37, .03, .24);
      break;
    case 'migration':
      postsFor(1.36);
      for (const dx of [-.4, .4]) box(dx, 1.37, 0, .055, .105, .84, metal, 'metal');
      part('vault', 0, 1.56, 0, .89, .48, .90, '#e3c58e', 'roof');
      for (const dz of [-.435, 0, .435]) part('vault', 0, 1.56, dz, .9, .55, .051, metal, 'metal');
      box(0, .748, -.34, .79, 1.23, .034, '#81baba', 'glass');
      for (const y of [.13, .82, 1.35]) box(0, y, -.34, .818, .043, .054, pale, 'metal');
      box(.12, 1.395, .27, .64, .074, .065, metal, 'metal');
      post(-.29, .23, 1.13);
      sign(-.29, 1.06, .23, .26, .32, ['港口・轉乘', 'PIER  →']);
      seat(.17, .08, .39);
      light(.12, 1.36, .27, .28);
      break;
    case 'disability':
      // A cantilever over the two drinking fountains keeps the approach open.
      for (const dx of [-.385, -.052]) {
        post(dx, -.407, 1.5);
        box(dx, 1.5, -.18, .033, .087, .55, metal, 'metal');
      }
      box(-.22, 1.565, -.172, .508, .08, .589, '#4182a3', 'metal');
      for (const dx of [-.332, -.108]) box(dx, 1.617, -.18, .198, .035, .47, '#9cd6df', 'glass');
      light(-.22, 1.49, .09, .29);
      for (const [dx, h] of [[-.33,.62],[-.11,.92]]) {
        box(dx, .05, -.18, .185, .1, .40, '#f2d879', 'stone');
        box(dx, h / 2, -.19, .09, h, .14, '#d2e3de', 'metal');
        part('cylinder', dx, h + .025, -.13, .16, .095, .25, '#618eae', 'metal');
        part('column', dx + .04, h + .16, -.18, .018, .19, .035, '#afbac2', 'metal');
      }
      seat(.27, -.03, .31, '#789fc0');
      box(.27, .45, -.11, .31, .37, .05, '#80a9c6', 'metal');
      box(.24, .019, .29, .29, .025, .25, '#dbc759', 'stone');
      break;
    case 'children':
      // An abacus at child height along the rear of the play yard.
      for (const side of [-1, 1]) {
        const dx = side * .37;
        post(dx, -.32, 1.38, '#417e7b');
        part('sphere', dx, 1.41, -.32, .058, .225, .095, '#e9864e');
      }
      for (const y of [.61, .917, 1.224]) {
        box(0, y, -.32, .731, .039, .023, timber, 'timber');
        for (let i = 0; i < 6; i++) {
          const dx = -.292 + i * .069 + (i > (y > 1 ? 1 : y > .8 ? 3 : 4) ? .23 : 0);
          part('sphere', dx, y, -.32, .064, .235, .102, ['#fbd276', '#ea6856', '#61b799'][i % 3]);
        }
      }
      for (let n = 0; n < 6; n++) {
        const dx = -.38 + (n % 3) * .12, dz = .24 - Math.floor(n / 3) * .19;
        box(dx, .014, dz, .10, .024, .162, ['#f6d469', '#ed8d72', '#569f9a'][n % 3]);
      }
      for (let n = 0; n < 4; n++) {
        const dx = .025 + n * .115, h = .16 + (n % 3) * .08;
        part('cylinder', dx, h / 2 + .01, .10 + Math.sin(n) * .11, .091, h, .165, ['#d87156', '#355e97', '#83a56d', '#f0b54c'][n]);
      }
      part('box', -.015, .31, -.32, .73, .13, .125, '#e0704d', 'timber', .14, .02);
      box(-.32, .16, -.33, .062, .30, .105, '#d8ad55');
      box(.29, .16, -.30, .062, .30, .105, '#d8ad55');
      break;
    case 'expression':
      for (const dx of [-.438, -.052]) post(dx, -.412, 1.76);
      box(-.245, 1.76, -.412, .444, .095, .058, metal, 'metal');
      for (const dx of [-.364, -.126]) {
        box(dx, 1.654, -.385, .074, .154, .127, metal, 'metal');
        light(dx, 1.641, -.313, .056);
      }
      box(-.27, 1.257, -.34, .012, .22, .019, metal, 'metal');
      part('sphere', -.27, 1.38, -.34, .028, .103, .039, ink);
      risers(.18, .25, .60, '#9987bf');
      box(-.25, .16, -.29, .43, .32, .31, '#ab714d', 'timber');
      box(-.27, .69, -.34, .105, .79, .15, '#764f43', 'timber');
      box(-.27, 1.09, -.34, .21, .12, .17, '#d4aa82', 'timber');
      for (const [dx, color, foreground] of [[.03, '#db805f', ink], [.29, '#614d92', pale]]) {
        post(dx, -.33, 1.1);
        sign(dx, .94, -.33, .19, .35, ['公開發言'], color, foreground);
      }
      light(-.22, .40, -.11, .23);
      break;
    case 'labor':
      postsFor(1.42, '#565b62');
      part('box', 0, 1.505, -.02, .961, .13, .88, '#96664e', 'roof', 0, -.075);
      for (const dz of [-.34, .34]) box(0, 1.409, dz, .863, .154, .062, metal, 'metal');
      for (const dx of [-.395, .25]) box(dx, .52, -.41, .038, 1.038, .056, metal, 'metal');
      for (const dx of [-.25, -.04, .15]) {
        const y = dx === -.04 ? .84 : .47;
        box(dx, y, -.167, .055, .063, .022, pale, 'metal');
      }
      for (const y of [.26,.65,.99]) box(-.07, y, -.28, .70, .07, .30, '#6e7172', 'metal');
      for (const [n, dx] of [-.25,-.04,.15].entries()) box(dx, .46 + n % 2 * .37, -.28, .16, .30, .21, ['#c69b56','#a75b43','#738678'][n], 'metal');
      seat(.14, .22, .37);
      light(.05, 1.33, .34, .44);
      break;
    case 'indigenous':
      box(-.09, .16, -.08, .76, .32, .59, '#896648', 'timber');
      // Stacked relief contours on either bank of the river.
      box(-.09, .328, -.08, .724, .039, .554, '#739958', 'paint');
      part('box', -.09, .349, -.08, .69, .017, .095, '#56a4b1', 'glass', -.137);
      const contours = ['#557846', '#8fae54', '#bbb95f', '#bd8b54', '#e0c497'];
      for (const [cx, cz, layers] of [[-.324,-.263,3],[-.117,-.244,5],[.083,-.206,4],[-.235,.041,2],[.018,.095,2]]) {
        for (let level = 0; level < layers; level++) {
          const scale = 1 - .72 * level / layers;
          part('cylinder', cx + .008 * level, .39 + .093 * level, cz,
            .248 * scale, .096, .18 * scale, contours[level]);
        }
      }
      for (const dx of [-.458, .278]) box(dx, .351, -.08, .024, .088, .59, warm, 'timber');
      for (const dz of [-.363, .203]) box(-.09, .355, dz, .73, .081, .024, warm, 'timber');
      // A key beside the relief map, clear of the seated viewing area.
      post(.389, -.163, .88, timber);
      sign(.389, .891, -.158, .176, .37, ['流域', '地形']);
      seat(.06, .35, .66);
      break;
    case 'housing':
      for (const dx of [-.31,.31]) {
        box(dx, .48, -.22, .14, .94, .41, '#679a7c', 'brick');
        plant(dx, .23, .27);
      }
      for (const y of [.22,.48,.74]) box(0, y, -.25, .58, .065, .27, '#bc905f', 'timber');
      for (let i = 0; i < 4; i++) box(-.21 + i * .14, .36 + i % 2 * .26, -.25, .073, .18, .17, ['#bf8661','#d6b475','#778b90','#a46865'][i]);
      box(0, .568, -.407, .58, 1.13, .048, '#497364', 'timber');
      box(0, 1.123, -.22, .79, .105, .411, timber, 'timber');
      for (const dx of [-.2, .2]) part('roof', dx, 1.351, -.22, .4, .396, .49, '#ae563d', 'roof');
      for (const dx of [-.31, .31]) box(dx, 1.023, -.21, .066, .192, .155, timber, 'timber');
      light(0, .77, -.116, .393);
      sign(0, .97, -.035, .479, .21, ['社區交換架']);
      break;
    case 'environment': {
      const [wx, wz, ww, wd] = waterCourt;
      kit.part('box', wx, 1.399, wz, ww * .58, .047, wd * .58, '#4a9c99', 0, 0, 'glass');
      for (let n = 0; n < 12; n++) {
        const tx = wx - ww * .41 + n * ww * .075, tz = wz - wd * .31 + Math.sin(n * 1.42) * .18;
        const y = elevation(tx, tz, island);
        kit.part('canopy', tx, y + .11, tz, .27, .22, .31, n % 3 ? '#7e9c56' : '#b5b867');
      }
      for (let n = 0; n < 7; n++) box(-.37 + n * .114, .286, .35, .114, .067, .14, '#a17952', 'timber');
      box(-.27, .54, -.057, .037, 1.54, .045, '#ffe7b3', 'metal');
      for (let i = 0; i < 9; i++) box(-.27, .38 + i * .1, -.033, i % 2 ? .019 : .034, .037, .01, '#944539');
      box(-.27, 1.332, -.057, .064, .092, .075, metal, 'metal');
      light(-.27, 1.336, -.018, .034);
      post(.35, -.101, .91, '#b8b295');
      sign(.30, .67, -.08, .24, .29, ['雨水花園', '水位觀測']);
      break;
    }
    case 'airport-island':
      postsFor(1.47, '#8b9c9f');
      for (let n = 0; n < 4; n++) part('box', -.34 + n * .225, 1.57, 0, .254, .12, .88, n % 2 ? '#86c1c8' : '#ccd5c7', 'metal', 0, n % 2 ? .10 : -.10);
      sign(.08, 1.23, .29, .47, .37, ['潮港航班', 'DEPARTURES'], '#344d66');
      for (const dx of [-.28,-.17]) {
        box(dx, .21, .17, .07, .16, .23, '#9faaa7', 'metal');
        part('cylinder', dx, .092, .24, .067, .09, .13, '#58606c', 'metal', 0, Math.PI / 2);
      }
      light(.11, 1.48, .31, .32);
      break;
    case 'care-island':
      postsFor(1.45, '#8cac9f');
      for (const dz of [-.28, 0, .28]) part('box', 0, 1.53, dz, .93, .092, .30, '#b3d6cb', 'glass', 0, dz * .32);
      for (const dx of [-.24,.24]) {
        seat(dx, -.02, .30, '#8eb5a8');
        box(dx, .51, -.10, .29, .43, .052, '#98c4b6', 'timber');
        for (const side of [-1,1]) box(dx + side * .15, .39, .03, .022, .055, .25, '#5f8a88', 'metal');
      }
      light(0, 1.40, .16, .45, '#ffe2b2');
      break;
    case 'learning-island':
      for (const dx of [-.409, .134]) {
        post(dx, -.314, 1.62);
        box(dx, 1.62, -.1, .025, .094, .544, metal, 'metal');
      }
      box(-.137, 1.704, -.108, .665, .097, .61, '#376288', 'metal');
      box(-.137, 1.674, .201, .673, .117, .025, '#e18d4a', 'metal');
      light(-.137, 1.615, .176, .41);
      risers(-.11, .18, .67, '#436e91');
      for (const dx of [.20, .39]) post(dx, -.21, 1.1, '#41617b');
      sign(.295, 1.01, -.21, .34, .34, ['主  08', '客  06'], '#223b55');
      for (let n = 0; n < 3; n++) part('sphere', .25 + n * .063, .19, .21, .063, .18, .133, '#d78350');
      break;
    case 'leisure-island':
      for (const dx of [-.34,0,.34]) box(dx, .066, 0, .33, .12, .93, '#af7b49', 'timber');
      for (const dx of [-.30,-.08]) {
        part('column', dx, .51, -.25, .057, .91, .076, '#617f85', 'metal');
        part('cylinder', dx, 1.00, -.28, .102, .36, .135, '#759fa4', 'metal', -.13, 1.18);
        part('cylinder', dx, 1.08, -.39, .095, .043, .128, '#315369', 'glass', -.13, Math.PI / 2);
      }
      box(.26, .41, .03, .30, .12, .31, '#b68d67', 'timber');
      seat(.26, .27, .28);
      break;
    case 'civic-services-island':
      for (const [dx, color] of [[-.27,'#b75752'],[.23,'#40678c']]) {
        box(dx, .55, -.17, .36, 1.1, .40, color, 'metal');
        box(dx, .65, .05, .29, .67, .04, '#8eacaf', 'glass');
        for (const n of [-1,1]) box(dx + n * .089, .60, .079, .032, .395, .045, n > 0 ? '#efcab0' : '#506979');
        light(dx, .97, .084, .21);
      }
      sign(-.02, .39, .31, .45, .24, ['人行疏散  →']);
      break;
    case 'mall-island':
      for (const dx of [-.37,0,.37]) {
        post(dx, -.16, 1.27, '#a67d70');
        box(dx, .47, -.20, .27, .76, .28, '#9d5474', 'brick');
        box(dx, .58, -.029, .22, .47, .05, '#a9a68e', 'glass');
        light(dx, .70, .020, .15, '#ffce80');
      }
      for (let n = 0; n < 9; n++) {
        const dx = -.424 + n * .106, rise = .10 * Math.sin(n * 1.35);
        part('box', dx, 1.32 + rise, -.015, .110, .086, .79, n % 3 === 0 ? '#efe0bb' : '#b75864', 'roof', 0, -.13);
      }
      seat(0, .30, .51, '#bb946a');
      break;
    case 'housing-services-island':
      box(0, .032, 0, .92, .060, .84, '#c99474', 'brick');
      postsFor(1.40, '#836354');
      for (let n = 0; n < 8; n++) {
        const dx = -.4 + n * .114;
        box(dx, 1.47, -.04, .046, .126, .88, n % 2 ? '#a97758' : '#b78760', 'timber');
      }
      seat(-.23, -.19, .34); seat(.21, -.19, .33);
      plant(-.34, .27, .23);
      for (let n = 0; n < 3; n++) {
        const dx = .14 + n * .105;
        post(dx, .27, .48, '#a17b63');
        box(dx, .59, .27, .091, .24, .19, n % 2 ? '#829e96' : '#9a6858', 'metal');
      }
      light(.01, 1.38, .17, .24);
      break;
    case 'harbor-island':
      for (const dx of [-.40,.40]) post(dx, -.15, 1.01, '#786450');
      box(0, 1.04, -.15, .86, .086, .10, timber, 'timber');
      for (let n = 0; n < 6; n++) part('box', -.32 + n * .123, .72, -.10, .021, .59, .035, '#c2a981', 'timber', 0, .13);
      for (const y of [.47,.63,.79]) box(0, y, -.089, .76, .027, .07, '#bca27c');
      for (const [dx, color] of [[-.25, '#5b8b9c'],[.22,'#a76642']]) box(dx, .15, .21, .28, .28, .49, color, 'timber');
      light(.34, .94, -.03, .095, '#fbe2a0');
      break;
    case 'beach-island':
      for (const dx of [-.23,.25]) {
        part('column', dx, .69, -.06, .034, 1.39, .064, '#af8659', 'timber');
        for (let n = 0; n < 7; n++) {
          const a = n / 7 * 2 * Math.PI;
          const sx = x + dx * width + Math.cos(a) * .135, sz = z - depth * .06 + Math.sin(a) * .135;
          kit.part('box', sx, base + 1.46, sz, .30, .072, .24, n % 2 ? '#e2ebdd' : '#4593b4', a, 0, 'roof');
        }
      }
      post(.39, .29, .63, '#a17a51');
      part('hoop', .39, .58, .29, .19, .37, .2, '#cc6d4d', 'paint');
      for (let n = 0; n < 7; n++) {
        part('column', -.43 + n * .025, .15, -.33 + (n % 3) * .03, .012, .28 + n % 2 * .06, .019,
          n % 2 ? '#a5a377' : '#888c59', 'paint', n * .7, -.22 + n * .068);
      }
      break;
    case 'plaza':
      for (const side of [-1, 1]) {
        box(-.02 + side * .129, .174, 0, .042, .334, .16, metal, 'metal');
        post(-.02 + side * .42, -.378, 1.64, timber);
      }
      box(-.02, 1.625, -.378, .88, .122, .052, timber, 'timber');
      for (let i = 0; i < 5; i++) {
        const dx = -.34 + i * .16;
        box(dx, 1.468, -.378, .006, .263, .009, metal, 'metal');
        part('sphere', dx, 1.295, -.378, .069, .266, .109, i % 2 ? '#d66547' : '#e8ba60');
        light(dx, 1.209, -.342, .041);
      }
      for (const [dz, back] of [[-.29,-.36],[.27,.35]]) {
        seat(-.03, dz, .73, '#b58f5f');
        box(-.03, .44, back, .73, .28, .052, '#b79468', 'timber');
      }
      box(-.02, .34, 0, .48, .13, .20, '#438583', 'timber');
      for (const [dx, color] of [[-.39,'#e39d55'],[.36,'#cf7359']]) {
        post(dx, -.11, 1.24);
        sign(dx, 1.05, -.11, .17, .37, ['想法'], color, ink);
      }
      light(.36, 1.26, -.08, .11);
      break;
    case 'transitional-justice':
      // Still water, with a low stone rim and no effects or play elements.
      box(0, .076, .213, .465, .105, .402, '#707b73','stone');
      box(0, .132, .213, .412, .022, .326, '#4b7276','glass');
      for (const dx of [-.216,.216]) box(dx,.151,.213,.019,.050,.405,'#b2b29f','stone');
      box(0, .11, -.27, .82, .20, .32, '#9b9f92', 'stone');
      box(0, .56, -.30, .69, 1.03, .22, '#b5b8ac', 'stone');
      box(0, .88, -.16, .62, .19, .018, '#425851', 'metal');
      for (const side of [-1, 1]) {
        box(side * .33, .10, .25, .14, .19, .25, '#797e71', 'stone');
        box(side * .37, .50, -.25, .045, .80, .25, '#969b90', 'stone');
        light(side * .33, .23, .25, .10, '#e4d7b9');
      }
      sign(0, 1.0, -.14, .56, .26, ['紀念庭院'], '#374943', '#f6f3e8');
      break;
    case 'okinawa':
      postsFor(1.29, '#885f45');
      for (let n = 0; n < 6; n++) part('box', -.38 + n * .151, 1.41, -.07, .16, .13, .72, n % 2 ? '#e5c894' : '#ae6852', 'roof', 0, -.13);
      for (let n = 0; n < 3; n++) box(-.17 + n * .19, .13 + n * .13, .09, .20, .26 + n * .26, .39, '#997251', 'timber');
      for (let n = 0; n < 5; n++) {
        const h = .22 + n % 3 * .095;
        part('sphere', -.29 + n * .139, .38 + Math.floor(n / 2) * .16, .11, .104, h, .172, ['#b66d53', '#5e9e9a', '#c29161'][n % 3], 'brick');
      }
      sign(0, 1.08, .18, .32, .24, ['潮港市集']);
      light(0, 1.29, .28, .38);
      break;
  }
  return { local: [x, z], size: [width, depth], labels };
}

export function addDistrictSigns(group, labels) {
  if (!labels.length || typeof document === 'undefined') return;
  for (const { x, y, z, width, height, text, color, foreground = pale } of labels) {
    const paper = document.createElement('canvas');
    paper.width = 192;
    paper.height = 96;
    const ctx = paper.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 192, 96);
    ctx.fillStyle = foreground;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 29px sans-serif';
    const lines = text.map(line => t(line));
    // Balance a long single-line English storefront name across the available board.
    if (english && lines.length === 1 && ctx.measureText(lines[0]).width > 180) {
      const words = lines[0].split(' ');
      let widthNeeded = Infinity;
      for (let i = 1; i < words.length; i++) {
        const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
        const w = Math.max(...pair.map(line => ctx.measureText(line).width));
        if (w < widthNeeded) {
          lines.splice(0, lines.length, ...pair);
          widthNeeded = w;
        }
      }
    }
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], 96, lines.length === 1 ? 50 : 29 + i * 38, 180);
    const map = new THREE.CanvasTexture(paper);
    map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(width * .96, height * .90),
      new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    sign.position.set(x, y, z);
    group.add(sign);
  }
}

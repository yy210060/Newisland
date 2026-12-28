import { ExtrudeGeometry, Shape } from 'three';

// Only the spandrel above the opening. The spring points land on the bases
// of the capitals instead of continuing through the passage as a full torus.
const profile = new Shape();
profile.moveTo(-.5, .4).lineTo(.5, .4).lineTo(.5, -.1).lineTo(.44, -.1)
  .bezierCurveTo(.41, .4, -.41, .4, -.44, -.1).lineTo(-.5, -.1).closePath();
export const streetArch = new ExtrudeGeometry(profile, {
  depth: 1, curveSegments: 10, bevelEnabled: false
}).translate(0, 0, -.5);

function metal(k, x, y, z, w, h, d, color) {
  k.part('box', x, y, z, w, h, d, color, 0, 0, 'metal');
}

function sign(k, x, y, z, width, height, text, color) {
  metal(k, x, y, z, width, height, .09, '#cfa166');
  (k.streetSigns ??= []).push({ x, y, z: z + .053, width, height, text: [text], color, foreground: '#fff4d8' });
}

// Wall-hung, leaving the accessible route open from kerb to door. Cantilevers
// carry the panes, and a folded gutter and drip edge meet at the outer lip.
function awning(k, x, y, front, w, depth, panels, frame, panes) {
  const cell = w / panels;
  for (let i = 0; i <= panels; i++) {
    const px = x + cell * i - w/2;
    metal(k, px, y, front + depth/2, .055, .115, depth + .036, frame);
    if (i === panels) break;
    k.part('box', px + cell/2, y + .01, front + depth/2, cell - .045, .061, depth, panes[i % panes.length],
      0, 0, 'glass');
  }
  metal(k, x, y - .01, front + depth, w + .09, .137, .076, frame);
  metal(k, x, y + .044, front + depth + .045, w + .10, .036, .036, '#d5b678');
  k.lamp(x, y - .057, front + depth - .075, w - .16, .028, .041, '#ffe5a9');
}

function downpipe(k, x, front, top, color) {
  const z = front + .135;
  metal(k, x, (top + 1.64)/2, z, .072, top - 1.64, .073, color);
  for (const y of [1.83, 2.94]) metal(k, x, y, z - .042, .102, .056, .19, '#c29a6b');
  metal(k, x, 1.66, z + .11, .34, .04, .22, '#36423f');
  for (let i = -2; i <= 2; i++) metal(k, x + i * .066, 1.684, z + .11, .022, .014, .21, '#b49b79');
}

export function streetFrontage(k, id, x, front, w) {
  switch (id) {
    case 'soochow':
      for (const side of [-1, 1]) {
        const cx = x + side * 3.51;
        awning(k, cx, 3.35, front, 3.26, .86, 4, '#745643', ['#81a19b', '#9fb9af']);
        // Suspended bronze rods tie into wall plates above the glass.
        for (const dx of [-1.63, 0, 1.63]) {
          metal(k, cx + dx, 3.98, front + .073, .12, .15, .157, '#644639');
          k.part('box', cx + dx, 3.68, front + .46, .033, .035, .98, '#986a42', 0, .66, 'metal');
          metal(k, cx + dx, 3.411, front + .81, .069, .119, .118, '#c0975c');
        }
      }
      break;
    case 'justice':
      metal(k, x, 3.83, front + .755, w * .957, .064, .041, '#966e44');
      for (let i = -2; i <= 2; i++) {
        metal(k, x + i * w * .83/5, 3.60, front + .714, .15, .22, .09, '#bc9058');
        k.lamp(x + i * w * .83/5, 3.46, front + .72, .15, .06, .061, '#ffe3a0');
      }
      break;
    case 'migration':
      metal(k, x, 3.69, front + .415, w + .43, .078, 1.22, '#995535');
      metal(k, x, 3.662, front + 1.017, w + .49, .085, .081, '#694635');
      for (let i = -7; i <= 7; i++) {
        metal(k, x + i * w/14, 3.749, front + .415, .058, .05, 1.195, '#d48856');
      }
      break;
    case 'gender':
      downpipe(k, x + 2.3, front, 3.42, '#744b54');
      awning(k, x, 3.42, front, 4.65, 1.04, 6, '#704454',
        ['#c36f77', '#e79870', '#ebca86', '#87b29c', '#789eb5', '#aa8ead']);
      for (const dx of [-2.3, 2.3]) {
        k.part('box', x + dx, 3.71, front + .51, .037, .038, 1.18, '#805748', 0, .51, 'metal');
      }
      break;
    case 'disability':
      awning(k, x, 3.4, front, w, 1.35, 5, '#356665', ['#accac1', '#d2e1cd']);
      for (const dx of [-1.65, 1.65]) {
        metal(k, x + dx, 3.295, front + .723, .125, .113, 1.21, '#dda53d');
      }
      break;
    case 'children': {
      const paints = ['#c67968', '#e2b75f', '#80a988', '#6b9ca4'];
      for (let i = 0; i < 4; i++) {
        const px = x + (i - 1.5) * .91;
        k.part('box', px, 3.57, front + .62, .91, .10, .79, paints[i], 0, .29);
        k.part('box', px, 3.399, front + 1.004, .91, .153, .085, paints[i]);
        k.lamp(px, 3.335, front + .96, .68, .04, .04, '#fff1c2');
      }
      break;
    }
    case 'expression':
      downpipe(k, x + 1.88, front, 3.12, '#784634');
      sign(k, x + .68, 3.43, front + .672, 1.67, .53, '街角報社', '#693431');
      for (let i = -3; i <= 3; i++) {
        const px = x - .48 + i * .35;
        metal(k, px, 4.65, front + .65, .042, .45, .04, '#44504e');
      }
      metal(k, x - .48, 4.87, front + .65, 2.57, .057, .085, '#44504e');
      break;
    case 'labor':
      downpipe(k, x + 1.48, front, 3.34, '#9f6240');
      awning(k, x, 3.34, front, w * .92, .88, 4, '#3e5551', ['#8ea496']);
      sign(k, x, 3.70, front + .86, 1.65, .62, '勞動服務', '#244848');
      for (const y of [3.28, 4.44]) {
        metal(k, x, y - .176, front + .196, w * .81, .045, .095, '#be7b4b');
      }
      break;
    case 'indigenous':
      k.part('box', x, 3.8, front + .808, 3.51, .31, .159, '#694a3c');
      for (let i = -4; i <= 4; i++) {
        k.part('box', x + i * .39, 3.984, front + .395, .097, .11, 1.18, '#815338');
      }
      break;
    case 'housing':
      for (let i = 0; i < 4; i++) {
        const bx = x - .61 + (i % 2 ? .5 : -.4), y = 3.21 + i * 1.15;
        k.part('box', bx, y + .24, front + .508, 1.43, .33, .053, i % 2 ? '#799798' : '#9ab6a6', 0, 0, 'glass');
        metal(k, bx, y + .418, front + .508, 1.51, .05, .082, '#75503a');
        for (const dx of [-.72, .72]) metal(k, bx + dx, y + .24, front + .31, .047, .345, .44, '#896e56');
        // Alternate hanging herb boxes with a folded fabric shade. The
        // upper floors carry the whole frame, keeping the entry step-free.
        if (i % 2 === 0) {
          const px = bx + (i ? .27 : -.27);
          metal(k, px, y + .428, front + .51, .71, .156, .188, '#b6573a');
          metal(k, px, y + .499, front + .51, .746, .048, .211, '#de9563');
          for (let h = -1; h <= 1; h++) {
            k.part('sphere', px + h*.197, y + .537, front + .51, .247, h ? .148 : .231, .179,
              h ? '#56925e' : '#8da455');
          }
        } else {
          for (let n = 0; n < 5; n++) {
            k.part('box', bx + (n-2)*.28, y + .882, front + .30, .28, .061, .62,
              n % 2 ? '#f9dc9d' : i===3 ? '#46877b' : '#cc6244', 0, .253);
          }
          metal(k, bx, y + .793, front + .589, 1.46, .064, .062, '#865039');
        }
      }
      break;
    case 'environment':
      awning(k, x, 3.68, front, w * .91, 1.15, 7, '#466457', ['#779d82', '#96ad82']);
      break;
  }
}

// A wraparound shop gallery. The east return, away from the doorway and
// main path, is the only side with posts. Low fixtures stay against the wall.
export function cornerArcade(k, x, front, w) {
  const east = x + w/2, edge = east + 1.28;
  const green = '#305653', gold = '#cda568';
  awning(k, x + 1.75, 3.35, front, w - 1.05, 1.055, 8, green, ['#82aaa2', '#bfd1bc']);
  k.part('box', east + .65, 3.35, front - 1.54, 1.26, .076, 3.07, '#80a7a1', 0, 0, 'glass');
  metal(k, edge, 3.342, front - 1.012, .088, .139, 4.174, green);
  metal(k, edge + .05, 3.397, front - 1.012, .034, .03, 4.169, gold);
  metal(k, east + .64, 3.35, front - 3.067, 1.3, .131, .064, green);
  sign(k, east + .53, 3.67, front + 1.081, 1.57, .562, '轉角咖啡', '#294942');
  for (let i = 0; i < 3; i++) {
    const z = front - .25 - i * 1.31;
    metal(k, edge - .08, 2.48, z, .116, 1.72, .116, green);
    metal(k, edge - .08, 1.74, z, .188, .256, .188, gold);
    metal(k, east + .651, 3.31, z, 1.27, .157, .078, green);
    metal(k, east + .647, 3.215, z, 1.208, .056, .053, gold);
    metal(k, east + .14, 2.39, z, .09, 1.49, .08, green);
    k.lamp(east + .135, 2.633, z - .313, .037, .81, .488, '#ffdb99');
  }
  // A serving ledge and display shelves, recessed within the gallery.
  const service = front - .91;
  metal(k, east + .131, 2.502, service, .113, 1.014, 1.19, green);
  k.part('box', east + .193, 2.58, service, .047, .735, 1.091, '#935232');
  for (const y of [2.25, 2.58]) {
    metal(k, east + .224, y, service, .149, .049, 1.15, gold);
    for (const i of [-1, 0, 1]) {
      k.part('box', east + .25, y + .12, service + i * .29, .083, .187, .165,
        i === 0 ? '#edf1c7' : '#bc8e55');
      metal(k, east + .25, y + .219, service + i * .29, .092, .03, .18, green);
    }
  }
  k.part('box', east + .194, 2.125, service, .33, .074, 1.24, '#a77446');
  metal(k, east + .145, 2.418, front - 2.218, .103, 1.24, .88, green);
  k.part('box', east + .222, 2.46, front - 2.218, .059, 1.13, .74, '#42767a', 0, 0, 'glass');
  metal(k, east + .279, 2.342, front - 1.957, .071, .273, .042, gold);
  // Brass downpipe into an inset drain beneath the end post.
  const z = front - 3;
  metal(k, edge - .064, 2.468, z, .074, 1.69, .073, gold);
  metal(k, edge - .25, 1.656, z, .509, .026, .16, '#49574e');
  for (let i = 0; i < 5; i++) metal(k, edge - .441 + i * .096, 1.673, z, .032, .012, .157, '#bba77c');
}

// Reuse the existing low-poly trunk primitive for a stone curb, recessed
// grating and soil. All three rings fit inside the approved planting plot.
export function treeWell(k, island, x, y, z) {
  const rim = ['migration', 'soochow', 'expression'].includes(island.id) ? '#b8826b' :
    ['housing', 'environment', 'indigenous'].includes(island.id) ? '#a49274' : '#b7b2a0';
  k.part('column', x, y + .043, z, .93, .111, .93, rim);
  k.part('column', x, y + .069, z, .768, .072, .768, '#495955');
  k.part('column', x, y + .082, z, .497, .059, .497, '#76573f');
}

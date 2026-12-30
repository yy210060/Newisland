import { elevation } from './terrain.js';
import { groundHeight } from './okinawa.js';

// Authored local sites [x, z, scale]. Reserve their footprints before planting trees.
const sites = {
  soochow: [
    ['books', -6.2, 7.35, 1.1],
    ['roses', 7.03, 4.15, 0.78],
    ['bikes', -7.7, -2.8, 0.78],
    ['tea', 7.6, 7.05, 0.8]
  ],
  gender: [
    ['spectrum', 2.4, 5.45, 1],
    ['lavender', -3.85, 1.75, 0.78]
  ],
  justice: [
    ['scales', 5.16, 0.35, 1.1],
    ['topiary', -5.7, -1.2, 0.78]
  ],
  migration: [
    ['cases', 5.25, 0.85, 1.1],
    ['bikes', -2.05, 1.8, 0.78]
  ],
  disability: [
    ['water', -5.4, 0.35, 1.1],
    ['roses', 2.7, 1.4, 0.78]
  ],
  children: [
    ['blocks', -4.55, -2.45, 1.1],
    ['sunflowers', -1.55, -0.1, 0.78]
  ],
  expression: [
    ['press', -5.95, -1.05, 1.1],
    ['bikes', 2.45, 1.25, 0.78]
  ],
  labor: [
    ['tea', 1.4, 6.05, 1.1],
    ['sunflowers', -4.9, -2.8, 0.78]
  ],
  indigenous: [
    ['millet', 5.6, -0.7, 1.1],
    ['grasses', -4.55, 1.75, 0.78]
  ],
  housing: [
    ['mail', -5.35, 0.85, 1.1],
    ['roses', 6.3, 1.4, 0.78]
  ],
  environment: [
    ['habitat', 0.75, 4.1, 0.88],
    ['lavender', -4.55, -0.35, 0.78]
  ],
  'transitional-justice': [['remembrance', -2.8, 0.7, 0.9]],
  'airport-island': [
    ['trolley', 6, 3.5, 1.1],
    ['topiary', -7, 2.1, 0.78]
  ],
  'care-island': [
    ['firstAid', -2.8, 7.17, 1.1],
    ['lavender', -8.05, -3.1, 0.78],
    ['water', 5.6, 1.75, 0.78]
  ],
  'learning-island': [
    ['pingpong', -8.4, 0.7, 1.1],
    ['bikes', -0.25, 8.25, 0.78],
    ['books', 5.95, 0, 0.78]
  ],
  'leisure-island': [
    ['icecream', -5.95, 3.85, 1.1],
    ['sunflowers', 5.25, 3.5, 0.78],
    ['cafe', -3.85, -5.95, 0.78]
  ],
  'civic-services-island': [
    ['hydrant', -7.7, -0.35, 1.1],
    ['topiary', 5.95, 5.6, 0.78]
  ],
  'mall-island': [
    ['cafe', -0.4, 9.85, 1.1],
    ['roses', -10.15, -1.4, 0.78],
    ['icecream', 6.3, -5.6, 0.78]
  ],
  'housing-services-island': [
    ['laundry', -5.6, 4.5, 0.88],
    ['bikes', -1.6, 8.3, 0.78],
    ['mail', 6.3, 0, 0.78]
  ],
  'beach-island': [['surf', 3.15, 0.35, 0.7]],
  'harbor-island': [['rescue', 0, 1.2, 0.4]],
  plaza: [
    ['letters', -7.35, 0.35, 1.1],
    ['roses', 1.4, 6.65, 0.78]
  ],
  okinawa: [
    ['citrus', 13.65, 8.75, 1.1],
    ['grasses', -15.4, 5.95, 0.78]
  ],
  'red-tile-village': [
    ['well', 0.7, 9.1, 1.1],
    ['sunflowers', -11.2, 2.8, 0.78],
    ['millet', 14.95, 4.9, 0.78]
  ]
};

const flowers = new Set(['roses', 'lavender', 'sunflowers']);
export function flowerBeds(island) {
  return (sites[island.id] ?? []).filter(([kind]) => flowers.has(kind));
}

export function buildPocketDetails(kit, island) {
  return (sites[island.id] ?? []).map(([kind, x, z, s]) => {
    const y = island.id === 'okinawa' ? groundHeight(x, z) : elevation(x, z, island);
    const planting = flowers.has(kind) || kind === 'grasses' || kind === 'topiary';
    const narrow = kind === 'surf' || kind === 'rescue';
    const part = (shape, dx, dy, dz, w, h, d, color, tilt = 0) =>
      kit.part(shape, x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, color, 0, tilt, planting && shape === 'canopy' ? 'foliage' : 'paint');
    draw(kind, part);
    return { kind, local: [x, z], size: narrow ? [1.85 * s, 0.77 * s] : [2.1 * s, 1.48 * s] };
  });
}

const ink = '#243d49',
  ivory = '#fff1ce',
  cedar = '#995330',
  oak = '#df9953',
  gold = '#ffbe35';
const jade = '#11786d',
  sky = '#36b9cb',
  red = '#df4532',
  rose = '#f77c95',
  leaf = '#64973d';
const sides = [-1, 1];
function draw(kind, part) {
  const box = (...args) => part('box', ...args);
  const pole = (x, y, z, w, h, c) => part('cylinder', x, y, z, w, h, w, c);
  const oval = (...args) => part('canopy', ...args);
  const ring = (x, y, z, w, c) => part('hoop', x, y, z, w, w, w, c);
  const plinth = () => {
    box(0, 0.085, 0, 1.92, 0.17, 0.99, ink);
    box(0, 0.2, 0, 1.77, 0.08, 0.86, ivory);
  };
  function roof(color) {
    box(0, 1.67, 0, 1.92, 0.09, 1.15, ivory);
    part('roof', 0, 1.89, 0, 1.98, 0.49, 1.28, color);
    box(0, 2.14, 0, 0.16, 0.09, 1.36, color);
  }
  function awning(color) {
    const lift = kind === 'icecream' ? 0.43 : 0;
    for (const q of sides) pole(q * 0.79, 1.01 + lift / 2, -0.32, 0.075, 2.08 + lift, cedar);
    for (let i = -3; i <= 3; i++) {
      const paint = i % 2 ? color : ivory;
      box(i * 0.28, 1.97 + lift, 0, 0.28, 0.09, 1.18, paint, 0.18);
      oval(i * 0.28, 1.82 + lift, 0.58, 0.28, 0.28, 0.14, paint);
    }
  }
  function luggage(y) {
    for (const [i, c] of [jade, red, oak].entries()) {
      const w = 1.32 - i * 0.2,
        h = y + i * 0.39 + 0.19;
      part('cushion', 0, h, 0, w, 0.38, 0.81, c);
      for (const q of sides) box(q * w * 0.32, h, 0, 0.085, 0.39, 0.83, ivory);
      box(0, h, 0.43, 0.32, 0.075, 0.09, ink);
      box(0.19, h + 0.04, 0.46, 0.09, 0.12, 0.04, gold);
    }
  }
  switch (kind) {
    case 'books':
    case 'habitat':
    case 'mail':
    case 'press': {
      const color = { books: jade, habitat: cedar, mail: red, press: ink }[kind];
      for (const q of sides) box(q * 0.61, 0.33, 0, 0.14, 0.7, 0.45, cedar);
      box(0, 1.08, 0, 1.64, 1.14, 0.71, color);
      box(0, 1.08, 0.36, 1.45, 0.98, 0.04, ink);
      for (let i = 0; i < 2; i++) {
        const y = 0.6 + i * 0.51;
        box(0, y, 0.42, 1.55, 0.055, 0.34, oak);
        if (kind === 'books') {
          for (let j = 0; j < 8; j++) {
            const h = 0.28 + ((j * 3 + i) % 5) * 0.034;
            box(-0.61 + j * 0.173, y + 0.03 + h / 2, 0.44, 0.15, h, 0.25, [sky, red, gold, ivory, rose][(j + 2 * i) % 5]);
            box(-0.61 + j * 0.173, y + 0.11, 0.569, 0.14, 0.03, 0.012, ivory);
          }
        } else if (kind === 'habitat') {
          for (let j = -3; j <= 3; j++)
            for (const row of [0, 1]) {
              const h = y + 0.14 + row * 0.2;
              oval(j * 0.2, h, 0.46, 0.2, 0.2, 0.21, (row + j) % 2 ? oak : gold);
              oval(j * 0.2, h, 0.56, 0.092, 0.092, 0.03, cedar);
            }
        } else
          for (let j = -1; j <= 1; j++) {
            const mail = kind === 'mail';
            box(j * 0.47, y + 0.25, 0.44, 0.436, 0.408, 0.11, mail ? (i ? jade : red) : ivory);
            box(j * 0.47, y + 0.34, 0.5, 0.32, 0.055, 0.02, ink);
            if (mail) box(j * 0.47 + 0.12, y + 0.16, 0.51, 0.07, 0.07, 0.04, gold);
            else {
              box(j * 0.47 - 0.08, y + 0.19, 0.5, 0.17, 0.17, 0.02, [red, sky, leaf][j + 1]);
              for (let n = 0; n < 3; n++) box(j * 0.47 + 0.097, y + 0.13 + n * 0.06, 0.5, 0.12, 0.023, 0.02, ink);
            }
          }
      }
      if (kind === 'press') awning(red);
      else roof(color);
      break;
    }
    case 'spectrum':
      plinth();
      for (const [i, c] of [red, '#ff8437', gold, leaf, sky, '#8254ac'].entries()) {
        const h = 1.02 + Math.sin(i * 0.63) * 0.78;
        box((i - 2.5) * 0.28, 0.24 + h / 2, 0, 0.244, h, 0.34, c);
        oval((i - 2.5) * 0.28, 0.24 + h, 0, 0.244, 0.25, 0.34, c);
      }
      break;
    case 'scales':
      plinth();
      pole(0, 1.09, 0, 0.13, 1.72, cedar);
      pole(0, 0.39, 0, 0.42, 0.3, gold);
      oval(0, 1.98, 0, 0.26, 0.26, 0.26, gold);
      box(0, 1.79, 0, 1.44, 0.105, 0.105, gold);
      for (const q of sides) {
        for (const t of sides) pole(q * 0.625 + t * 0.207, 1.41, 0, 0.032, 0.73, cedar);
        oval(q * 0.625, 1.01, 0, 0.71, 0.22, 0.68, gold);
        pole(q * 0.625, 1.08, 0, 0.68, 0.05, cedar);
      }
      break;
    case 'remembrance':
      box(0, 0.22, 0, 1.91, 0.44, 0.84, '#586168');
      box(0, 0.47, 0, 2, 0.08, 0.93, '#b1aea7');
      for (const q of sides) {
        pole(q * 0.75, 0.65, 0, 0.19, 0.29, ivory);
        oval(q * 0.75, 0.85, 0, 0.064, 0.14, 0.064, '#ffc46a');
      }
      for (let i = -2; i <= 2; i++) {
        const h = 1.29 - Math.abs(i) * 0.15;
        pole(i * 0.19, (0.48 + h) / 2, 0, 0.044, h - 0.48, jade);
        oval(i * 0.21, h - 0.17, 0.04, 0.22, 0.28, 0.14, leaf);
        oval(i * 0.19, h, 0, 0.26, 0.29, 0.27, '#fffdf3');
      }
      break;
    case 'cases':
      plinth();
      luggage(0.24);
      ring(0, 1.42, 0, 0.23, ink);
      break;
    case 'water':
      for (const q of sides) {
        const h = q === 1 ? 1.36 : 0.91;
        pole(q * 0.43, h / 2, 0, 0.45, h, jade);
        pole(q * 0.43, h, 0, 0.78, 0.13, ivory);
        pole(q * 0.43, h + 0.07, 0, 0.61, 0.03, sky);
        pole(q * 0.43, h + 0.19, -0.29, 0.09, 0.35, ink);
        box(q * 0.43, h + 0.37, -0.17, 0.11, 0.09, 0.32, ink);
        pole(q * 0.43, h + 0.23, -0.04, 0.04, 0.24, sky);
      }
      break;
    case 'blocks':
      for (const [x, y, c, n] of [
        [-0.42, 0.42, sky, 2],
        [0.42, 0.42, red, 4],
        [0, 1.26, gold, 1]
      ]) {
        part('cushion', x, y, 0, 0.84, 0.84, 0.84, c);
        for (let i = 0; i < n; i++)
          oval(x + (n === 1 ? 0 : i % 2 ? 0.16 : -0.16), y + (n === 1 ? 0 : i % 3 ? 0.16 : -0.16), 0.42, 0.17, 0.17, 0.04, ivory);
      }
      break;
    case 'millet':
    case 'laundry':
      for (const q of sides) {
        box(q * 0.88, 0.86, 0, 0.1, 1.76, 0.1, cedar);
        box(q * 0.88, 0.07, 0, 0.22, 0.14, 0.81, cedar);
      }
      box(0, 1.61, 0, 1.95, 0.07, 0.08, oak);
      if (kind === 'millet')
        for (let i = -3; i <= 3; i++) {
          pole(i * 0.22, 1.38, 0, 0.08, 0.49, leaf);
          for (const q of sides) oval(i * 0.22 + q * 0.05, 1.02 + (i % 2) * 0.08, 0, 0.124, 0.62, 0.19, q === 1 ? gold : oak);
        }
      else
        for (let i = -1; i <= 1; i++) {
          const c = [sky, ivory, rose][i + 1];
          box(i * 0.55, 1.3, 0, 0.38, 0.61, 0.07, c);
          box(i * 0.55, 1.49, 0, 0.52, 0.2, 0.08, c);
          for (const q of sides) box(i * 0.55 + q * 0.13, 1.61, 0, 0.053, 0.16, 0.13, red);
        }
      break;
    case 'trolley':
    case 'tea':
    case 'icecream':
    case 'citrus':
      for (const q of sides)
        for (const t of sides) {
          oval(q * 0.61, 0.2, t * 0.425, 0.4, 0.4, 0.14, ink);
          oval(q * 0.61, 0.2, t * 0.49, 0.2, 0.2, 0.05, ivory);
        }
      box(0, 0.37, 0, 1.67, 0.13, 1.02, ink);
      if (kind === 'trolley') {
        luggage(0.44);
        for (const q of sides) pole(-0.79, 0.95, q * 0.43, 0.09, 1.18, ink);
        box(-0.79, 1.56, 0, 0.16, 0.14, 1.03, sky);
        break;
      }
      awning(kind === 'tea' ? jade : kind === 'citrus' ? gold : rose);
      box(0, 0.69, 0, 1.58, 0.54, 0.91, kind === 'tea' ? jade : kind === 'citrus' ? oak : rose);
      box(0, 1, 0, 1.8, 0.1, 1.08, ivory);
      if (kind === 'icecream') {
        for (const [i, c] of [sky, ivory, rose].entries()) {
          pole((i - 1) * 0.47, 1.13, 0, 0.24, 0.17, cedar);
          part('cone', (i - 1) * 0.47, 1.26, 0, 0.31, 0.42, 0.31, oak, Math.PI);
          oval((i - 1) * 0.47, 1.53, 0, 0.41, 0.39, 0.41, c);
          oval((i - 1) * 0.47, 1.74, 0, 0.11, 0.11, 0.11, red);
        }
      } else if (kind === 'citrus') {
        for (const q of sides) {
          box(q * 0.41, 1.12, 0.04, 0.79, 0.14, 0.79, cedar);
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++) oval(q * 0.41 + i * 0.24, 1.25, j * 0.24, 0.26, 0.26, 0.26, q === 1 ? leaf : '#ff8924');
          oval(q * 0.41, 1.44, 0, 0.26, 0.26, 0.26, q === 1 ? leaf : gold);
        }
      } else {
        for (const q of sides) {
          pole(q * 0.43, 1.34, 0, 0.45, 0.59, q === 1 ? red : sky);
          pole(q * 0.43, 1.66, 0, 0.48, 0.08, ink);
          pole(q * 0.43, 1.72, 0, 0.13, 0.09, oak);
          box(q * 0.43, 1.2, 0.26, 0.08, 0.08, 0.2, ink);
        }
        pole(0, 1.19, 0.32, 0.22, 0.28, ivory);
      }
      break;
    case 'firstAid':
    case 'letters': {
      const aid = kind === 'firstAid';
      pole(0, 0.07, 0, 0.8, 0.14, ink);
      pole(0, 0.58, 0, 0.22, 1.06, jade);
      part('cushion', 0, 1.29, 0, 1.16, 1.02, 0.68, aid ? jade : red);
      if (aid) {
        box(0, 1.3, 0.35, 0.68, 0.2, 0.04, ivory);
        box(0, 1.3, 0.36, 0.2, 0.68, 0.04, ivory);
        box(0, 1.86, 0, 1.36, 0.12, 0.92, red);
      } else {
        box(0, 1.53, 0.35, 0.82, 0.12, 0.06, ink);
        box(0, 1.14, 0.35, 0.58, 0.34, 0.05, ivory);
        part('cone', 0, 1.21, 0.385, 0.53, 0.21, 0.03, oak, Math.PI);
        oval(0, 1.8, 0, 1.35, 0.32, 0.85, red);
      }
      break;
    }
    case 'pingpong':
      for (const q of sides) for (const t of sides) box(q * 0.77, 0.4, t * 0.42, 0.09, 0.8, 0.09, ink);
      box(0, 0.84, 0, 2, 0.1, 1.18, ivory);
      box(0, 0.9, 0, 1.93, 0.032, 1.11, '#157eb3');
      box(0, 0.92, 0, 1.93, 0.022, 0.024, ivory);
      box(0, 1.04, 0, 0.03, 0.24, 1.3, ink);
      box(0, 1.17, 0, 0.04, 0.035, 1.31, ivory);
      for (const q of sides) {
        pole(q * 0.55, 0.955, q * 0.21, 0.32, 0.078, q === 1 ? red : ink);
        box(q * 0.76, 0.95, q * 0.21, 0.23, 0.06, 0.084, oak);
      }
      oval(0.28, 0.99, -0.18, 0.14, 0.14, 0.14, ivory);
      break;
    case 'hydrant':
      pole(0, 0.61, 0, 0.54, 1.22, red);
      for (const y of [0.14, 1.14]) pole(0, y, 0, 0.7, 0.12, ink);
      oval(0, 1.23, 0, 0.59, 0.37, 0.59, red);
      pole(0, 1.44, 0, 0.17, 0.16, gold);
      for (const q of sides) {
        box(q * 0.34, 0.77, 0, 0.28, 0.32, 0.34, red);
        oval(q * 0.49, 0.77, 0, 0.18, 0.41, 0.41, gold);
        pole(q * 0.83, 0.39, 0.31, 0.154, 0.78, ink);
        pole(q * 0.83, 0.68, 0.31, 0.16, 0.12, gold);
      }
      break;
    case 'cafe':
      pole(0, 0.95, 0, 0.075, 1.91, cedar);
      pole(0, 0.72, 0, 0.93, 0.1, ivory);
      pole(0.24, 0.86, 0, 0.17, 0.19, red);
      part('cone', 0, 1.91, 0, 1.45, 0.48, 1.45, jade);
      pole(0, 1.68, 0, 1.45, 0.08, ivory);
      oval(0, 2.16, 0, 0.13, 0.13, 0.13, gold);
      for (const q of sides) {
        pole(q * 0.74, 0.24, 0, 0.16, 0.48, ink);
        box(q * 0.74, 0.48, 0, 0.48, 0.1, 0.55, oak);
        box(q * 0.96, 0.72, 0, 0.08, 0.53, 0.55, oak);
      }
      break;
    case 'surf':
      for (const q of sides) box(q * 0.77, 0.56, -0.21, 0.11, 1.12, 0.12, cedar);
      box(0, 0.87, -0.18, 1.68, 0.12, 0.14, oak);
      for (const [i, c] of [red, sky, gold].entries()) {
        const h = i === 1 ? 2.61 : 2.28;
        oval((i - 1) * 0.58, h / 2, 0, 0.56, h, 0.24, c);
        oval((i - 1) * 0.58, h / 2, 0.042, 0.092, h * 0.93, 0.18, ivory);
      }
      box(0, 0.45, 0.18, 1.68, 0.14, 0.12, oak);
      break;
    case 'rescue':
      for (const q of sides) box(q * 0.48, 0.93, -0.21, 0.13, 1.86, 0.15, cedar);
      box(0, 1.47, -0.14, 1.54, 0.24, 0.14, oak);
      ring(0, 1.26, 0.06, 1.5, '#ff561d');
      for (const q of sides) {
        box(q * 0.75, 1.26, 0.06, 0.26, 0.23, 0.26, ivory);
        box(0, 1.26 + q * 0.75, 0.06, 0.23, 0.26, 0.26, ivory);
      }
      break;
    case 'well':
      pole(0, 0.35, 0, 1.35, 0.7, '#937f6a');
      pole(0, 0.74, 0, 1.44, 0.14, '#cfb492');
      pole(0, 0.817, 0, 1.13, 0.02, ink);
      for (const q of sides) box(q * 0.81, 0.85, 0, 0.13, 1.7, 0.14, cedar);
      box(0, 1.36, 0, 1.67, 0.12, 0.12, oak);
      pole(0.22, 1.19, 0, 0.038, 0.36, cedar);
      pole(0.22, 0.99, 0, 0.34, 0.29, oak);
      pole(0.22, 1.12, 0, 0.37, 0.05, ink);
      roof(red);
      for (let i = -4; i <= 4; i++) box(i * 0.2, 2.15 - Math.abs(i) * 0.094, 0, 0.067, 0.062, 1.32, '#ff9862');
      break;
    case 'bikes':
      for (const q of sides) {
        ring(q * 0.55, 0.36, 0, 0.62, ink);
        pole(q * 0.55, 0.67, 0, 0.067, 0.67, sky);
        box(q * 0.55, 1.01, 0, 0.29, 0.09, 0.15, ink);
        oval(q * 0.55, 0.36, 0, 0.13, 0.13, 0.13, ivory);
      }
      box(0, 0.46, 0, 1.14, 0.09, 0.08, sky);
      box(0, 0.75, 0, 1.14, 0.08, 0.08, sky);
      pole(0, 0.58, 0, 0.075, 0.35, sky);
      ring(0, 0.44, 0.04, 0.23, cedar);
      box(0.73, 0.86, 0, 0.35, 0.23, 0.34, oak);
      box(-0.55, 0.19, 0, 0.11, 0.38, 0.49, ink);
      break;
    case 'topiary':
      for (const q of sides) {
        pole(q * 0.48, 0.24, 0, 0.62, 0.48, cedar);
        pole(q * 0.48, 0.43, 0, 0.7, 0.12, oak);
        pole(q * 0.48, 0.85, 0, 0.11, 0.9, cedar);
        oval(q * 0.48, 1.15, 0, 0.89, 0.85, 0.89, jade);
        oval(q * 0.48, 1.66, 0, 0.59, 0.59, 0.59, leaf);
      }
      break;
    default: {
      const color = { roses: rose, lavender: '#ac7bec', sunflowers: gold, grasses: '#eee2a3' }[kind];
      box(0, 0.23, 0, 1.86, 0.46, 0.8, cedar);
      box(0, 0.44, 0, 1.96, 0.105, 0.87, oak);
      for (let i = -3; i <= 3; i++) {
        const h = 1.04 + 0.18 * Math.sin(i * 4) + (kind === 'sunflowers' ? 0.32 : 0);
        const x = i * 0.25,
          z = (i % 2) * 0.18;
        pole(x, h / 2, z, 0.046, h, leaf);
        oval(x, 0.67, z, 0.42, 0.45, 0.46, i % 2 ? leaf : jade);
        oval(x, h, z, 0.26, kind === 'lavender' || kind === 'grasses' ? 0.57 : 0.28, 0.23, color);
        if (kind === 'sunflowers') oval(x, h, z + 0.11, 0.14, 0.14, 0.06, cedar);
      }
    }
  }
}

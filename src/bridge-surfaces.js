import * as THREE from 'three';

const city = {
  'migration-gender': ['#a18a70', '#dbc09a', '#735f57', 'timber'],
  'migration-justice': ['#8b989d', '#c5cbbe', '#526876', 'grid'],
  'gender-disability': ['#b3acad', '#e1d1c4', '#877781', 'bands'],
  'gender-soochow': ['#b0a19e', '#d8c3ad', '#826678', 'mosaic'],
  'justice-soochow': ['#727d7f', '#adb4b2', '#929782', 'slab'],
  'justice-expression': ['#898c8c', '#cad0bc', '#5e757c', 'checker'],
  'justice-transitional-justice': ['#8c9794', '#d8d9cd', '#657570', 'slab'],
  'transitional-justice-expression': ['#9a9b90', '#e0d9c6', '#69726a', 'edge'],
  'disability-soochow': ['#bec1b7', '#d6a758', '#668589', 'tactile'],
  'disability-children': ['#99a7a1', '#d5ccb3', '#73886e', 'dots'],
  'soochow-housing': ['#a37765', '#c5a38d', '#876449', 'brick'],
  'soochow-expression': ['#7a8080', '#d9d9c7', '#486b75', 'chevron'],
  'soochow-children': ['#9aa68e', '#d7b36e', '#738d91', 'play'],
  'children-labor': ['#a9aaa1', '#d7b779', '#667779', 'cycle'],
  'housing-indigenous': ['#ad9a85', '#d3ba90', '#896e53', 'inlay'],
  'labor-environment': ['#788a7a', '#b3baa4', '#5e7764', 'porous'],
  'indigenous-environment': ['#a1a48a', '#d8c6a1', '#77785e', 'aggregate'],
  'housing-expression': ['#b9947b', '#d4b699', '#8b7261', 'square']
};
const districts = {
  'red-tile-village': ['#957f6a', '#e1d9bb', '#adb8ac', 'centre'],
  'airport-island': ['#aaaeb0', '#dfcd95', '#939c98', 'centre'],
  'care-island': ['#c7bb9f', '#e1d3b1', '#dcd7b0', 'timber'],
  'learning-island': ['#686c72', '#e3d6b7', '#b75f50', 'edge'],
  'leisure-island': ['#646d6d', '#c9ba92', '#aab4ab', 'aggregate'],
  'civic-services-island': ['#939ca3', '#cdd1cd', '#477c98', 'slab'],
  'mall-island': ['#9ca6a8', '#e2dfc5', '#afc5bf', 'pinstripe'],
  'housing-services-island': ['#ad7767', '#d3ae92', '#b16250', 'brick'],
  'beach-island': ['#b4966b', '#d6b68c', '#d3bd91', 'inlay'],
  'harbor-island': ['#9a9b8c', '#d9cbb2', '#ddd9bd', 'square']
};

const cache = new Map();

function markings(pattern, x, y) {
  const edge = Math.min(x, 1 - x), center = Math.abs(x - .5);
  const brick = (x * 4 + (y >= .5 ? .5 : 0)) % 1;
  const square = (x * 4 % 1 < .022) || (y * 4 % 1 < .04);
  switch (pattern) {
    case 'timber': return y * 9 % 1 < .10 ? .44 : 0;
    case 'grid': return square ? .62 : 0;
    case 'bands': return x < .22 || x > .78 ? .44 : 0;
    case 'mosaic': return (Math.floor(x * 21) * 13 + Math.floor(y * 18) * 7) % 11 < 2 ? .55 : 0;
    case 'checker': return (Math.floor(x * 4) + Math.floor(y * 4)) % 2 === 0 ? .32 : 0;
    case 'tactile': return x > .16 && x < .29 ? .68 : 0;
    case 'dots': return Math.hypot(x * 9 % 1 - .5, y * 7 % 1 - .5) < .15 ? .60 : 0;
    case 'brick': return brick < .03 || y * 2 % 1 < .09 ? .58 : 0;
    case 'chevron': return (y + Math.abs(x - .5) * .8) * 5 % 1 < .20 ? .80 : 0;
    case 'play': return y > .12 && y < .53 && center > .21 ? .68 : 0;
    case 'cycle': return (center < .035 || edge < .04) && y < .48 ? .70 : 0;
    case 'inlay': return edge < .12 || y * 5 % 1 < .06 ? .52 : 0;
    case 'porous': return square ? .56 : 0;
    case 'aggregate': return (Math.floor(x * 49) * 29 + Math.floor(y * 61) * 19) % 13 < 2 ? .35 : 0;
    case 'centre': return center < .040 && y < .44 ? .82 : 0;
    case 'edge': return edge < .095 ? .88 : 0;
    case 'pinstripe': return Math.abs(edge - .115) < .022 ? .95 : 0;
    case 'square': return square ? .41 : 0;
    default: return x * 3 % 1 < .038 || y < .048 ? .42 : 0;
  }
}

export const bridgeSurfaceKey = (from, to) => districts[to] ? to : `${from}-${to}`;

export function bridgeSurface(from, to) {
  const key = bridgeSurfaceKey(from, to);
  if (cache.has(key)) return cache.get(key);
  const [paint, marking, rail, pattern] = districts[to] ?? city[key];
  const base = new THREE.Color(paint), highlight = new THREE.Color(marking), color = new THREE.Color();
  const size = 64, bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    color.copy(base).lerp(highlight, markings(pattern, (x + .5) / size, (y + .5) / size));
    bytes.set([color.r * 255, color.g * 255, color.b * 255, 255], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const deck = new THREE.MeshStandardMaterial({ map, roughness: .86 });
  deck.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vMapUv.y *= max(1.0,length(modelMatrix[2].xyz)*0.43);
    `);
  };
  const result = { deck, rail: new THREE.MeshStandardMaterial({ color: rail, roughness: .76, metalness: .12 }) };
  cache.set(key, result);
  return result;
}

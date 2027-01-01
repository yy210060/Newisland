import * as THREE from 'three';
import { groundById, ranges } from './islands.js';
import { places } from './places.js';

const reflecting = new Map();
const skies = new Map();
const districts = ['soochow', 'mall-island', 'care-island', 'okinawa'].map(id => groundById.get(id));
let dark = false, district;

function silhouettes(origin) {
  if (!origin) return [];
  const viewZ = origin.z + 7.5;
  const shape = (x, z, width, low, high, color) => {
    const dx = x - origin.x, dz = z - viewZ;
    const distance = Math.max(2, Math.hypot(dx, dz));
    return {
      u: Math.atan2(dz, dx) / (Math.PI * 2) + .5,
      span: Math.atan2(width / 2, distance) / (Math.PI * 2),
      lower: Math.atan2(low, distance), upper: Math.atan2(high, distance), distance, color
    };
  };
  const roofs = places.filter(place => place.interior).map(place => {
    const island = groundById.get(place.island);
    const high = place.id === 'tower' ? 24 : 1.4 + (place.floors ?? (place.id === 'campus' ? 3 : 1)) * 1.25;
    return shape(island.x + place.local[0], island.z + place.local[1], place.size[0], -1.85, high, place.color);
  });
  const hills = ranges.map(hill => shape(hill.x, hill.z, hill.radius * 1.65, -2.6, hill.peak, null));
  return [...roofs, ...hills].filter(face => face.distance < 155).sort((a, b) => a.distance - b.distance);
}

// Nearby landmarks contribute directional silhouettes to the prefiltered reflection.
function reflectionSky(night, origin) {
  const key = (origin?.id ?? 'seascape') + (night ? '-night' : '-day');
  if (skies.has(key)) return skies.get(key);
  const width = 192, height = 96;
  // Each district has exactly the same sky and water. Copy that exposure
  // once, then replace only pixels covered by the nearest hill or facade.
  const pixels = origin ? reflectionSky(night).image.data.slice() : new Uint8Array(width * height * 4);
  const horizon = night ? new THREE.Color('#263e52') : new THREE.Color('#c9e0e3');
  const zenith = night ? new THREE.Color('#102338') : new THREE.Color('#7298bd');
  const sea = night ? new THREE.Color('#152934') : new THREE.Color('#64868c');
  const grove = night ? new THREE.Color('#142b31') : new THREE.Color('#5e7568');
  const windows = new THREE.Color('#a38c65');
  const warmLight = new THREE.Color(night ? '#a1b6d1' : '#fff0c9');
  const shallows = new THREE.Color(night ? '#29475a' : '#82b8b5');
  const skyline = silhouettes(origin);
  for (const face of skyline) {
    face.tint = (face.color ? new THREE.Color(face.color) : grove.clone()).multiplyScalar(night ? .36 : .86);
  }
  // The wrap test is independent of elevation. Preserve front-to-back
  // ordering in each column, including at the equirectangular seam.
  const columns = Array.from({ length: width }, (_, i) => {
    const u = i / width;
    const sun = Math.max(0, Math.cos((u - .72) * Math.PI * 2));
    const faces = skyline.filter(face => {
      const d = u - face.u;
      return Math.abs(d - Math.round(d)) < face.span;
    });
    return { faces, haze: sun ** 22, azimuth: sun ** 8, sway: u * Math.PI * 6,
      banks: .036 + Math.sin(u * 22) * .023 + Math.sin(u * 57) * .029 };
  });
  const rgb = new THREE.Color(), row = new THREE.Color();
  for (let j = 0; j < height; j++) {
    const elevation = (j / (height - 1) - .5) * Math.PI;
    const skylineRow = elevation < .28 && elevation > -.41;
    if (origin && !skylineRow) continue;
    const haze = Math.exp(-Math.pow((elevation - .61) * 7.9, 2));
    const fade = Math.min(1, (-elevation - .16) * 3) * Math.cos(elevation);
    row.copy(horizon).lerp(elevation > 0 ? zenith : sea, Math.min(1, Math.abs(elevation) * .98));
    for (let i = 0; i < width; i++) {
      const column = columns[i];
      if (origin) {
        const face = column.faces.find(f => elevation >= f.lower && elevation <= f.upper);
        if (!face) continue;
        rgb.copy(face.tint);
        if (face.color && night && i % 4 < 2 && j % 4 === 1) rgb.lerp(windows, .68);
      } else {
        rgb.copy(row);
        // Vertical windows also show the illuminated lower hemisphere.
        if (elevation < -.16) {
          const sway = Math.sin(column.sway + elevation * 2);
          const band = Math.cos(elevation * 11 + sway) * .5 + .5;
          rgb.lerp(shallows, (.26 + band * .49) * fade);
          rgb.lerp(warmLight, column.azimuth * (.18 + .49 * band) * fade);
        }
        if (skylineRow && elevation < column.banks && elevation > -.16) rgb.copy(grove);
      }
      rgb.lerp(warmLight, column.haze * haze * (night ? .70 : .91));
      const idx = (j * width + i) * 4;
      pixels[idx] = rgb.r * 255;
      pixels[idx + 1] = rgb.g * 255;
      pixels[idx + 2] = rgb.b * 255;
      pixels[idx + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.mapping = THREE.EquirectangularReflectionMapping;
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  skies.set(key, map);
  return map;
}

export function reflectMaterial(material, intensity) {
  reflecting.set(material, intensity);
  const next = reflectionSky(dark, district);
  // Day and night use the same map layout and resolution.
  if (material.envMap?.mapping !== next.mapping) material.needsUpdate = true;
  material.envMap = next;
  material.envMapIntensity = intensity * (dark ? .62 : 1);
  return material;
}

export function setArtLight(night) {
  if (dark === night) return;
  dark = night;
  for (const [material, intensity] of reflecting) reflectMaterial(material, intensity);
}

export function focusArtLight(target, close, mobile=false) {
  // A small exit margin prevents repeated reflection swaps during touch jitter.
  if (mobile && close && district && Math.hypot(target.x-district.x,target.z-district.z)<district.radius+5.5) return;
  const next = close ? districts.find(island => Math.hypot(target.x - island.x, target.z - island.z) < island.radius + 4) : undefined;
  if (district === next) return;
  district = next;
  for (const [material, intensity] of reflecting) reflectMaterial(material, intensity);
}

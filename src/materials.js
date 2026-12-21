import * as THREE from 'three';
import { reflectMaterial } from './art-light.js';

const fract = x => x - Math.floor(x);
const grain = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const soften = (edge, width, x) => {
  const t = THREE.MathUtils.clamp((x - edge) / width, 0, 1);
  return t * t * (3 - 2 * t);
};

function masonry(u, v, cols, rows, mortar, brick) {
  const row = Math.floor(v * rows), col = Math.floor(u * cols + row * .5) % cols;
  const x = fract(u * cols + row * .5), y = fract(v * rows);
  const joint = Math.min(x, 1 - x, y, 1 - y);
  const relief = soften(mortar, brick ? .065 : .046, joint);
  const batch = grain(col, row);
  const flecks = Math.sin(u * Math.PI * 46 + Math.sin(v * Math.PI * 18)) * Math.sin(v * Math.PI * 42);
  const pits = grain(Math.floor(132*u), Math.floor(132*v)) > .96 ? .11 : 0;
  const face = .82 - pits + batch * .145 + flecks * (brick ? .033 : .061);
  return [THREE.MathUtils.lerp(brick ? .54 : .67, face, relief), .25 + relief * (.59 - pits + flecks * .035)];
}

const surfaces = {
  paint: { roughness: .76 },
  linen: { roughness: .96, repeat: [2, 2], relief: .0017, pattern(u,v) {
    const warp = Math.sin(2 * Math.PI * 36 * u);
    const weft = Math.cos(2 * Math.PI * 36 * v);
    return [.91 + .045 * (warp + weft), .5 + .22 * warp * weft];
  }},
  terrazzo: { roughness: .53, repeat: [.72,.72], relief: .003, pattern(u,v) {
    const x = u * 24, y = v * 24;
    const chip = grain(Math.floor(x), Math.floor(y));
    const speck = Math.hypot(fract(x)-.5, fract(y)-.5) < .09 + chip * .26;
    const joint = soften(0,.009,Math.min(u,v,1-u,1-v));
    return [(speck ? .52 + chip * .48 : .92) * (.77 + .23 * joint), .35 + .4 * joint];
  }},
  brick: { repeat: [1.35, 1.35], roughness: .84, relief: .014,
    pattern: (u, v) => masonry(u, v, 6, 8, .040, true) },
  stone: { repeat: [.75, .75], roughness: .89, relief: .017,
    pattern: (u, v) => masonry(u, v, 3, 4, .018, false) },
  concrete: { repeat: [.55, .55], roughness: .93, relief: .012, pattern(u, v) {
    const seam = soften(.005, .026, Math.min(u, 1 - u, v, 1 - v));
    const mineral = Math.sin(u * Math.PI * 34 + 2 * Math.sin(v * Math.PI * 8)) * Math.sin(v * Math.PI * 24);
    return [.75 + .18 * seam + mineral * .037, .38 + .44 * seam + mineral * .048];
  }},
  timber: { repeat: [.82, .82], roughness: .78, relief: .014, pattern(u, v) {
    const seam = soften(.014, .052, Math.min(fract(v * 5), 1 - fract(v * 5)));
    const knot = Math.exp(-(((u-.43)*10)**2 + ((v-.51)*28)**2));
    const fiber = Math.sin(9*knot + v * Math.PI * 76 + 2 * Math.sin(u * Math.PI * 4 + Math.sin(v * Math.PI * 6)));
    const shade = .80 + .12 * grain(5, Math.floor(v * 5)) + .075 * fiber - knot*.15;
    return [THREE.MathUtils.lerp(.47, shade, seam), .28 + .51 * seam + .050 * fiber];
  }},
  roof: { repeat: [1.08, 1.08], roughness: .87, relief: .027, pattern(u, v) {
    const seam = soften(.02, .13, Math.min(fract(v * 6), 1 - fract(v * 6)));
    const ridge = Math.sin(u * Math.PI * 16) * .5 + .5;
    const lip = fract(v * 6) * seam;
    const kiln = grain(Math.floor(u*8), Math.floor(v*6));
    return [.54 + .21*ridge + .12*seam + .10*lip + .09*kiln, .16 + .45*ridge**.64 + .13*seam + .25*lip];
  }},
  metal: { repeat: [.65, .65], roughness: .37, metalness: .32, relief: .004, pattern(u, v) {
    const brush = Math.sin(v * Math.PI * 94 + .22 * Math.sin(u * Math.PI * 6));
    return [.91 + .04 * brush, .68 + .08 * brush];
  }},
  glass: { roughness: .17, metalness: .19, pattern(u, v) {
    const glare = Math.sin(Math.PI * (v - .27)) * .5 + .5;
    return [.75 + .21 * glare, 0];
  }}
};

function surfaceTexture(pixels, side, color = false) {
  const map = new THREE.DataTexture(pixels, side, side);
  if (color) map.colorSpace = THREE.LinearSRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const materials = new Map();
export function materialFor(name = 'paint') {
  if (materials.has(name)) return materials.get(name);
  const { pattern, repeat, relief, ...props } = surfaces[name];
  const material = new THREE.MeshStandardMaterial(props);
  if (name === 'metal') reflectMaterial(material, .48);
  if (name === 'glass') reflectMaterial(material, 1.23);
  if (pattern) {
    const side = name === 'glass' ? 64 : 256;
    const albedo = new Uint8Array(side * side * 4);
    const height = relief ? new Float32Array(side * side) : null;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      const [face, relief] = pattern(x / side, y / side);
      const fleck = (grain(x, y) - .5) * (height ? .09 : .009);
      const value = 255 * THREE.MathUtils.clamp(face + fleck, 0, 1);
      albedo.set([value, value, value, 255], i);
      if (height) height[i / 4] = relief + fleck * .24;
    }
    material.map = surfaceTexture(albedo, side, true);
    if (height) {
      // Precompute the relief normal so shaded pixels only need one detail lookup.
      const normals = new Uint8Array(albedo.length);
      const at = (x, y) => height[((y + side) % side) * side + (x + side) % side];
      const slope = relief * side * .45;
      for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
        const u = (at(x - 1, y) - at(x + 1, y)) * slope;
        const v = (at(x, y - 1) - at(x, y + 1)) * slope;
        const norm = 127 / Math.hypot(u, v, 1);
        normals.set([128 + norm * u, 128 + norm * v, 128 + norm, 255], (y * side + x) * 4);
      }
      material.normalMap = surfaceTexture(normals, side);
    }
    if (repeat) {
      material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
          #include <uv_vertex>
          #ifdef USE_INSTANCING
            vec3 dimensions = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
            vec3 axis = abs(normal);
            vec2 stretch = max(vec2(.4), vec2(axis.x > .5 ? dimensions.z : dimensions.x, axis.y > .5 ? dimensions.z : dimensions.y) * vec2(${repeat[0]}, ${repeat[1]}));
            vMapUv *= stretch;
            #ifdef USE_NORMALMAP
              vNormalMapUv *= stretch;
            #endif
          #endif
        `);
      };
      material.customProgramCacheKey = () => name;
    }
  }
  materials.set(name, material);
  return material;
}

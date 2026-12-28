import { RedFormat, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';

// Bake soft contact shadows once when a cutaway opens. Each fixture only
// touches its own texel rectangle. The exterior and walkway stay unaffected.
export function roomShade(width, depth, fixtures) {
  const cols = Math.ceil(width * 32), rows = Math.ceil(depth * 32);
  // The contact layer is black throughout. Keep only the opacity byte
  // of each pixel, without reducing the resolution or changing filtering.
  const opacity = new Uint8Array(cols * rows);
  for (const [x, z, w, d, bottom] of fixtures) {
    const reach = .13 + bottom * .37;
    const intensity = 94 / (1 + bottom * 5);
    const cx = cols * (.5 + x / width), cz = rows * (.5 - z / depth);
    const rx = (w / 2 + reach) * cols / width, rz = (d / 2 + reach) * rows / depth;
    for (let j = Math.max(0, Math.floor(cz-rz)); j < Math.min(rows, cz+rz); j++) {
      const dz = Math.max(0, Math.abs(j+.5-cz) * depth/rows - d/2);
      for (let i = Math.max(0, Math.floor(cx-rx)); i < Math.min(cols, cx+rx); i++) {
        const dx = Math.max(0, Math.abs(i+.5-cx) * width/cols - w/2);
        const value = intensity * Math.max(0, 1 - Math.hypot(dx,dz)/reach) ** 2;
        const at = j*cols+i;
        opacity[at] = Math.max(opacity[at], value);
      }
    }
  }
  const map = new DataTexture(opacity, cols, rows, RedFormat);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  const mesh = new Mesh(new PlaneGeometry(width,depth), new MeshBasicMaterial({
    map, transparent:true, depthWrite:false, toneMapped:false
  }));
  mesh.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor *= vec4(0., 0., 0., texture2D(map, vMapUv).r);');
  };
  mesh.name = 'room-shade';
  mesh.rotation.x = -Math.PI/2;
  mesh.raycast = () => {};
  mesh.addEventListener('removed', () => {
    map.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  return mesh;
}

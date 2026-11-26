import * as THREE from 'three';
import { groundById } from './islands.js';
import { groundHeight } from './okinawa.js';

const polePaint = new THREE.MeshStandardMaterial({ color: '#8d9b9b', metalness: .64, roughness: .29 });
const stone = new THREE.MeshStandardMaterial({ color: '#858980', roughness: .91 });
const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91, side: THREE.DoubleSide });
const flagHeight = .73, flagWidth = 1.46;

export function makeWindFlags() {
  const group = new THREE.Group();
  const sites = [
    ['soochow', -4.74, 4.22, '#234d51', '#e4be78'],
    ['soochow', 4.71, 4.24, '#3a6360', '#ede4c7'],
    ['okinawa', 19.62, -9.51, '#336c71', '#e8cfab']
  ];
  const flags = sites.map(([id, x, z, paint, accent], index) => {
    const island = groundById.get(id);
    const node = new THREE.Group();
    const y = id === 'okinawa' ? groundHeight(x, z) : 1.65;
    node.position.set(island.x + x, y, island.z + z);
    node.name = 'wind-flag-' + (index + 1);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.13, .18, .15, 12), stone);
    plinth.position.y = .075;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.021, .028, 3.27, 11), polePaint);
    pole.position.y = 1.635;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.045, 9, 6), polePaint);
    cap.position.y = 3.29;
    const head = new THREE.Group();
    head.position.y = 2.75;
    const geo = new THREE.PlaneGeometry(flagWidth, flagHeight, 22, 10);
    geo.translate(flagWidth / 2 + .026, 0, 0);
    const position = geo.getAttribute('position');
    position.setUsage(THREE.DynamicDrawUsage);
    const rest = position.array.slice();
    const base = new THREE.Color(paint), trim = new THREE.Color(accent);
    const c = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1];
      const stripe = Math.abs(y + .25) < .068 || (x < .43 && Math.hypot(x - .265, y - .10) < .096);
      const color = stripe ? trim : base;
      color.toArray(c, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const cloth = new THREE.Mesh(geo, fabric);
    cloth.frustumCulled = false;
    head.add(cloth);
    node.add(plinth, pole, cap, head);
    node.traverse(obj => { obj.raycast = () => {}; });
    group.add(node);
    return { head, geo, position, rest };
  });
  let force = 7, last = NaN;
  function weather(data) {
    const angle = THREE.MathUtils.degToRad(data?.windDirection ?? 253);
    force = Math.max(0, data?.wind ?? 7);
    // Meteorological azimuth is the direction the wind comes from; the flag points downwind.
    for (const { head } of flags) head.rotation.y = -Math.PI / 2 - angle;
    last = NaN;
  }
  function update(seconds, reduced) {
    const t = reduced ? 0 : Math.floor(seconds * 24) / 24;
    if (last === t) return;
    last = t;
    const lift = THREE.MathUtils.smoothstep(force, .7, 15);
    for (const [number, { geo, position, rest }] of flags.entries()) {
      for (let i = 0; i < position.count; i++) {
        const x = rest[i * 3], y = rest[i * 3 + 1];
        const u = THREE.MathUtils.clamp((x - .026) / flagWidth, 0, 1);
        if (!u) continue;
        const phase = u * 6.7 - t * (2 + lift * 4.3) + number * .76;
        const wave = (Math.sin(phase + y * 1.4) + .37 * Math.sin(phase * 1.92 - y * 3.4)) *
          u ** 1.39 * (.048 + lift * .18);
        position.setXYZ(i, x - u ** 1.8 * (1 - lift) * .47,
          y - u ** 1.31 * (.075 + (1 - lift) * .53) + .16 * wave, wave);
      }
      position.needsUpdate = true;
      geo.computeVertexNormals();
    }
  }
  weather();
  update(0, true);
  return { group, weather, update };
}

import * as THREE from 'three';
import { downwind, gustAt, gustClock, gustFrequency, windAngle, windStrength } from './wind.js';
import { groundById } from './islands.js';
import { groundHeight } from './okinawa.js';

const polePaint = new THREE.MeshStandardMaterial({ color: '#8d9b9b', metalness: .64, roughness: .29 });
const stone = new THREE.MeshStandardMaterial({ color: '#858980', roughness: .91 });
const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91, side: THREE.DoubleSide });
const flagHeight = .73, flagWidth = 1.46, columns = 22;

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
    const geo = new THREE.PlaneGeometry(flagWidth, flagHeight, columns, 10);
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
    return { head, geo, position, rest, site: node.position, tempo: [1, .94, 1.08][index] };
  });
  const direction = new THREE.Vector2();
  let strength, last;
  function weather(data) {
    const angle = windAngle(data);
    downwind(data, direction);
    strength = windStrength(data);
    for (const flag of flags) {
      flag.head.rotation.y = Math.PI / 2 - angle;
      flag.phase = gustFrequency * (flag.site.x * direction.x + flag.site.z * direction.y);
    }
    last = NaN;
  }
  function update(seconds, reduced) {
    const t = reduced || !strength ? 0 : Math.floor(seconds * 24) / 24;
    if (last === t) return;
    last = t;
    const pressure = THREE.MathUtils.smoothstep(strength, .07, 1.58);
    for (const [number, { geo, position, rest, phase, tempo }] of flags.entries()) {
      const gust = gustAt(phase - gustClock(t, strength));
      const lift = pressure * (.82 + .18 * gust);
      const beat = number * .76 - t * (2 + pressure * 4.3) * tempo;
      // Integrate unit tangents from the pinned edge so gusts cannot stretch the cloth.
      for (let row = 0; row < position.count; row += columns + 1) {
        const seam = rest[row * 3 + 1];
        let x = rest[row * 3], y = seam, z = 0;
        for (let i = 1; i <= columns; i++) {
          const u = i / columns;
          const wave = u * 6.7 + beat + seam * 1.4;
          const side = (.06 + lift * (.40 + .52 * gust)) * (.22 + .78 * u) *
            (Math.sin(wave) + .37 * Math.sin(wave * 1.92 - seam * 3.4));
          const sag = (.04 + 1.05 * (1 - lift)) * (.25 + u * 1.3) + .11 * side;
          const step = (flagWidth / columns) / Math.sqrt(1 + sag * sag + side * side);
          x += step;
          y -= step * sag;
          z += step * side;
          position.setXYZ(row + i, x, y, z);
        }
      }
      position.needsUpdate = true;
      geo.computeVertexNormals();
    }
  }
  weather();
  update(0, true);
  return { group, weather, update };
}

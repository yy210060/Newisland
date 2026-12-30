import { vesselWake, moveWake } from './vessel-wake.js';
import { seaLevel } from './ocean.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { reflectMaterial } from './art-light.js';
import { nightBatch } from './night-lighting.js';
import { mountSceneModel } from './close-models.js';

export const seaLanes = [
  { start: -173, end: 173, z: 138 },
  { start: -170, end: 170, z: -134 }
];
const windowSeconds = 82;
const hash = (seed, slot) => {
  let x = Math.imul((seed >>> 0) ^ Math.imul(slot + 1, 0x9e3779b1), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

function voyage(seed, slot) {
  const order = hash(seed, Math.floor(slot / 2) * 17);
  const start = slot === 0 ? 2 : 4 + hash(seed, slot * 17 + 1) * 13;
  const duration = 53 + hash(seed, slot * 17 + 2) * 9;
  const index = (Number(order > .5) + slot) % seaLanes.length;
  return {start, duration, index, kind: index ? 'cargo' : 'cruise'};
}

export function passageAt(seconds, seed) {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const slot = Math.floor(seconds / windowSeconds);
  const {start, duration, index, kind} = voyage(seed, slot);
  const progress = (seconds % windowSeconds - start) / duration;
  if (progress < 0 || progress >= 1) return null;
  const line = seaLanes[index];
  const direction = hash(seed, slot * 17 + 3) > .5 ? 1 : -1;
  const t = direction === 1 ? progress : 1 - progress;
  return { kind, direction, z: line.z, x: THREE.MathUtils.lerp(line.start, line.end, t) };
}

const unit = new THREE.BoxGeometry(1, 1, 1);
const roundedDeck = new RoundedBoxGeometry(1, 1, 1, 1, .072);
const profile = new THREE.Shape().moveTo(0, .50)
  .bezierCurveTo(.24, .41, .50, .26, .50, .01)
  .lineTo(.43, -.39).quadraticCurveTo(.35, -.48, .25, -.49)
  .lineTo(-.25, -.49).quadraticCurveTo(-.35, -.48, -.43, -.39).lineTo(-.50, .01)
  .bezierCurveTo(-.50, .26, -.24, .41, 0, .50);
const hullShape = new THREE.ExtrudeGeometry(profile, {
  depth: .65, bevelEnabled: true, bevelThickness: .14, bevelSize: .027, bevelSegments: 2, curveSegments: 6
}).translate(0, 0, -.325).rotateX(Math.PI / 2);
const mat = color => new THREE.MeshStandardMaterial({ color, roughness: .8 });
function component(group, x, y, z, w, h, d, material, geometry = unit) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  group.add(mesh);
}

function ship(cargo) {
  const group = new THREE.Group();
  group.raycast = () => {};
  component(group, 0, .01, 0, 2.2, .92, 9.7, mat(cargo ? '#36525e' : '#668c96'), hullShape);
  component(group, 0, .48, -.28, 1.89, .31, 7.70, mat(cargo ? '#a39977' : '#e9e5cd'), roundedDeck);
  component(group, 0, .10, 0, 2.23, .079, 9.68, mat(cargo ? '#974e46' : '#c78b74'), hullShape);
  const lights = [];
  if (cargo) {
    const paints = ['#994f3e', '#b29b62', '#718c91', '#74977d', '#465e71'].map(mat);
    for (let row = 0; row < 6; row++) for (const side of [-1, 1]) {
      for (let layer = 0; layer < 2; layer++) {
        if (layer === 1 && (row + side) % 5 === 0) continue;
        component(group, side * .43, .76 + layer * .33, -1.48 + row * .87, .76, .31, .80, paints[(row + layer + side + 1) % paints.length]);
      }
    }
    component(group, 0, 1, -3.07, 1.45, 1.24, 1.03, mat('#e1dac1'), roundedDeck);
    component(group, 0, 1.69, -3.07, 1.52, .22, 1.14, mat('#749398'));
    component(group, 0, 1.73, -3.09, .045, .58, .047, mat('#c2c5ac'));
    component(group, 0, 2.04, -3.09, .91, .061, .061, mat('#d4d0b5'));
    for (const side of [-1, 1]) {
      component(group, side * .73, 1.31, -3.09, .038, .20, .73, mat('#4f7579'));
      component(group, side * .86, .68, -.58, .09, .11, 4.82, mat('#bba785'));
      for (let i = 0; i < 4; i++) component(group, side * .54, .925, -.58 + i * .76,
        .078, .043, .16, mat('#cfb48a'));
    }
    lights.push({ x: 0, y: 1.30, z: -2.54, w: 1.12, h: .14, d: .03, paint: '#ffdca0' });
  } else {
    const ivory = mat('#e6e0c5');
    const glass = reflectMaterial(new THREE.MeshStandardMaterial({ color: '#648d94', roughness: .32, metalness: .28 }), .65);
    for (let level = 0; level < 3; level++) {
      const length = 6.9 - level * 1.4, y = .72 + level * .43;
      component(group, 0, y, -.27, 1.77 - level * .19, .40, length, ivory, roundedDeck);
      for (const side of [-1, 1]) {
        const x = side * (.887 - level * .095);
        component(group, x, y + .01, -.27, .035, .16, length * .91, glass);
        for (let i = -3; i <= 3; i++) lights.push({ x: x + side * .021, y: y + .013, z: -.27 + i * length / 7.7,
          w: .02, h: .090, d: length / 13, paint: '#ffcf8d' });
      }
    }
    for (const side of [-1, 1]) {
      component(group, side * .83, .87, .08, .28, .22, 1.24, mat('#cd9365'), roundedDeck);
      component(group, side * .78, .89, -1.47, .28, .22, 1.15, mat('#c99063'), roundedDeck);
      component(group, side * .83, 1.07, .12, .036, .090, 3.75, ivory);
    }
    component(group, 0, 2.05, 1.01, .85, .17, 1.48, mat('#91a9a2'), roundedDeck);
    component(group, 0, 1.96, 2.38, 1.23, .24, .46, glass, roundedDeck);
    component(group, 0, 2.12, -1.40, .56, .61, .47, mat('#ab6f56'));
    component(group, 0, 2.43, -1.40, .61, .13, .53, mat('#597279'));
  }
  for (const [x, paint] of [[-.93, '#e2776a'], [.93, '#8cc6a2']]) lights.push({ x, y: .73, z: 3.49, w: .10, h: .11, d: .13, paint });
  lights.push({ x: 0, y: .58, z: -4.83, w: .12, h: .10, d: .13, paint: '#f4e3b8' });
  group.add(nightBatch(lights));
  return group;
}

export function makeOffshoreTraffic(seed = Math.floor(Math.random() * 0x100000000), invalidate, mount = mountSceneModel) {
  const group = new THREE.Group();
  const vessels = { cruise: new THREE.Group(), cargo: new THREE.Group() };
  const wake = vesselWake(true);
  group.add(vessels.cruise, vessels.cargo, wake);
  const requested = new Set();
  let active = null;
  function show() {
    for (const kind of ['cargo', 'cruise']) {
      vessels[kind].visible = active === kind && vessels[kind].children.length > 0;
    }
    wake.visible = active !== null && vessels[active].visible;
    const scale = active && vessels[active].userData.wakeScale || 1;
    wake.scale.set(scale, 1, scale);
  }
  function prepare(kind) {
    if (requested.has(kind)) return;
    requested.add(kind);
    const vessel = vessels[kind];
    function fallback() {
      const hull = ship(kind === 'cargo');
      hull.traverse(part => { if (part.isMesh) part.raycast = () => {}; });
      vessel.add(hull);
    }
    if (typeof document === 'undefined' && mount === mountSceneModel) {
      fallback();
      return;
    }
    void mount('atlas-' + kind + '-ship', vessel, null, null, model => {
      if (kind === 'cruise') {
        const bounds = new THREE.Box3().setFromObject(model);
        const scale = 14.6 / (bounds.max.x - bounds.min.x);
        if (!Number.isFinite(scale) || scale <= 0) return false;
        model.rotation.y = Math.PI / 2;
        model.scale.setScalar(scale);
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.set(-center.z * scale, 1.55 * scale - .42, center.x * scale);
      }
      model.traverse(part => { part.raycast = () => {}; });
      vessel.userData.wakeScale = kind === 'cargo' ? 1.22 : 1.52;
    }).then(model => {
      if (!model) fallback();
      show();
      invalidate?.();
    });
  }
  show();
  let lastSlot = -1, now, next;
  return {
    group,
    update(seconds, reduced) {
      if (!reduced && Number.isFinite(seconds) && seconds >= 0) {
        // The second passage starts at least 86 seconds after launch.
        // Keep its download out of the first frame and off the reduced-motion path.
        const slot = Math.floor(seconds / windowSeconds);
        if (slot !== lastSlot) {
          lastSlot = slot;
          now = voyage(seed, slot);
          next = voyage(seed, slot + 1);
        }
        const elapsed = seconds % windowSeconds;
        if (elapsed >= now.start - 15 && elapsed < now.start + now.duration) prepare(now.kind);
        if (elapsed >= windowSeconds + next.start - 15) prepare(next.kind);
      }
      const current = reduced ? null : passageAt(seconds, seed);
      active = current?.kind ?? null;
      show();
      if (!current) {
        wake.userData.sampled = false;
        return;
      }
      const ship = vessels[current.kind];
      ship.position.set(current.x, -.08 + Math.sin(seconds * 2.2) * .055, current.z);
      ship.rotation.set(0, current.direction * Math.PI / 2, Math.sin(seconds * 1.3) * .018);
      moveWake(wake, ship, seaLevel, seconds, true, false, 6, current.kind === 'cargo' ? .9 : 1);
      wake.visible = ship.visible && wake.visible;
    }
  };
}

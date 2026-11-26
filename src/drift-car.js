import * as THREE from 'three';
import { nightBatch } from './night-lighting.js';
import { driftRoadPose } from './okinawa.js';
import { mountSceneModel } from './close-models.js';
import { reflectMaterial } from './art-light.js';

export const driftLapSeconds = 64;
const white = new THREE.MeshStandardMaterial({ color: '#eee9dc', roughness: .50 });
const black = new THREE.MeshStandardMaterial({ color: '#253036', roughness: .67 });
const glass = new THREE.MeshStandardMaterial({ color: '#668e96', roughness: .34, metalness: .19 });
const rim = new THREE.MeshStandardMaterial({ color: '#acaba2', roughness: .44, metalness: .43 });
const base = new THREE.BoxGeometry(1, 1, 1);
const wheel = new THREE.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2);
const spokeForm = new THREE.BoxGeometry(.011, .096, .011);

function tireHaze() {
  const side = 48;
  const pixels = new Uint8Array(side * side * 4);
  for (let row = 0; row < side; row++) for (let col = 0; col < side; col++) {
    const x = (col + .5) / side * 2 - 1, y = (row + .5) / side * 2 - 1;
    const cloud = .06 * Math.sin(x * 17 + Math.cos(y * 11)) + .08 * Math.sin(x * 9 - y * 7);
    const alpha = (1 - THREE.MathUtils.smoothstep(Math.hypot(x, y) + cloud, .08, .91)) ** 1.7;
    pixels.set([255, 255, 255, 255 * alpha], (row * side + col) * 4);
  }
  const texture = new THREE.DataTexture(pixels, side, side);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
const tireSmoke = tireHaze();

function box(group, material, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(base, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  group.add(mesh);
  return mesh;
}

export function makeDriftCar(invalidate) {
  const group = new THREE.Group(), chassis = new THREE.Group(), fallback = new THREE.Group();
  group.name = 'ae86-scenic-car';
  chassis.add(fallback);
  group.add(chassis);
  box(fallback, black, 0, .158, 0, .549, .095, 1.42);
  box(fallback, white, 0, .242, 0, .55, .145, 1.39);
  box(fallback, white, 0, .315, .385, .534, .047, .55).rotation.x = .06;
  box(fallback, glass, 0, .382, -.127, .452, .126, .625);
  box(fallback, white, 0, .472, -.112, .402, .031, .405);
  box(fallback, glass, 0, .352, -.511, .44, .047, .325).rotation.x = -.44;
  box(fallback, glass, 0, .394, .198, .452, .046, .25).rotation.x = .65;
  box(fallback, black, 0, .320, -.652, .535, .026, .14);
  box(fallback, black, 0, .208, .705, .507, .045, .032);
  const steering = [], tires = [];
  for (const s of [-1, 1]) {
    box(fallback, black, s * .277, .249, -.02, .017, .046, 1.36);
    box(fallback, white, s * .195, .300, .57, .124, .022, .146);
    box(fallback, white, s * .279, .369, .19, .078, .026, .065);
    box(fallback, black, s * .231, .383, -.079, .022, .128, .047);
    const brake = new THREE.MeshStandardMaterial({ color: '#ab4236', roughness: .46 });
    box(fallback, brake, s * .159, .248, -.707, .149, .053, .022);
    for (const z of [-.448, .418]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * .248, .124, z);
      const axle = new THREE.Group();
      const tire = new THREE.Mesh(wheel, black);
      tire.scale.set(.104, .123, .123);
      const hub = new THREE.Mesh(wheel, rim);
      hub.position.x = s * .055;
      hub.scale.set(.018, .066, .066);
      const spokes = new THREE.InstancedMesh(spokeForm, rim, 5);
      const arm = new THREE.Matrix4();
      for (let spoke = 0; spoke < spokes.count; spoke++) {
        spokes.setMatrixAt(spoke, arm.makeRotationX(spoke * Math.PI * 2 / spokes.count).setPosition(s * .067, 0, 0));
      }
      axle.add(tire, hub, spokes);
      hinge.add(axle);
      fallback.add(hinge);
      tires.push(axle);
      if (z > 0) steering.push(hinge);
    }
  }
  fallback.add(nightBatch([-.195, .195].flatMap(x => [
    { x, y: .235, z: .727, w: .106, h: .025, d: .014, paint: '#fff1c6' },
    { x: x * .79, y: .248, z: -.722, w: .122, h: .030, d: .01, paint: '#ed795f' }
  ])));
  const smoke = new THREE.Group();
  smoke.name = 'ae86-drift-haze';
  const puffs = Array.from({ length: 8 }, () =>
    new THREE.Sprite(new THREE.SpriteMaterial({
      color: '#ddd8c8', map: tireSmoke, transparent: true, depthWrite: false, opacity: 0
    })));
  smoke.add(...puffs);
  const history = new THREE.Vector3();
  let night = false, spinParts = tires, steerParts = steering;
  const lamps = [];
  function headlights() {
    for (const lamp of lamps) {
      lamp.emissive.set(night ? '#fff1c1' : '#000000');
      lamp.emissiveIntensity = night ? 1.1 : 0;
    }
  }
  const ready = mountSceneModel('atlas-trueno', chassis, fallback, invalidate, detailed => {
    const turners = ['steering_FL', 'steering_FR'].map(name => detailed.getObjectByName(name));
    const wheels = ['spin_FL', 'spin_FR', 'spin_RL', 'spin_RR'].map(name => detailed.getObjectByName(name));
    if (turners.some(part => !part) || wheels.some(part => !part)) return false;
    spinParts = wheels;
    steerParts = turners;
    detailed.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = true;
      for (const mat of Array.isArray(part.material) ? part.material : [part.material]) {
        if (/paint|body|glass/i.test(mat.name)) reflectMaterial(mat, /glass/i.test(mat.name) ? 1.08 : .55);
        if (mat.name === 'headlight_lens' && mat.emissive && !lamps.includes(mat)) lamps.push(mat);
      }
    });
    headlights();
  });
  return {
    group, smoke, ready,
    light(on) { night = on; headlights(); },
    update(seconds, shuttle, reduced) {
      const turn = seconds / driftLapSeconds + .35;
      const { heading, slip, slope } = driftRoadPose(turn, group.position, shuttle);
      group.rotation.set(-slope, heading + slip, slip * .11, 'YXZ');
      for (const hinge of steerParts) hinge.rotation.y = -slip * 2.05;
      for (const axle of spinParts) axle.rotation.x = (seconds * 13.1) % (Math.PI * 2);
      for (const [i, puff] of puffs.entries()) {
        const age = ((seconds * 3 + i / 8) % 1) * .76 + i * .041;
        const previous = driftRoadPose(turn - age / driftLapSeconds, history, shuttle);
        const force = Math.max(0, Math.abs(previous.slip) - .125) * 2.25;
        puff.visible = !reduced && force > 0;
        if (!puff.visible) continue;
        const side = i % 2 ? -.27 : .27;
        puff.position.set(history.x - .58 * Math.sin(previous.heading) + side * Math.cos(previous.heading),
          history.y + .14 + age * .40, history.z - .58 * Math.cos(previous.heading) - side * Math.sin(previous.heading));
        puff.scale.set(.15 + age * .63, .12 + age * .49, 1);
        puff.material.opacity = force * (1 - Math.min(1, age)) * .71;
      }
    }
  };
}

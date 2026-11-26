import * as THREE from 'three';
import { makeInshoreBoat, makeInshoreWake, poseInshoreBoat } from './boat-art.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { civicIslandId, groundById } from './islands.js';
import { stations } from './rail-data.js';
import { placesById } from './places.js';
import { airportGate, flightPosition, nahaGate } from './flight.js';
import { shopStop, shuttleRoadPoint } from './okinawa.js';
import { makeDriftCar } from './drift-car.js';
import { reflectMaterial } from './art-light.js';
import { mountSceneModel } from './close-models.js';
import { coastalAlignment, coastalRailArt, loadModularTrack } from './rail-art.js';
import { addDistrictSigns } from './district-features.js';
import { duckPosition, duckSeats } from './plaza-ferry.js';
import { nightBatch, setNightLights } from './night-lighting.js';
import { serviceState } from './service-clock.js';
import { drillPoint, enginePosition, fireCourse, lostProperty } from './service-routes.js';
import { shuttleTimes } from './travel-schedule.js';
import { lap, railChannel, railFrame, railPoint, stationAccess, trainState, tunnel } from './rail-geometry.js';
export { railPoint, trainState } from './rail-geometry.js';

const tau = Math.PI * 2;
const shape = new THREE.BoxGeometry(1, 1, 1);
const standard = new Map();
const color = code => {
  if (!standard.has(code)) standard.set(code, new THREE.MeshStandardMaterial({ color: code, roughness: .86 }));
  return standard.get(code);
};

function box(parent, w, h, d, x, y, z, paint, angle = 0) {
  const mesh = new THREE.Mesh(shape, color(paint));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.rotation.y = angle;
  parent.add(mesh);
  return mesh;
}

function beam(parent, a, b, width, paint) {
  const p = box(parent, width, width, a.distanceTo(b), 0, 0, 0, paint);
  p.position.copy(a).lerp(b, .5);
  p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  return p;
}

function track(parent, invalidate) {
  const group = new THREE.Group();
  parent.add(group);
  const ballast = [];
  const rails = [[], []];
  const fallback = new THREE.Group();
  group.add(fallback);
  const n = 144;
  const sleepers = new THREE.InstancedMesh(shape, color('#8b816a'), n);
  const temp = new THREE.Object3D();
  const forward = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= n; i++) {
    const { position: p, forward: direction, normal } = railFrame(i / n);
    ballast.push(p.clone());
    rails[0].push(p.clone().addScaledVector(normal, -.31));
    rails[1].push(p.clone().addScaledVector(normal, .31));
    if (i < n) {
      temp.position.copy(p).setY(p.y - .06);
      temp.quaternion.setFromUnitVectors(forward, direction);
      temp.scale.set(1.12, .13, .37);
      temp.updateMatrix();
      sleepers.setMatrixAt(i, temp.matrix);
    }
  }
  const curve = new THREE.CatmullRomCurve3(ballast.slice(0, -1), true);
  const bedGeometry = new THREE.TubeGeometry(curve, n, .66, 8, true);
  const bedPositions = bedGeometry.getAttribute('position');
  for (let i = 0; i <= n; i++) {
    const y = curve.getPointAt(i / n).y;
    for (let j = 0; j <= 8; j++) {
      const index = i * 9 + j;
      bedPositions.setY(index, y - .315 + (bedPositions.getY(index) - y) * .30);
    }
  }
  bedGeometry.computeVertexNormals();
  const base = new THREE.Mesh(bedGeometry, color('#708377'));
  base.receiveShadow = true;
  group.add(base);
  fallback.add(sleepers);
  for (const offset of [-.019, -.010, .010, .019]) {
    const p = railPoint(railChannel.center + offset);
    box(group, .68, p.y, .68, p.x, p.y / 2 - .16, p.z, '#777c71');
  }
  for (const points of rails) {
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.slice(0, -1), true), n, .063, 4, true), color('#d1bc93'));
    fallback.add(rail);
  }
  const ready = [loadModularTrack(group, fallback, coastalAlignment(), coastalRailArt, invalidate)];
  for (const station of stations) {
    const { platform, forward, shore, landing } = stationAccess(station);
    const inland = shore.clone().sub(platform).setY(0).normalize();
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const angle = Math.atan2(forward.x, forward.z) + (right.dot(inland) < 0 ? Math.PI : 0);
    const stop = new THREE.Group();
    stop.name = 'station-' + station.island;
    stop.userData.transport = 'rail';
    stop.position.copy(platform);
    stop.rotation.y = angle;
    group.add(stop);
    for (const x of [-.74, .74]) for (const z of [-1.61, 1.61]) {
      box(stop, .22, 1.14, .25, x, -.82, z, '#777e77');
    }
    const shelterFallback = new THREE.Group();
    stop.add(shelterFallback);
    box(shelterFallback, 2.1, .30, 4.3, 0, -.15, 0, '#b1a390');
    box(shelterFallback, 1.78, .14, 3.82, .15, 1.94, 0, '#89958f');
    for (const z of [-1.53, 1.53]) box(shelterFallback, .10, 1.91, .12, .35, .955, z, '#778483');
    ready.push(mountSceneModel('atlas-coastal-platform', stop, shelterFallback, invalidate));

    box(stop, .052, .012, 4.16, -.94, .007, 0, '#f0c35f');
    const sign = new THREE.Group();
    sign.position.set(-.76, 1.57, -.12);
    sign.rotation.y = -Math.PI / 2;
    box(sign, 1.34, .31, .038, 0, 0, 0, '#24444a');
    addDistrictSigns(sign, [{ x: 0, y: 0, z: .025, width: 1.32, height: .30, text: [station.name], color: '#24444a' }]);
    stop.add(sign);
    stop.add(nightBatch([
      { x: .13, y: 1.573, z: 0, w: .085, h: .030, d: .61, paint: '#ffe6b3' },
      ...[-1.65, 1.65].map(z => ({ x: -.91, y: .049, z, w: .11, h: .025, d: .15, paint: '#ffc578' }))
    ]));
    if (station.island === 'children') {
      const showcase = new THREE.Group();
      showcase.name = 'childhood-rail-exhibit';
      showcase.position.set(.59, 0, 1.46);
      stop.add(showcase);
      box(showcase, .69, .14, .69, 0, .07, 0, '#46666b');
      ready.push(mountSceneModel('atlas-childhood-station-display', showcase, null, invalidate, model => {
        model.position.y = .14;
      }));
    }

    // The walking segment ends at the platform surface; the beam sits beneath it.
    const deck = beam(group, shore.clone().add(new THREE.Vector3(0, -.11, 0)),
      landing.clone().add(new THREE.Vector3(0, -.11, 0)), .80, '#a99a85');
    deck.scale.y = .22;
    const slope = landing.clone().sub(shore);
    deck.rotation.set(-Math.atan2(slope.y, Math.hypot(slope.x, slope.z)), Math.atan2(slope.x, slope.z), 0, 'YXZ');
    const post = shore.clone().lerp(landing, .40);
    box(group, .32, post.y + .25, .30, post.x, (post.y - .25) / 2, post.z, '#818779');
  }
  return Promise.allSettled(ready);
}

function makeTunnel(parent) {
  const group = new THREE.Group();
  group.userData.transport = 'rail';
  const bands = [[], [], []], segments = 23, columns = 12;
  function profile(step, edge) {
    const turn = THREE.MathUtils.lerp(tunnel.start, tunnel.end, step / segments);
    const { position, normal } = railFrame(turn);
    const a = edge / columns * Math.PI;
    const inner = position.clone().addScaledVector(normal, Math.cos(a) * tunnel.halfWidth)
      .setY(position.y + tunnel.spring + Math.sin(a) * (tunnel.height - tunnel.spring));
    const swell = Math.sin(step / segments * Math.PI);
    const outer = position.clone().addScaledVector(normal, Math.cos(a) * (2.6 + 1.1 * swell))
      .setY(position.y + .8 + Math.sin(a) * (2.85 + swell * (2.2 + .3 * Math.sin(edge * 2))));
    return { inner, outer, outerFoot: outer.clone().setY(-.22), innerFoot: inner.clone().setY(-.22) };
  }
  function quad(bucket, a, b, c, d) {
    bucket.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray());
  }
  for (let step = 0; step < segments; step++) {
    for (let col = 0; col < columns; col++) {
      const a = profile(step, col), b = profile(step + 1, col), c = profile(step + 1, col + 1), d = profile(step, col + 1);
      quad(bands[0], a.outer, b.outer, c.outer, d.outer);
      quad(bands[1], d.inner, c.inner, b.inner, a.inner);
    }
    for (const edge of [0, columns]) {
      const a = profile(step, edge), b = profile(step + 1, edge);
      quad(bands[0], a.outerFoot, b.outerFoot, b.outer, a.outer);
      quad(bands[1], a.inner, b.inner, b.innerFoot, a.innerFoot);
    }
  }
  for (const end of [0, segments]) {
    for (let col = 0; col < columns; col++) {
      const a = profile(end, col), b = profile(end, col + 1);
      quad(bands[2], a.inner, b.inner, b.outer, a.outer);
    }
    for (const edge of [0, columns]) {
      const a = profile(end, edge);
      quad(bands[2], a.innerFoot, a.inner, a.outer, a.outerFoot);
    }
  }
  for (const [index, vertices] of bands.entries()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: ['#718f69', '#4b5047', '#b2a486'][index], roughness: .97, side: THREE.DoubleSide
    })));
  }
  parent.add(group);
}

const railShell = new RoundedBoxGeometry(1.18, .93, 2.44, 3, .105);
const railNose = new RoundedBoxGeometry(1.172, .868, .56, 3, .175);
const railGlass = new RoundedBoxGeometry(.938, .43, .113, 3, .048);
const railWheel = new THREE.CylinderGeometry(.13, .13, .128, 12);
const smileCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-.45, .81, 1.262), new THREE.Vector3(-.28, .741, 1.279),
  new THREE.Vector3(0, .721, 1.284), new THREE.Vector3(.28, .741, 1.279),
  new THREE.Vector3(.45, .81, 1.262)
]);
const railSmile = new THREE.TubeGeometry(smileCurve, 20, .032, 6);
const steel = new THREE.MeshStandardMaterial({ color: '#d4dcdb', roughness: .36, metalness: .31 });
const coachGlazing = reflectMaterial(new THREE.MeshStandardMaterial({
  color: '#263e49', roughness: .25, metalness: .38
}), 1.04);

export function trainCar(index) {
  const car = new THREE.Group();
  const cabEnd = index === 0 ? 1 : index === 2 ? -1 : 0;
  const shell = new THREE.Mesh(railShell, steel);
  shell.position.y = .79;
  if (cabEnd) { shell.scale.z = .90; shell.position.z = -.082 * cabEnd; }
  car.add(shell);
  box(car, .92, .20, 2.35, 0, .26, 0, '#424d4d');
  box(car, .76, .06, 1.71, 0, 1.249, 0, '#9aa3a2');
  box(car, .38, .06, .72, 0, 1.302, -.27, '#bac1bf');
  for (const side of [-1, 1]) {
    for (const axle of [-.80, .80]) {
      const wheel = new THREE.Mesh(railWheel, color('#434a48'));
      wheel.position.set(side * .316, .166, axle);
      wheel.rotation.z = Math.PI / 2;
      car.add(wheel);
    }
    for (const windowZ of [-.66, 0, .66]) {
      box(car, .046, .277, .41, side * .577, .944, windowZ, '#253c45').material = coachGlazing;
    }
    box(car, .041, .072, 2.26, side * .58, .693, -.05 * cabEnd, '#71ab53');
    for (const door of [-.35, .35]) {
      box(car, .035, .588, .213, side * .582, .80, door, '#a3b5b2');
      box(car, .039, .265, .114, side * .590, .945, door, '#354d53');
      box(car, .039, .54, .010, side * .599, .80, door, '#6f8280');
    }
  }
  for (const end of [-1, 1]) {
    if (end === cabEnd) continue;
    box(car, .55, .64, .092, 0, .74, end * 1.19, '#4e5757');
    box(car, .29, .20, .033, 0, .86, end * 1.245, '#6e8290');
  }
  if (cabEnd) {
    const cab = new THREE.Group();
    cab.rotation.y = cabEnd === 1 ? 0 : Math.PI;
    const nose = new THREE.Mesh(railNose, steel);
    nose.position.set(0, .783, .981);
    const windshield = new THREE.Mesh(railGlass, coachGlazing);
    windshield.position.set(0, .986, 1.209);
    cab.add(nose, windshield, new THREE.Mesh(railSmile, color('#76ac59')));
    box(cab, .29, .053, .027, 0, 1.103, 1.267, '#839c82');
    const lamps = [];
    for (const side of [-1, 1]) {
      const paint = cabEnd === 1 ? '#fff0bf' : '#d94341';
      box(cab, .135, .085, .039, side * .335, .655, 1.231, paint);
      lamps.push({ x: side * .335, y: .655, z: 1.254, w: .116, h: .064, d: .021, paint });
    }
    cab.add(nightBatch(lamps));
    car.add(cab);
  }
  car.name = 'coastal-rail-car-' + index;
  car.userData.transport = 'rail';
  return car;
}

function planeModel() {
  const p = new THREE.Group();
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 6), color('#e9dabc'));
  nose.scale.set(.70, .68, 3.3);
  nose.position.y = .2;
  p.add(nose);
  box(p, 4.75, .15, .70, 0, .19, .10, '#dfc591');
  box(p, 1.85, .12, .41, 0, .32, -1.27, '#d59065');
  box(p, .18, .72, .52, 0, .53, -1.35, '#9fb4aa');
  box(p, .39, .35, .07, 0, .47, .84, '#6f9b9f');
  for (const side of [-1, 1]) box(p, .105, .20, .16, side * .23, -.04, -.12, '#555a56');
  box(p, .10, .14, .13, 0, -.06, .73, '#555a56');
  p.userData.transport = 'plane';
  return p;
}

function roadVehicle(paint) {
  const group = new THREE.Group();
  box(group, .79, .39, 1.56, 0, .38, 0, paint);
  box(group, .71, .28, .94, 0, .68, -.14, '#a5bdb3');
  box(group, .76, .08, .97, 0, .84, -.15, paint);
  for (const side of [-1, 1]) for (const z of [-.51, .51]) box(group, .11, .23, .24, side * .39, .15, z, '#414c4d');
  group.add(nightBatch([-.27, .27].map(x => ({ x, y: .43, z: .79, w: .15, h: .09, d: .028, paint: '#ffe0a6' }))));
  return group;
}

function wheelModel(invalidate) {
  const group = new THREE.Group();
  const fallback = new THREE.Group();
  const wheel = new THREE.Group();
  const radius = 2.33;
  const place = placesById.get('wheel');
  const island = groundById.get(place.island);
  group.position.set(island.x + place.local[0], 1.7, island.z + place.local[1]);
  group.userData.place = 'wheel';
  for (const side of [-1, 1]) beam(fallback, new THREE.Vector3(side * 1.65, 0, .12), new THREE.Vector3(0, 2.85, 0), .15, '#a98763');
  wheel.position.y = 2.86;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .085, 6, 32), color('#d9b878'));
  wheel.add(ring);
  const glow = Array.from({ length: 28 }, (_, i) => {
    const angle = tau * i / 28;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle), z: .09, w: .10, h: .10, d: .10, paint: i % 4 ? '#f5d7a1' : '#cce4c5' };
  });
  wheel.add(nightBatch(glow));
  const cars = [];
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    beam(wheel, new THREE.Vector3(), new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0), .08, '#d2bf97');
    const cart = new THREE.Group();
    cart.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    box(cart, .62, .45, .46, 0, -.18, 0, ['#b87b61', '#728d94', '#d1a05d', '#829967'][i % 4]);
    box(cart, .62, .07, .46, 0, .11, 0, '#e3c694');
    wheel.add(cart);
    cars.push(cart);
  }
  fallback.add(wheel);
  group.add(fallback);
  let rotor, cabins = [], night = false;
  function turn(time) {
    wheel.rotation.z = time * .268;
    for (const cart of cars) cart.rotation.z = -wheel.rotation.z;
    if (!rotor) return;
    rotor.rotation.z = wheel.rotation.z;
    for (const cabin of cabins) cabin.rotation.z = -rotor.rotation.z;
  }
  const ready = mountSceneModel('atlas-ferris-wheel', group, fallback, invalidate, model => {
    const nextRotor = model.getObjectByName('rotor');
    const nextCabins = nextRotor?.children.filter(part => /^cabin_\d+$/.test(part.name)).sort((a, b) => a.name.localeCompare(b.name));
    if (!nextCabins?.length) return false;
    rotor = nextRotor;
    cabins = nextCabins;
    const fixtures = glow.map(light => ({ ...light, z: .14 }));
    rotor.add(nightBatch(fixtures));
    setNightLights(model, night);
    turn(wheel.rotation.z / .268);
  });
  return {
    group, turn, ready,
    light(on) { night = on; },
    door(time) {
      let earliest;
      for (const [index, cabin] of (rotor ? cabins : cars).entries()) {
        const angle = -Math.PI / 2 - Math.atan2(cabin.position.y, cabin.position.x) - time * .268;
        const delay = ((angle % tau + tau) % tau) / .268;
        if (!earliest || delay < earliest.delay) earliest = { index, delay, lap: tau / .268 };
      }
      return earliest;
    },
    cabin(index) {
      const seats = rotor ? cabins : cars;
      const cart = seats[index % seats.length];
      const point = cart.getWorldPosition(new THREE.Vector3());
      if (rotor) point.y -= .16;
      return point;
    }
  };
}

function civicVehicles(parent, infrastructure, invalidate) {
  const origin = groundById.get(civicIslandId);
  const world = ([x, y, z]) => new THREE.Vector3(origin.x + x, y, origin.z + z);
  const pavement = new THREE.Group();
  pavement.position.set(origin.x, 0, origin.z);
  const road = fireCourse.map(([x, , z]) => new THREE.Vector3(x, 1.70, z));
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i];
    const center = a.clone().lerp(b, .5);
    box(pavement, 1.58, .095, a.distanceTo(b) + .58, center.x, center.y, center.z, '#9b9a86',
      Math.atan2(b.x - a.x, b.z - a.z));
  }
  const [x, y, z] = drillPoint;
  box(pavement, 1.9, .12, 1.27, x, y, z, '#b4a082');
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    box(pavement, .16, .10, .16, x + i * .35 - .35, y + .09, z + side * .44, '#c9ac65');
  }
  infrastructure.add(pavement);

  const engine = new THREE.Group();
  engine.name = 'fire-rescue-engine';
  engine.userData.place = 'fire';
  const fallback = new THREE.Group();
  engine.add(fallback);
  box(fallback, 1.02, .32, 1.92, 0, .29, 0, '#4a5453');
  box(fallback, 1.04, .82, .96, 0, .77, -.39, '#a85b50');
  box(fallback, .99, .79, .69, 0, .75, .51, '#b96152');
  box(fallback, .85, .26, .07, 0, .94, .874, '#91aaa4');
  box(fallback, .81, .11, .07, 0, .52, .887, '#d8c59e');
  box(fallback, .93, .11, 1.3, 0, 1.21, -.33, '#dbc5a0');
  for (const side of [-1, 1]) {
    box(fallback, .037, .51, .73, side * .53, .76, -.42, '#bcae97');
    box(fallback, .047, .28, .42, side * .51, .95, .53, '#88a6a3');
    for (const axle of [-.61, .59]) box(fallback, .13, .31, .33, side * .51, .18, axle, '#3f4a49');
  }
  const lamp = box(fallback, .62, .095, .22, 0, 1.28, .49, '#e4b467');
  const lampCover = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: '#f3b05f' }));
  lampCover.position.copy(lamp.position);
  lampCover.scale.set(.65, .10, .23);
  fallback.add(lampCover);
  parent.add(engine);
  const sirens = new Map();
  const ready = mountSceneModel('atlas-fire-truck', engine, fallback, invalidate, model => {
    model.position.y = .055;
    model.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = true;
      for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
        if (material.name === 'truck_siren_warm') sirens.set(material, new THREE.Color('#ff7b4d'));
        if (material.name === 'truck_siren_cool') sirens.set(material, new THREE.Color('#7baaff'));
      }
    });
  });

  const caseItem = new THREE.Group();
  caseItem.position.copy(world(lostProperty));
  box(caseItem, .33, .27, .19, 0, .14, 0, '#ba8b56');
  box(caseItem, .15, .10, .05, 0, .305, 0, '#6f614b');
  parent.add(caseItem);

  const markers = new THREE.Group();
  markers.position.copy(world(drillPoint));
  for (const dx of [-.51, .51]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.16, .31, 7), color('#bd8153'));
    cone.position.set(dx, .20, .35);
    markers.add(cone);
  }
  box(markers, .56, .38, .26, 0, .22, -.05, '#b97f60');
  box(markers, .43, .061, .032, 0, .24, .095, '#ead198');
  parent.add(markers);

  const heading = new THREE.Vector3();
  return {
    ready,
    update(elapsed) {
      const fire = serviceState('fire', 0, elapsed);
      const police = serviceState('police', 0, elapsed);
      enginePosition(fire, elapsed, engine.position, heading);
      engine.rotation.y = Math.atan2(heading.x, heading.z);
      const active = fire.phase === 'outbound' || fire.phase === 'return' && elapsed < fire.startsAt + 19_000;
      const pulse = Math.floor(elapsed / 270) % 2;
      lampCover.visible = active && pulse === 0;
      for (const [material, light] of sirens) {
        material.emissive.copy(light);
        material.emissiveIntensity = active && pulse === Number(material.name.endsWith('cool')) ? 2.1 : .03;
      }
      markers.visible = fire.phase === 'drill';
      caseItem.visible = police.phase === 'patrol' || police.phase === 'respond' || police.phase === 'assist' && elapsed < police.endsAt - 3500;
    }
  };
}

export function createTransit(invalidate) {
  const group = new THREE.Group();
  const infrastructure = new THREE.Group();
  const railwayReady = track(infrastructure, invalidate);
  makeTunnel(infrastructure);
  const services = civicVehicles(group, infrastructure, invalidate);
  const trains = Array.from({ length: 3 }, (_, i) => trainCar(i));
  const plane = new THREE.Group(), planeFallback = planeModel(), ferry = makeInshoreBoat('ferry', box, beam);
  plane.name = 'cityjet-crj-900';
  plane.rotation.order = 'YXZ';
  plane.userData.transport = 'plane';
  plane.add(planeFallback);
  const planeReady = mountSceneModel('atlas-crj900', plane, planeFallback, invalidate, model => {
    model.position.y = -.13;
    model.traverse(part => { if (part.isMesh) part.castShadow = true; });
  });
  const sail = makeInshoreBoat('sail', box, beam), duck = new THREE.Group();
  duck.name = 'ideas-plaza-duck';
  duck.userData.transport = 'duck';
  duck.rotation.order = 'YXZ';
  const duckFallback = makeInshoreBoat('duck', box, beam);
  duck.add(duckFallback);
  const duckReady = mountSceneModel('atlas-yellow-rubber-duck', duck, duckFallback, invalidate, model => {
    model.position.y = -.12;
    model.traverse(part => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  });
  const wakes = [makeInshoreWake(), makeInshoreWake(), makeInshoreWake()];
  const shuttle = new THREE.Group(), shuttleFallback = roadVehicle('#8ba59a');
  const drift = makeDriftCar(invalidate);
  shuttle.name = 'naha-shuttle';
  shuttle.rotation.order = 'YXZ';
  shuttle.userData.transport = 'shuttle';
  shuttle.add(shuttleFallback);
  let shuttleMaterial, afterDark = false;
  const shuttleReady = mountSceneModel('atlas-nagoya-bus', shuttle, shuttleFallback, invalidate, model => {
    model.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = part.receiveShadow = true;
      shuttleMaterial = part.material;
      shuttleMaterial.emissiveIntensity = afterDark ? .85 : .12;
    });
  });
  const wheel = wheelModel(invalidate), wheelGroup = wheel.group;
  group.add(...trains, plane, ferry, sail, duck, ...wakes, shuttle, drift.group, drift.smoke, wheelGroup);
  const moving = new Map([['rail', trains[0]], ['plane', plane], ['ferry', ferry], ['sail', sail], ['wheel', wheelGroup], ['duck', duck], ['shuttle', shuttle]]);
  const flightDirection = new THREE.Vector3(), duckHeading = new THREE.Vector3(), roadAhead = new THREE.Vector3(), roadBehind = new THREE.Vector3();
  function drive(car, progress, turn) {
    shuttleRoadPoint(progress, car.position);
    shuttleRoadPoint(progress + .001, roadAhead);
    shuttleRoadPoint(progress - .001, roadBehind);
    const yaw = Math.atan2(roadAhead.x - roadBehind.x, roadAhead.z - roadBehind.z);
    const pitch = Math.atan2(roadAhead.y - roadBehind.y, Math.hypot(roadAhead.x - roadBehind.x, roadAhead.z - roadBehind.z));
    car.rotation.set(-pitch * Math.cos(turn), yaw + turn, 0, 'YXZ');
  }
  let airborne = false;
  const ferryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(22, -.11, -52), new THREE.Vector3(47, -.11, -37), new THREE.Vector3(49, -.11, -12),
    new THREE.Vector3(45, -.11, 18), new THREE.Vector3(42, -.11, 40), new THREE.Vector3(32, -.11, 54)
  ]);
  let seconds = 0;
  let current = trainState(0);
  function update(time, railSeconds = time, tripSeconds = null, reduced = false) {
    services.update(railSeconds * 1000);
    seconds = time;
    current = trainState(railSeconds);
    for (const [i, car] of trains.entries()) {
      const turn = current.turn - i * .0074;
      const { position, forward } = railFrame(turn);
      car.position.copy(position);
      car.rotation.set(-Math.asin(forward.y), Math.atan2(forward.x, forward.z), 0, 'YXZ');
    }
    const flyingOut = tripSeconds >= 60 && tripSeconds < 150;
    const flyingBack = tripSeconds >= 335 && tripSeconds < 425;
    if (flyingOut || flyingBack) {
      airborne = flightPosition((tripSeconds - (flyingBack ? 335 : 60)) / 90, flyingBack, plane.position, flightDirection);
      plane.rotation.y = Math.atan2(flightDirection.x, flightDirection.z);
      plane.rotation.x = -Math.asin(flightDirection.y);
    } else {
      airborne = false;
      plane.rotation.x = 0;
      const inNaha = tripSeconds >= 150 && tripSeconds < 335;
      plane.position.copy(inNaha ? nahaGate : airportGate);
      if (inNaha) plane.rotation.y = Math.PI / 2 + Math.PI * Math.min(1, (tripSeconds - 150) / 10);
      else plane.rotation.y = Math.PI / 2 + (tripSeconds >= 425 ? Math.PI * (1 - Math.min(1, (tripSeconds - 425) / 10)) : 0);
    }
    const { board, shop, leaveShop, airport } = shuttleTimes;
    const outbound = THREE.MathUtils.clamp((tripSeconds - board) / (shop - board), 0, 1);
    const inbound = THREE.MathUtils.clamp((tripSeconds - leaveShop) / (airport - leaveShop), 0, 1);
    const busTurn = THREE.MathUtils.smoothstep(tripSeconds, 242, 246) * (1 - THREE.MathUtils.smoothstep(tripSeconds, 328, 332));
    drive(shuttle, shopStop * (outbound - inbound), Math.PI * busTurn);
    drift.update(reduced ? 0 : time, shuttle.position, reduced);
    const docked = duckPosition(railSeconds, duck.position, duckHeading);
    duck.rotation.y = Math.atan2(duckHeading.x, duckHeading.z);
    const boat = time % 170;
    const returning = boat >= 85;
    const localTime = boat % 85;
    const p = Math.max(0, Math.min(1, (localTime - 5) / 75));
    const ease = t => t * t * (3 - 2 * t);
    const distance = p < .12 ? p * ease(p / .12) :
      p > .88 ? 1 - (1 - p) * ease((1 - p) / .12) : p;
    const parameter = returning ? 1 - distance : distance;
    ferry.position.copy(ferryCurve.getPoint(parameter));
    const tangent = ferryCurve.getTangent(parameter);
    const rotate = Math.max(0, Math.min(1, (localTime + 5) % 85 / 10));
    const turn = returning ? 1 : 0;
    const heading = (localTime >= 80 ? turn : turn - 1) + ease(rotate);
    ferry.rotation.y = Math.atan2(tangent.x, tangent.z) + heading * Math.PI;
    const a = time / 27;
    sail.position.set(-37 + 9 * Math.sin(a), -.14, 22 + 12 * Math.cos(a));
    sail.rotation.y = Math.atan2(9 * Math.cos(a), -12 * Math.sin(a));
    poseInshoreBoat(duck, wakes[0], time, !docked, reduced);
    poseInshoreBoat(ferry, wakes[1], time, p > .025 && p < .975, reduced);
    poseInshoreBoat(sail, wakes[2], time, true, reduced);
    wheel.turn(time);
  }
  update(0);
  return {
    group, infrastructure, update, moving,
    ready: Promise.all([railwayReady, planeReady, duckReady, shuttleReady, drift.ready, wheel.ready, services.ready]),
    light(on) {
      afterDark = on;
      if (shuttleMaterial) shuttleMaterial.emissiveIntensity = on ? .85 : .12;
      drift.light(on);
      wheel.light(on);
    },
    get rail() { return current; },
    get seconds() { return seconds; },
    get airborne() { return airborne; },
    tunnel: railPoint(.953).setY(2),
    followPoint(id) { return moving.get(id)?.position; },
    rider(id, seat, point) {
      const vehicle = moving.get(id);
      if (!vehicle) return point;
      const [x, , z] = id === 'duck' ? duckSeats[seat % duckSeats.length] : id === 'plane' ? [0, 0, .40] : [.12, 0, -.12];
      const level = id === 'duck' ? .50 : id === 'plane' ? .31 : .41;
      return point.set(x, level, z).applyQuaternion(vehicle.quaternion).add(vehicle.position);
    },
    wheelDoor(time) { return wheel.door(time); },
    wheelCar(index) { return wheel.cabin(index); },
    lap
  };
}

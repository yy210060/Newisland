import {recordRail} from './rail-footprints.js';
import {ferryCurve, sailLoop} from './inshore-lanes.js';
import { westBayCenter } from './west-bay-center.js';
import * as THREE from 'three';
import { makeInshoreBoat, makeInshoreWake, poseInshoreBoat } from './boat-art.js';
import { civicIslandId, groundById } from './islands.js';
import { stations } from './rail-data.js';
import { stationWalkways } from './station-walkways.js';
import { placesById } from './places.js';
import { airportGate, flightPosition, nahaGate } from './flight.js';
import { shopStop, shuttleRoadPoint } from './okinawa.js';
import { makeDriftCar } from './drift-car.js';
import { mountSceneModel } from './close-models.js';
import { coastalAlignment, coastalRailArt, loadModularTrack } from './rail-art.js';
import { createPlatformDisplays, addBusStops } from './transit-stops.js';
import { transitPace } from './transit-pace.js';
import { duckPosition, duckSeats } from './plaza-ferry.js';
import { nightBatch, setNightLights } from './night-lighting.js';
import { serviceState } from './service-clock.js';
import { drillPoint, enginePosition, engineMoving, fireCourse, fireDoor } from './service-routes.js';
import { shuttleTimes } from './travel-schedule.js';
import { shuttleDoors } from './shuttle-doors.js';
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

function track(parent, invalidate, displays) {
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
    const { platform, forward, shore, position } = stationAccess(station);
    const inland = shore.clone().sub(platform).setY(0).normalize();
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const angle = Math.atan2(forward.x, forward.z) + (right.dot(inland) < 0 ? Math.PI : 0);
    const stop = new THREE.Group();
    stop.name = 'station-' + station.island;
    stop.userData.transport = 'rail';
    stop.userData.railFacility = stop.name;
    stop.position.copy(platform);
    stop.rotation.y = angle;
    group.add(stop);
    // Four posts measured at torso height in atlas-coastal-platform.glb.
    // Keep the same openings while the platform model is loading.
    for (const x of [-.154,.454]) for (const z of [-1.672,1.672]) {
      const post=[x,.6,z];
      recordRail(stop,post,post,.085);
    }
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
    // Align with the actual bridge sightline on each bend. Mount directly
    // below the canopy lip, with space above a head and a clear left edge
    // for the corner map when arriving in third person.
    const sightline=-.76*forward.dot(inland)/right.dot(inland);
    sign.name='platform-clock';
    sign.position.set(-.76,1.76,sightline+.21);
    sign.scale.set(.65,.82,1);
    sign.rotation.y = -Math.PI / 2;
    box(sign, 1.63, .34, .038, 0, 0, 0, '#24444a');
    displays.attach(station, stop, sign, position);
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
      recordRail(stop,[.59,.35,1.46],[.59,.35,1.46],.69);
      box(showcase, .69, .14, .69, 0, .07, 0, '#46666b');
      ready.push(mountSceneModel('atlas-childhood-station-display', showcase, null, invalidate, model => {
        model.position.y = .14;
      }));
    }
  }
  group.add(stationWalkways());
  return Promise.allSettled(ready);
}

function makeTunnel(parent) {
  const group = new THREE.Group();
  group.name = 'coastal-rail-tunnel';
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

const trainAlignment = coastalAlignment();
const trainArc = trainAlignment.getLengths();
const trainCarSpacing = 2.64;

export function coastalCarTurn(turn, index) {
  if (index === 0) return turn;
  const indexOnArc = THREE.MathUtils.euclideanModulo(turn, 1) * (trainArc.length - 1);
  const i = Math.min(Math.floor(indexOnArc), trainArc.length - 2);
  const distance = THREE.MathUtils.lerp(trainArc[i], trainArc[i + 1], indexOnArc - i);
  const following = THREE.MathUtils.euclideanModulo(distance - index * trainCarSpacing, trainArc.at(-1));
  return trainAlignment.getUtoTmapping(0, following);
}

export function poseCoastalCar(car, turn, index) {
  const {position,forward}=railFrame(coastalCarTurn(turn,index));
  car.position.copy(position);
  car.rotation.set(-Math.asin(forward.y),Math.atan2(forward.x,forward.z),0,'YXZ');
}

function trainCar(index, invalidate) {
  const car = new THREE.Group();
  car.name = 'coastal-rail-car-' + index;
  car.userData.transport = 'rail';
  const exterior = new THREE.Group();
  box(exterior, .79, .79, 2.39, 0, .566, 0, '#d4dcdb');
  box(exterior, .80, .13, 2.40, 0, .285, 0, '#007991');
  box(exterior, .63, .24, 2.42, 0, .70, 0, '#334b54');
  for (const side of [-1, 1]) {
    for (const z of [-.68, 0, .68]) box(exterior, .02, .24, .43, side * .397, .71, z, '#334b54');
  }
  car.add(exterior);

  const end = index === 0 ? 1 : index === 2 ? -1 : 0;
  if (end) {
    const paint = end > 0 ? '#ffeabe' : '#e24a48';
    car.add(nightBatch([-.245, .245].map(x => ({
      x, y: .476, z: end * 1.198, w: .085, h: .05, d: .027, paint
    }))));
  }

  const ready = mountSceneModel('atlas-matra-val-256', car, exterior, invalidate, model => {
    model.traverse(part => {
      if (part.isMesh) part.castShadow = part.receiveShadow = true;
    });
  });
  return { car, ready };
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

const roadAhead = new THREE.Vector3(), roadBehind = new THREE.Vector3();

// Derive suspension from the trip clock so that seeking or resuming a journey
// yields the same wheel contact points and body pose at every frame rate.
function poseShuttle(bus, seconds, reduced) {
  const { board, shop, leaveShop, airport } = shuttleTimes;
  const returning = seconds >= leaveShop;
  const duration = returning ? airport - leaveShop : shop - board;
  const t = THREE.MathUtils.clamp((seconds - (returning ? leaveShop : board)) / duration, 0, 1);
  const pace = transitPace(t);
  const progress = shopStop * (returning ? 1 - pace : pace);
  const turn = Math.PI * THREE.MathUtils.smoothstep(seconds, 242, 246) *
    (1 - THREE.MathUtils.smoothstep(seconds, 328, 332));
  const point = shuttleRoadPoint(progress, bus.position);

  let span = .001, speed = 0, pitchLoad = 0;
  if (t > 0 && t < 1) {
    // The Nagoya bus axles sit about 0.5 units either side of its centre.
    // Blend back to the exact boarding tangent while the doors are at the kerb.
    const dt = 1 / duration;
    const moving = THREE.MathUtils.smoothstep(Math.min(t, 1 - t), 0, dt);
    span = THREE.MathUtils.lerp(span, .0052, moving);
    if (!reduced) {
      const next = transitPace(t + dt), previous = transitPace(t - dt);
      // Express speed relative to the outbound cruise speed.
      speed = (next - previous) * .5 * (shop - board) * moving;
      // One second on either side smooths the transfer of weight at stops.
      pitchLoad = .017 * moving * Math.tanh((next + previous - 2 * pace) * 90);
    }
  }
  const front = shuttleRoadPoint(progress + span, roadAhead).sub(point);
  const rear = shuttleRoadPoint(progress - span, roadBehind).sub(point).negate();
  const dx = front.x + rear.x, dz = front.z + rear.z;
  const yaw = Math.atan2(dx, dz);
  const grade = Math.atan2(front.y + rear.y, Math.hypot(dx, dz));
  // Signed bend around the vertical axis. Lateral load grows with speed squared.
  let roll = 0;
  if (speed) {
    const bend = Math.atan2(front.x * rear.z - front.z * rear.x, front.x * rear.x + front.z * rear.z);
    roll = .048 * Math.tanh(7 * bend * speed * speed) * (returning ? -1 : 1);
  }
  bus.rotation.set(-grade * Math.cos(turn) - pitchLoad, yaw + turn, roll, 'YXZ');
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
  const door = new THREE.Group();
  door.name='appliance-cab-door';
  const cabin=new THREE.Group();
  cabin.visible=typeof document==='undefined';
  cabin.add(door);
  engine.add(cabin);
  const jamb=box(cabin,.02,.43,.35,.515,.713,.64,'#333939');
  door.position.set(.532,.72,.82);
  // Hinged outward from the front jamb, with a lowered folding step.
  box(door,.027,.30,.36,0,-.093,-.18,'#b5463a');
  box(door,.025,.17,.34,0,.119,-.18,'#5e787e');
  box(door,.035,.035,.118,.012,-.035,-.282,'#e5dcb8');
  const footboard=box(cabin,.198,.038,.39,.589,.175,.465,'#505856');
  const sirens = new Map();
  let markersClear,markersAmber;
  const ready = mountSceneModel('atlas-fire-truck', engine, fallback, invalidate, model => {
    model.position.y = .055;
    door.position.set(.35,.461,.742);
    jamb.position.set(.33,.45,.576);
    jamb.scale.set(.029,.323,.327);
    door.scale.set(1,.74,.92);
    footboard.position.x=.387;
    model.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = true;
      for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
        if (material.name === 'clear_markers') {
          markersClear=material;
          material.emissive.set('#ffe8ac');
        }
        if (material.name === 'road_amber') {
          markersAmber=material;
          material.emissive.set('#ff8c29');
        }
        if (material.name === 'truck_siren_warm') sirens.set(material, new THREE.Color('#ff7b4d'));
        if (material.name === 'truck_siren_cool') sirens.set(material, new THREE.Color('#7baaff'));
      }
    });
  }).then(model=>{ cabin.visible=true; return model; });

  const markers = new THREE.Group();
  markers.position.copy(world(drillPoint));
  for (const dx of [-.51, .51]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.16, .31, 7), color('#bd8153'));
    cone.position.set(dx, .211, -.17);
    markers.add(cone);
  }
  box(markers, .56, .38, .26, 0, .22, -.05, '#b97f60');
  box(markers, .43, .061, .032, 0, .24, .095, '#ead198');
  parent.add(markers);

  const heading = new THREE.Vector3();
  return {
    ready,
    update(elapsed,reduced,night) {
      const fire = serviceState('fire', 0, elapsed);
      enginePosition(fire, elapsed, engine.position, heading);
      engine.rotation.y = Math.atan2(heading.x, heading.z);
      const opening=fireDoor(fire, elapsed);
      door.rotation.y=-opening*1.28;
      footboard.scale.x=.19*opening+.006;
      footboard.visible=opening>0;
      const active=engineMoving(fire,elapsed);
      const pulse = Math.floor(elapsed / 270) % 2;
      lampCover.visible = active && (reduced || pulse === 0);
      for (const [material, light] of sirens) {
        material.emissive.copy(light);
        material.emissiveIntensity = active && reduced ? .72 : active && pulse === Number(material.name.endsWith('cool')) ? 2.1 : .03;
      }
      if(markersClear)markersClear.emissiveIntensity=night && active?1.4:.05;
      if(markersAmber)markersAmber.emissiveIntensity=active && (reduced || !pulse)?1.1:.05;
      markers.visible = fire.phase === 'drill';
    }
  };
}

export function createTransit(invalidate) {
  const group = new THREE.Group();
  const infrastructure = new THREE.Group();
  const bay = westBayCenter();
  infrastructure.add(bay.group);
  const displays = createPlatformDisplays(infrastructure);
  const railwayReady = track(infrastructure, invalidate, displays);
  const busBoards=addBusStops(infrastructure, box);
  makeTunnel(infrastructure);
  const services = civicVehicles(group, infrastructure, invalidate);
  const trainCars = Array.from({ length: 3 }, (_, i) => trainCar(i, invalidate));
  const trains = trainCars.map(({ car }) => car);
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
  let entrance;
  const shuttleReady = mountSceneModel('atlas-nagoya-bus', shuttle, shuttleFallback, invalidate, model => {
    entrance=shuttleDoors(shuttle);
    model.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = part.receiveShadow = true;
      shuttleMaterial = part.material;
      shuttleMaterial.emissiveIntensity = afterDark ? .85 : .12;
    });
  });
  const wheel = wheelModel(invalidate), wheelGroup = wheel.group;
  group.add(...trains, plane, ferry, sail, duck, ...wakes, shuttle, drift.group, drift.smoke, wheelGroup);
  const moving = new Map([['west-bus',bay.vehicle],['rail', trains[0]], ['plane', plane], ['ferry', ferry], ['sail', sail], ['wheel', wheelGroup], ['duck', duck], ['shuttle', shuttle]]);
  const flightDirection = new THREE.Vector3(), duckHeading = new THREE.Vector3();
  let airborne = false;
  let seconds = 0;
  let current = trainState(0);
  function update(time, railSeconds = time, tripSeconds = null, reduced = false) {
    services.update(railSeconds * 1000,reduced,afterDark);
    seconds = time;
    current = trainState(railSeconds);
    bay.update(railSeconds,reduced,afterDark);
    displays.update(railSeconds, reduced);
    busBoards(tripSeconds);
    for (const [i, car] of trains.entries()) poseCoastalCar(car,current.turn,i);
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
    poseShuttle(shuttle, tripSeconds, reduced);
    entrance?.(tripSeconds,reduced,afterDark);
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
    ferryCurve.getPointAt(parameter, ferry.position);
    const tangent = ferryCurve.getTangentAt(parameter);
    const rotate = Math.max(0, Math.min(1, (localTime + 5) % 85 / 10));
    const turn = returning ? 1 : 0;
    const heading = (localTime >= 80 ? turn : turn - 1) + ease(rotate);
    ferry.rotation.y = Math.atan2(tangent.x, tangent.z) + heading * Math.PI;
    const a = time / 27;
    sail.rotation.y = sailLoop(a,sail.position);
    poseInshoreBoat(duck, wakes[0], time, !docked, reduced);
    poseInshoreBoat(ferry, wakes[1], time, p > .025 && p < .975, reduced);
    poseInshoreBoat(sail, wakes[2], time, true, reduced);
    wheel.turn(time);
  }
  update(0);
  return {
    group, infrastructure, update, moving, bay, paintPlatformAt:displays.paintAt,
    ready: Promise.all([...trainCars.map(({ ready }) => ready), railwayReady, planeReady, duckReady, shuttleReady, drift.ready, wheel.ready, services.ready]),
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

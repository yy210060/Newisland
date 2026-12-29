import {recordRail} from './rail-footprints.js';
import { summitRoad } from './wuling-road.js';
import { forestLookout, ridgeDeck } from './alishan-lookout.js';
import { jiufenLookout } from './jiufen-lookout.js';
import { wulaiLookout } from './wulai-lookout.js';
import { wulingLookout } from './wuling-lookout.js';
import { ridgeMist } from './alpine-landscape.js';
import { mountainWater } from './mountain-water.js';
import * as THREE from 'three';
import { elevation, terrainSampler } from './terrain.js';
import { materialFor } from './materials.js';
import { markNightLight, nightBatch } from './night-lighting.js';
import { addDistrictSigns } from './district-features.js';
import { alishanStation } from './mountains.js';
import { forestRailCurve, forestRailPose } from './forest-rail.js';
import { forestRailArt, loadModularTrack } from './rail-art.js';
import { mountSceneModel } from './close-models.js';

const stone = '#8f8d82';
const wood = '#80634c';

export function samplePath(points, step) {
  const samples = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [endX, endZ] = points[i];
    const dx = endX - x, dz = endZ - z;
    const count = Math.ceil(Math.hypot(dx, dz) / step);
    for (let s = 1; s <= count; s++) samples.push([x + dx * s / count, z + dz * s / count]);
  }
  return samples;
}

function ribbon(points, width, height, material) {
  const vertices = [], uv = [], triangles = [];
  let distance = 0;
  for (const [i, [x, z]] of points.entries()) {
    const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
    const dx = after[0] - before[0], dz = after[1] - before[1];
    distance += Math.hypot(x - before[0], z - before[1]);
    const lateral = width / (2 * Math.hypot(dx, dz));
    for (const side of [-1, 1]) {
      const px = x + side * dz * lateral, pz = z - side * dx * lateral;
      vertices.push(px, height(px, pz, i), pz);
      // Maintain stone course and plank spacing around bends. Water uses normalized UVs.
      if (material.map) uv.push(side * width / 4, distance / 2);
      else uv.push((side + 1) / 2, i / (points.length - 1));
    }
    const a = i * 2;
    if (i) triangles.push(a - 2, a, a - 1, a - 1, a, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function surface(color, roughness = .92) {
  return new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
}

function trailSurface(color, finish = 'timber') {
  const material = surface(color, .83);
  const tile = materialFor(finish);
  material.map = tile.map;
  material.normalMap = tile.normalMap;
  return material;
}

function plot(k, height, x, z, w, d, paint = stone) {
  const samples = [height(x, z)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) samples.push(height(x + sx * w / 2, z + sz * d / 2));
  const top = Math.max(...samples) + .12, bottom = Math.min(...samples) - .16;
  k.part('box', x, (top + bottom) / 2, z, w, top - bottom, d, paint, 0, 0, 'stone');
  return top;
}

function stairs(k, path, width, height) {
  const points = samplePath(path, .55);
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [nx, nz] = points[i];
    const dx = nx - x, dz = nz - z;
    const cx = (x + nx) / 2, cz = (z + nz) / 2;
    const floor = height(cx, cz) - .28;
    const rise = Math.abs(height(nx, nz) - height(x, z)) + .4;
    k.part('box', cx, floor + rise / 2, cz, width, rise, Math.hypot(dx, dz) + .09,
      i % 3 === 0 ? '#c8bdae' : '#ada59a', Math.atan2(dx, dz), 0, 'stone');
  }
}

function letterShape(path) {
  const shape = new THREE.Shape();
  shape.moveTo(...path[0]);
  for (const point of path.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return shape;
}

function loveSign(k, group, x, y, z) {
  const l = letterShape([[0,0],[1,0],[1,.24],[.27,.24],[.27,1.35],[0,1.35]]);
  const o = new THREE.Shape();
  o.absellipse(.58,.675,.58,.675,0,Math.PI * 2,false,0);
  const hole = new THREE.Path();
  hole.absellipse(.58,.675,.325,.415,0,Math.PI * 2,true,0);
  o.holes.push(hole);
  const v = letterShape([[0,1.35],[.28,1.35],[.58,.38],[.87,1.35],[1.16,1.35],[.72,0],[.44,0]]);
  const e = letterShape([[0,0],[1,0],[1,.24],[.26,.24],[.26,.59],[.82,.59],[.82,.81],[.26,.81],[.26,1.11],[1,1.11],[1,1.35],[0,1.35]]);
  const letters = new THREE.Group();
  letters.name = 'wuling-love';
  letters.rotation.y = 1.17;
  letters.position.set(x, y, z);
  const material = new THREE.MeshStandardMaterial({ color: '#f2f0e3', metalness: .22, roughness: .39, emissive: '#8a6541', emissiveIntensity: 0 });
  for (const [i, shape] of [l, o, v, e].entries()) {
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .26, bevelSize: .027, bevelThickness: .027, bevelSegments: 2, curveSegments: 16 }), material);
    body.position.x = [-3.07, -1.68, -.08, 1.49][i];
    body.scale.setScalar(1.35);
    body.castShadow = true;
    letters.add(body);
  }
  const lamp = markNightLight(new THREE.PointLight('#ffd9a2', 16, 9, 2));
  lamp.position.set(0, .32, 1.07);
  letters.add(lamp);
  group.userData.loveMaterial = material;
  group.add(letters);
  k.part('box', x, y - .34, z, 6.56, .64, 1.10, '#555e56', 1.17, 0, 'stone');
}

function wulingRoad(island) {
  const at = terrainSampler(island);
  const curve = summitRoad();
  const rows = Math.ceil(curve.getLength() / .145);
  const offsets = [-1.08,-.92,-.74,-.55,-.36,-.18,0,.18,.36,.55,.74,.92,1.08];
  const positions = [], colors = [], indices = [], uv = [];
  const asphalt = new THREE.Color('#525b58'), shoulder = new THREE.Color('#b8aea0');
  const line = new THREE.Color('#e4c885'), center = [], direction = new THREE.Vector3();
  const run = curve.getLength();
  for (let row = 0; row <= rows; row++) {
    const point = curve.getPointAt(row / rows);
    curve.getTangentAt(row / rows, direction);
    center.push([point.x, point.z]);
    for (const [col, offset] of offsets.entries()) {
      const x = point.x + direction.z * offset, z = point.z - direction.x * offset;
      const color = col === 6 && row % 10 < 4 ? line : col === 0 || col === offsets.length - 1 ? shoulder : asphalt;
      positions.push(x, at(x, z) + .145, z);
      const wear = Math.abs(Math.abs(offset) - .55) < .10 ? .79 : 1;
      uv.push(offset / 2, run * row / (2 * rows));
      colors.push(color.r * wear, color.g * wear, color.b * wear);
      const i = positions.length / 3 - 1, n = offsets.length;
      if (row && col) indices.push(i - n - 1, i - 1, i - n, i - n, i - 1, i);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const paint = trailSurface('#ffffff', 'concrete');
  paint.vertexColors = true;
  paint.roughness = .96;
  const road = new THREE.Mesh(geometry, paint);
  road.name = 'wuling-road';
  road.receiveShadow = true;
  return { road, center, height: at };
}

const trailKit = { plot, samplePath, ribbon, trailSurface, surface };

const forestCarBox = new THREE.BoxGeometry(1, 1, 1);
const forestCarWheel = new THREE.CylinderGeometry(.14, .14, .09, 10);

function forestCar(first) {
  const car = new THREE.Group(), parts=[], lamps=[];
  const chimney='#333c42', red=first?'#c2422c':'#b13b2d', trim='#f6dca8';
  const box=(x,y,z,w,h,d,paint)=>parts.push({x,y,z,w,h,d,paint});
  const lit=(x,y,z,w,h,d,paint='#ffdf9b')=>lamps.push({x,y,z,w,h,d,paint});
  box(0,.288,0,.91,.181,2.54,'#363332');
  box(0,.545,0,.932,.39,2.46,red);
  box(0,.767,0,.909,.49,2.43,trim);
  box(0,1.018,0,.92,.095,2.48,red);
  for(let i=-2;i<=2;i++)box(i*.195,1.111-.017*i*i,0,.199,.109,2.56,chimney);
  box(0,1.175,-.11,.572,.107,.65,'#455057');
  for(const side of [-1,1]){
    box(side*.47,.444,0,.018,.047,2.41,trim);
    for(let i=-2;i<=2;i++){
      const z=i*.439;
      box(side*.459,.842,z,.031,.327,.383,'#5a3c2c');
      box(side*.477,.842,z,.017,.269,.321,'#618285');
      lit(side*.49,.842,z,.009,.256,.308);
      box(side*.499,.94,z,.013,.022,.34,chimney);
    }
    box(0,.43,side*1.27,.837,.102,.098,chimney);
    box(0,.815,side*1.222,.863,.379,.067,red);
    for(const dx of [-.2,.2]){
      box(dx,.84,side*1.264,.338,.259,.035,'#2e4442');
      lit(dx,.84,side*1.285,.299,.214,.011);
      box(dx,.57,side*1.247,.117,.099,.039,trim);
      lit(dx,.57,side*1.272,.085,.067,.016,first&&side===1?'#ffe98c':'#ff6047');
    }
    for(const axle of [-.82,.82])parts.push({x:side*.417,y:.144,z:axle,w:1,h:1,d:1,paint:chimney,wheel:true});
  }
  // All windows and fittings travel in the same reference frame as the car.
  const transform=new THREE.Object3D(),color=new THREE.Color();
  for(const wheels of [false,true]){
    const pieces=parts.filter(p=>Boolean(p.wheel)===wheels);
    const batch=new THREE.InstancedMesh(wheels?forestCarWheel:forestCarBox,surface('#ffffff',.71),pieces.length);
    for(const [i,p] of pieces.entries()){
      transform.position.set(p.x,p.y,p.z);
      transform.scale.set(p.w,p.h,p.d);
      transform.rotation.z=wheels?Math.PI/2:0;
      transform.updateMatrix();
      batch.setMatrixAt(i,transform.matrix);
      batch.setColorAt(i,color.set(p.paint));
    }
    batch.castShadow=batch.receiveShadow=true;
    car.add(batch);
  }
  car.name=first?'alishan-engine':'alishan-coach';
  car.add(nightBatch(lamps));
  return car;
}

function forestPlatform(k, group, curve, at, clear, pad, invalidate) {
  const houseCenter = new THREE.Vector3(alishanStation.x, 0, alishanStation.z);
  const samples = curve.getSpacedPoints(500);
  const reference = new THREE.Vector3(-.17, 0, 14.14);
  const distance = point => Math.hypot(point.x - reference.x, point.z - reference.z);
  const nearest = samples.reduce((best, point, i) => distance(point) < distance(samples[best]) ? i : best, 0);
  const rail = samples[nearest];
  const forward = curve.getTangentAt(nearest / (samples.length - 1)).setY(0).normalize();
  const inland = new THREE.Vector3(forward.z, 0, -forward.x);
  if (inland.dot(houseCenter.sub(rail)) < 0) { inland.negate(); forward.negate(); }

  const platform = new THREE.Group();
  platform.name = 'alishan-station-platform';
  platform.position.copy(rail).addScaledVector(inland, 1.34);
  platform.position.y += .31;
  platform.rotation.y = Math.atan2(forward.x, forward.z);
  group.add(platform);
  const fallback = new THREE.Group();
  const addBox = (parent, w, h, d, x, y, z, color) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), surface(color));
    box.position.set(x, y, z);
    parent.add(box);
  };
  platform.add(fallback);
  addBox(fallback, 1.05, .14, 3.84, 0, -.07, 0, '#ad8c68');
  addBox(fallback, 1.20, .16, 3.74, 0, 1.46, 0, '#696859');
  for (const z of [-1.54, 1.54]) addBox(fallback, .09, 1.42, .10, .30, .71, z, wood);

  const along = (x, z) => platform.position.clone().addScaledVector(inland, x).addScaledVector(forward, z);
  for (const z of [-1.51, 0, 1.51]) {
    for (const x of [-.38, .38]) {
      const point = along(x, z);
      const ground = at(point.x, point.z) - .08;
      k.part('box', point.x, (platform.position.y + ground) / 2, point.z, .19,
        platform.position.y - ground, .22, wood, platform.rotation.y, 0, 'timber');
      clear(point.x, point.z, .67, .72);
    }
  }

  const sign = new THREE.Group();
  sign.position.set(-.51, 1.27, .36);
  sign.rotation.y = -Math.PI / 2;
  addBox(sign, .95, .29, .052, 0, 0, 0, '#684535');
  addDistrictSigns(sign, [{ x: 0, y: 0, z: .028, width: .94, height: .28, text: ['阿里山站'], color: '#684535' }]);
  platform.add(sign, nightBatch([-1.40, 1.40].map(z => ({ x: -.15, y: 1.16, z, w: .12, h: .09, d: .13 }))));

  const end = along(.02, -Math.sign(forward.x) * 1.91);
  const foot = new THREE.Vector3(-6.24, 0, 12.87);
  foot.y = at(foot.x, foot.z) + .12;
  const run = end.clone().sub(foot).setY(0);
  const length = run.length();
  const yaw = Math.atan2(run.x, run.z);
  const across = new THREE.Vector3(run.z, 0, -run.x).normalize();
  const steps = Math.ceil((end.y - foot.y) / .17);
  const rise = (end.y - foot.y) / steps;
  const stepDepth = length / steps;
  for (let i = 0; i < steps; i++) {
    const center = foot.clone().lerp(end, (i + .5) / steps);
    const top = foot.y + (i + 1) * rise;
    k.part('box', center.x, top - .12, center.z, .96, .24, stepDepth + .035, '#ac8b66', yaw, 0, 'timber');
    if (i % 3 === 0) k.lamp(center.x, top+.008, center.z, .72, .016, .032, '#ffc882', yaw);
    if (i % 4 === 0) {
      const bottom = at(center.x, center.z) - .15;
      if (top - bottom > .31)
        k.part('box', center.x, (top+bottom-.21)/2, center.z, .78, top-bottom-.21, .16, wood, yaw, 0, 'timber');
    }
    clear(center.x, center.z, 1.34, 1.34);
  }
  const railing = new THREE.Group();
  railing.name = 'alishan-stair-railing';
  group.add(railing);
  const slope = Math.atan2(end.y - foot.y, length);
  for (const side of [-.44, .44]) {
    recordRail(railing,foot.clone().addScaledVector(across,side),end.clone().addScaledVector(across,side),.065,.61);
    const middle = foot.clone().lerp(end, .5).addScaledVector(across, side);
    const rail = new THREE.Group();
    rail.position.copy(middle);
    rail.rotation.y = yaw;
    railing.add(rail);
    for (const height of [.31, .61]) {
      const bar = new THREE.Group();
      bar.rotation.x = -slope;
      bar.position.y = height;
      rail.add(bar);
      addBox(bar, .065, .065, foot.distanceTo(end), 0, 0, 0, '#71503a');
    }
    for (const progress of [0, .25, .50, .75, 1]) {
      const point = foot.clone().lerp(end, progress).addScaledVector(across, side);
      k.part('box', point.x, point.y + .30, point.z, .075, .65, .075, wood, yaw, 0, 'timber');
    }
  }
  const approach = samplePath([[-2.48, 13.26], [-3.46, 12.64], [-4.62, 12.47], [foot.x, foot.z]], .20);
  group.add(ribbon(approach, .91, (x, z, i) => Math.max(at(x, z) + .10,
    THREE.MathUtils.lerp(pad + .012, foot.y, i / (approach.length - 1))), trailSurface('#a48465')));
  for (const [i, [x, z]] of approach.entries()) if (i % 3 === 0) clear(x, z, 1.18, 1.18);
  return mountSceneModel('atlas-alishan-platform', platform, fallback, invalidate);
}

function alishan(k, group, at, clear, ground, island, invalidate) {
  const curve = forestRailCurve(island);
  const count = Math.ceil(curve.getLength() / .44);
  const points = Array.from({ length: count }, (_, i) => curve.getPointAt(i / count));
  const tangents = points.map((_, i) => curve.getTangentAt(i / count).setY(0).normalize());
  const ballast = new THREE.Mesh(new THREE.TubeGeometry(curve, count, .74, 6, true), surface('#897f6e'));
  // The base is a flattened tube; each station keeps the same height as its rails.
  const geometry = ballast.geometry, position = geometry.getAttribute('position');
  for (let i = 0; i <= count; i++) {
    const y = points[i % count].y;
    for (let j = 0; j <= 6; j++) {
      const index = i * 7 + j;
      position.setY(index, y - .19 + (position.getY(index) - y) * .224);
    }
  }
  geometry.computeVertexNormals();
  ballast.receiveShadow = true;
  group.add(ballast);
  const fallback = new THREE.Group();
  group.add(fallback);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.31, .10, .15), surface(wood), count);
  const transform = new THREE.Object3D();
  fallback.add(sleepers);
  for (const [i, { x, y, z }] of points.entries()) {
    const tangent = tangents[i], yaw = Math.atan2(tangent.x, tangent.z);
    if (i % 3 === 0) {
      const ground = at(x, z);
      const span = y - ground;
      if (span > 1.16) {
        k.part('box',x,y-.29,z,1.51,.21,1.41,wood,yaw,0,'timber');
        for (const s of [-1,1]) {
          const a=x+s*tangent.z*.51,b=z-s*tangent.x*.51,foot=at(a,b)-.22;
          k.part('box',a,(y-.35+foot)/2,b,.193,y-.35-foot,.228,'#654232',yaw,0,'timber');
          k.part('box',a,foot+.23,b,.338,.46,.39,'#85786a',yaw,0,'stone');
          k.part('box',a,y-.42,b,.223,.092,1.38,'#4f4338',yaw,0,'timber');
        }
      } else k.part('box', x, (y + ground) / 2 - .075, z, 1.46, Math.max(.12, span) + .08, 1.21, '#827969', yaw, 0, 'stone');
      clear(x, z, 2.48, 2.48);
    }
    transform.position.set(x, y + .088, z);
    transform.rotation.y = yaw;
    transform.updateMatrix();
    sleepers.setMatrixAt(i, transform.matrix);
  }
  const rail = surface('#aeb1a5', .48);
  for (const side of [-1, 1]) {
    const line = points.map((point, i) => {
      const tangent = tangents[i];
      return new THREE.Vector3(point.x + tangent.z * side * .43, point.y + .166, point.z - tangent.x * side * .43);
    });
    const railCurve = new THREE.CatmullRomCurve3(line, true);
    fallback.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, count, .043, 4, true), rail));
  }

  const pad = plot(k, at, alishanStation.x, alishanStation.z, 4.68, 2.91, '#754f3c');
  clear(-.2, 12.3, 5.65, 5.15);
  group.userData.railReady = Promise.allSettled([
    loadModularTrack(group, fallback, curve, forestRailArt, invalidate),
    forestPlatform(k, group, curve, at, clear, pad, invalidate)
  ]);
  const updateSignal=forestLookout(k,group,ground,clear,group.getObjectByName('alishan-station-platform'),trailKit,curve);
  for (const z of [-7.2, -6.1, -5.0]) for (let i = 0; i < 5; i++) {
    const x = -7.1 + .68 * i + Math.sin(z * 2 + i) * .24;
    const y = at(x, z);
    k.part('canopy', x, y + .23, z, 1.25, .51 + i * .038, .92,
      i % 2 ? '#797a70' : '#979081', .29, -.11, 'stone');
    if (i % 2 === 0) clear(x, z, 1.12, .92);
  }
  ridgeDeck(k,at,clear,ground,stairs);

  const cars = [forestCar(true), forestCar(false)];
  const tangent = new THREE.Vector3(), point = new THREE.Vector3();
  for (const car of cars) group.add(car);
  group.userData.forestTrain = seconds => {
    updateSignal?.(seconds);
    for (const [i, car] of cars.entries()) {
      forestRailPose(curve, seconds + 55.55, i * 2.69, point, tangent);
      car.position.copy(point);
      car.position.y += .184;
      car.rotation.order = 'YXZ';
      car.rotation.y = Math.atan2(tangent.x, tangent.z);
      car.rotation.x = -Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z));
    }
  };
  group.userData.forestTrain(0);
}

export function buildMountainScenery(kit, island, house, invalidate) {
  const group = new THREE.Group();
  const clearings = [];
  const height = (x, z) => elevation(x, z, island);
  const clear = (x, z, w, d) => clearings.push({ local: [x, z], size: [w, d] });
  const ground = terrainSampler(island);
  switch (island.profile) {
    case 'qixing': jiufenLookout(kit, group, ground, clear, house, trailKit); break;
    case 'shamao':
      mountainWater(kit, group, ground, clear);
      wulaiLookout(kit, group, ground, clear, trailKit);
      break;
    case 'hehuan': wulingLookout(kit, group, height, clear, island, { ...trailKit, wulingRoad, loveSign }); break;
    case 'tashan': alishan(kit, group, height, clear, ground, island, invalidate); break;
  }
  group.add(ridgeMist(island));
  return { group, clearings, ground };
}

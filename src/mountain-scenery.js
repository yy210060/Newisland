import * as THREE from 'three';
import { elevation, terrainSampler, random } from './terrain.js';
import { materialFor } from './materials.js';
import { markNightLight, nightBatch } from './night-lighting.js';
import { addDistrictSigns } from './district-features.js';
import { alishanStation, jiufenTerraces, wulingTerrace, wulaiLevel, wulaiRiver } from './mountains.js';
import { forestRailCurve, forestRailPose } from './forest-rail.js';
import { forestRailArt, loadModularTrack } from './rail-art.js';
import { mountSceneModel } from './close-models.js';

const stone = '#8f8d82';
const wood = '#80634c';

function samplePath(points, step) {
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

const jiufenStreets = {
  qingbian: [[-10.6, -.9], [-7.1, -2.05], [-3, -3.7], [.1, -4.25], [2.8, -5.68], [4.65, -6.87], [7.2, -6.17], [9.9, -6.56], [13.0, -7.8]],
  jishan: [[-8.8, -4.75], [-5.1, -5.6], [-1.5, -6.75], [1.55, -7.6], [4.94, -9.1], [8.3, -9.66], [11.9, -10.42], [14.1, -11.8]],
  hillside: [[-3.5, -11.32], [1.1, -11.80], [4.56, -12.81], [8.4, -13.16], [13.01, -14.04]],
  shuqi: [[5.35, -1.26], [5.34, -3.75], [4.65, -6.87], [4.94, -9.1], [4.56, -12.81], [4.85, -15.5]]
};

function jiufen(k, group, at, clear, house) {
  const surfaces = {
    qingbian: [.94, '#a49a8f'], jishan: [.82, '#ac9d8b'], hillside: [.73, '#91897e'], shuqi: [.97, '#bdb09e']
  };
  const roadside = [];
  const drainage = surface('#575952');
  const stoneTiles = materialFor('stone');
  for (const [name, route] of Object.entries(jiufenStreets)) {
    const [width, color] = surfaces[name], line = samplePath(route, .20);
    const height = name === 'shuqi' ? .105 : .061;
    const paving = surface(color);
    paving.map = stoneTiles.map;
    paving.normalMap = stoneTiles.normalMap;
    paving.normalScale.set(1.5, 1.5);
    const street = ribbon(line, width, (x, z) => at(x, z) + height, paving);
    const positions = street.geometry.getAttribute('position'), uv = street.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, positions.getX(i) / 2.6, positions.getZ(i) / 2.6);
    street.name = 'jiufen-' + name;
    group.add(street);
    if (name !== 'hillside') {
      const side = line.map(([x, z], i) => {
        const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)];
        const offset = (width / 2 + .054) / Math.hypot(bx - ax, bz - az);
        return [x - (bz - az) * offset, z + (bx - ax) * offset];
      });
      group.add(ribbon(side, .096, (x, z) => at(x, z) + .043, drainage));
    }
    for (const [i, [x, z]] of line.entries()) {
      roadside.push({ x, z, width });
      if (i % 5 === 0) clear(x, z, width + .4, 1.37);
    }
  }
  const stairsLine = samplePath(jiufenStreets.shuqi, .33);
  for (let i = 1; i < stairsLine.length; i++) {
    const [x, z] = stairsLine[i - 1], [nx, nz] = stairsLine[i];
    const cx = (x + nx) / 2, cz = (z + nz) / 2;
    const top = Math.max(at(x, z), at(nx, nz)) + .16;
    const floor = Math.min(at(x, z), at(nx, nz)) - .09;
    k.part('box', cx, (top + floor) / 2, cz, .97, top - floor, Math.hypot(nx - x, nz - z) + .022,
      i % 5 === 0 ? '#d6c5af' : '#a89a89', Math.atan2(nx - x, nz - z), 0, 'stone');
  }
  const labels = [], lots = [];
  function plaque(text, x, y, z, width, height, paint) {
    k.part('box', x, y, z - .026, width + .10, height + .08, .09, paint, 0, 0, 'timber');
    labels.push({ x, y, z: z + .024, width, height, text: [text], color: paint });
  }
  const theater = jiufenTerraces[0], tx = theater.x, tz = theater.z - .85;
  const ty = plot(k, at, tx, tz, 2.85, 2.12, '#ada08d');
  house(k, tx, ty, tz, 2.63, 1.88, 1, '#97877b', '#4f5554', { flat: true, surface: 'concrete', detail: true });
  const facade = tz + .98;
  for (const side of [-1, 1]) {
    k.part('box', tx + side * 1.21, ty + .62, facade + .125, .13, 1.24, .21, '#b2a08c', 0, 0, 'stone');
  }
  k.part('box', tx, ty + 1.71, facade + .18, 2.83, .115, .44, '#70665a', 0, 0, 'stone');
  k.part('box', tx, ty + 1.18, facade, 2.71, .87, .30, '#988677', 0, 0, 'stone');
  k.part('box', tx, ty + .65, facade + .175, 1.46, 1.03, .051, '#3c4340', 0, 0, 'timber');
  for (const x of [tx - .98, tx + .98]) {
    k.part('box', x, ty + .71, facade + .183, .28, .46, .063, '#79473d', 0, 0, 'timber');
    k.lamp(x, ty + .76, facade + .223, .18, .25, .027, '#edd09a');
  }
  plaque('昇平戲院', tx, ty + 1.32, facade + .174, 1.43, .35, '#5e4943');
  const theaterCourt = plot(k, at, 3.78, -5.93, 1.91, 1.39, '#ad9a87');
  k.part('box', 3.63, theaterCourt + .155, -5.47, 1.08, .28, .17, '#73665b', 0, 0, 'stone');
  clear(tx, tz, 3.12, 2.68);
  lots.push([tx, tz, 1.58, 1.26]);

  const ax = 5.98, az = -7.52;
  const ay = plot(k, at, ax, az, 2.45, 2.32, '#a4957c');
  house(k, ax, ay, az, 2.16, 2.05, 3, '#694b3b', '#4f4b45', { surface: 'timber', glass: '#6d7468', detail: true });
  for (let level = 0; level < 3; level++) {
    const yh = ay + .60 + level * 1.15;
    k.part('box', ax, yh - .15, az + 1.10, 2.43, .14, .71, '#7d5a45', 0, 0, 'timber');
    k.part('box', ax, yh + .62, az + 1.25, 2.59, .13, .69, '#5b4d46', 0, .15, 'roof');
    k.part('box', ax, yh + .52, az + 1.36, 2.56, .066, .41, '#866443', 0, 0, 'timber');
    k.part('box', ax, yh + .14, az + 1.42, 2.41, .052, .082, '#634334', 0, 0, 'timber');
    for (const side of [-1, 1]) {
      k.part('box', ax + side * 1.16, yh + .20, az + 1.38, .086, .68, .11, '#664835', 0, 0, 'timber');
    }
    for (let i = -2; i <= 2; i++) {
      const x = ax + i * .46;
      k.part('box', x, yh + .16, az + 1.37, .06, .52, .07, '#51362f', 0, 0, 'timber');
      k.part('sphere', x, yh + .30, az + 1.53, .22, .30, .22, '#bc4434');
      for (const edge of [-1, 1]) {
        k.part('cylinder', x, yh + .30 + edge * .144, az + 1.53, .101, .033, .101, '#6f4633', 0, 0, 'timber');
      }
      k.lamp(x, yh + .30, az + 1.62, .157, .194, .049, '#ff7a4f');
    }
  }
  plaque('阿妹茶樓', ax, ay + 1.03, az + 1.55, 1.22, .38, '#724235');
  clear(ax, az, 3.12, 2.92);
  lots.push([ax, az, 1.42, 1.34]);

  const deck = plot(k, at, -7.75, -2.97, 2.78, 2.17, '#a2907b');
  k.part('box', -7.75, deck + .23, -1.9, 2.80, .46, .16, '#86786d', 0, 0, 'stone');
  for (const x of [-8.45, -7.08]) k.part('box', x, deck + .13, -2.42, .89, .24, .29, '#816e57', 0, 0, 'timber');
  clear(-7.75, -2.97, 3.1, 2.5);
  lots.push([-7.75, -2.97, 1.60, 1.2]);
  const rng = random(312815);
  const walls = ['#a58b74', '#8d8576', '#a67464', '#b0a08a', '#ada69a', '#92745d', '#8b948c'];
  const roofs = ['#524b43', '#53564c', '#826452', '#676a68', '#67483b', '#787a6d'];
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 17; col++) {
      const x = -11.3 + col * 1.51 + (rng() - .5) * .40;
      const z = -16.2 + row * 1.23 + (rng() - .5) * .37;
      const w = .96 + rng() * .48, d = .94 + rng() * .41;
      const safe = .21 + Math.hypot(w, d) / 2;
      const distance = Math.min(...roadside.map(p => Math.hypot(p.x - x, p.z - z) - p.width * .5));
      if (distance < safe || distance > (row > 10 ? 2.9 : 4.5) ||
        lots.some(([px, pz, hw, hd]) => Math.abs(px - x) < hw + w / 2 + .14 && Math.abs(pz - z) < hd + d / 2 + .11))
        continue;
      const corners = [-1, 1].flatMap(s => [-1, 1].map(t => at(x + s * w / 2, z + t * d / 2)));
      if (Math.max(...corners) - Math.min(...corners) > 1.64) continue;
      const ground = plot(k, at, x, z, w + .15, d + .13, '#8d8372');
      const stories = rng() < .27 ? 2 : 1;
      const color = walls[(row + col * 3) % walls.length], roof = roofs[(col + row * 3) % roofs.length];
      house(k, x, ground, z, w, d, stories, color, roof, {
        flat: (row + col) % 4 === 0, surface: (row + col) % 3 === 0 ? 'brick' : 'concrete', glass: '#4f5752'
      });
      if ((col + row) % 4 === 0) {
        k.part('box', x, ground + .98, z + d * .55, w * .87, .075, .39, '#68584a', 0, .18, 'timber');
        k.part('box', x - w * .18, ground + .33, z + d * .55, w * .23, .46, .06, '#654b3b', 0, 0, 'timber');
      }
      lots.push([x, z, w * .54, d * .54]);
      clear(x, z, w + .66, d + .62);
    }
  }
  for (const [x, z] of [[5.34,-3.75], [4.77,-7.72], [4.84,-10.03], [4.65,-12.3], [4.78,-14.19]]) {
    const y = at(x, z);
    for (const sign of [-1, 1]) {
      const lx = x + sign * .65;
      k.part('column', lx, y + .84, z, .063, 1.67, .061, wood, 0, 0, 'timber');
      k.part('sphere', lx, y + 1.49, z + .11, .23, .32, .25, '#bf422f');
      k.lamp(lx, y + 1.49, z + .208, .15, .22, .042, '#ff7450');
    }
  }
  plaque('基山街', 4.30, at(4.30, -9.1) + 1.14, -9.1, .76, .215, '#5a6659');
  plaque('豎崎路', 5.06, at(5.06, -2.85) + 1.18, -2.85, .70, .215, '#654c3d');
  plaque('輕便路', 2.86, at(2.86, -5.47) + 1.08, -5.47, .73, .23, '#535d55');
  addDistrictSigns(group, labels);
  group.userData.jiufenLots = lots.length;
}

function scenicCable(group, a, b, width, paint) {
  const between = b.clone().sub(a);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(width, width, between.length(), 5), surface(paint));
  wire.position.copy(a).lerp(b, .5);
  wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), between.normalize());
  group.add(wire);
}

function wulai(k, group, at, clear) {
  const stream = samplePath(wulaiRiver, .30);
  const river = ribbon(stream, 1.65, (x, z) => Math.max(at(x, z) + .048, wulaiLevel(z)), surface('#508e87', .65));
  river.name = 'wulai-nanshi-river';
  group.add(river);
  for (const [i, [x, z]] of stream.entries()) if (i % 5 === 0) clear(x, z, 2.5, 2.5);

  const fallPath = samplePath([[7.56, 4.02], [6.42, 4.49], [5.15, 4.76], [3.9, 4.86], [2.3, 5.12], [.42, 5.30], [-2.80, 5.4]], .21);
  const water = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, night: { value: 0 } },
    vertexShader: 'varying vec2 strip; void main(){ strip=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 strip;
      uniform float time, night;
      void main(){
        float braid=sin(strip.x*32.+strip.y*18.)+sin(strip.x*54.-strip.y*32.);
        float foam=smoothstep(.02,.95,sin(strip.y*82.-time*5.2+braid)*.5+.5);
        float edge=smoothstep(0.,.23,strip.x)*(1.-smoothstep(.72,1.,strip.x));
        vec3 water=mix(vec3(.27,.51,.50),vec3(.88,.94,.86),.16+.48*edge+.33*foam);
        gl_FragColor=vec4(water*mix(1.,.43,night),1.);
        #include <colorspace_fragment>
      }`
  });
  const falls = ribbon(fallPath, .76, (x, z) => at(x, z) + .139, water);
  falls.name = 'wulai-waterfall';
  group.add(falls);
  group.userData.waterfall = water.uniforms;
  for (const [i, [x, z]] of fallPath.entries()) if (i % 3 === 0) {
    clear(x, z, 1.97, 2.05);
    for (const sign of [-1, 1]) {
      const zz = z + sign * .67;
      k.part('canopy', x, at(x, zz) + .20, zz, .83, .72, .75, i % 2 ? '#737b72' : '#898777', i * .46, 0, 'stone');
    }
  }
  const pool = new THREE.Mesh(new THREE.CircleGeometry(.73, 22), surface('#74aaa0', .6));
  pool.position.set(-2.67, wulaiLevel(5.4) + .07, 5.4);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(1.05, 1.22, 1);
  group.add(pool);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5, x = -2.67 + Math.sin(angle) * .57, z = 5.4 + Math.cos(angle) * .73;
    k.part('canopy', x, Math.max(wulaiLevel(z) + .076, at(x, z) + .045), z, .25, .05, .18, '#c4d9c9', angle);
  }

  const walk = [[-3.15, -15.1], [-3.27, -10], [-3.03, -5.2], [-3.78, -.55], [-5.25, 3.32], [-6.4, 5.45], [-8.8, 9.22], [-10.05,12.3]];
  const walkway = samplePath(walk, .23);
  const route = ribbon(walkway, .97, (x,z) => at(x,z) + .078, trailSurface('#9b8069'));
  route.name = 'wulai-lovers-trail';
  group.add(route);
  for (const [i,[x,z]] of walkway.entries()) if (i % 4 === 0) {
    clear(x,z,1.43,1.52);
    if (i % 8 === 0) k.part('column', x + .52, at(x + .52,z) + .20, z, .09, .51, .09, wood, 0, 0, 'timber');
  }

  const x = -6.55, z = 4.65;
  const deck = plot(k, at, x, z, 2.46, 2.01, '#87796b');
  k.part('box', x, deck + .045, z, 2.55, .119, 2.06, '#a77e62', 0, 0, 'timber');
  for (const dz of [-.86, .89]) {
    k.part('box', x + 1.16, deck + .25, z + dz, .08, .47, .11, '#5c6d62', 0, 0, 'metal');
  }
  k.part('box', x + 1.16, deck + .48, z, .079, .071, 1.89, '#5c6d62', 0, 0, 'metal');
  k.part('box', x -.69, deck + .24, z + .27, .37, .15, 1.08, wood, 0, 0, 'timber');
  group.add(ribbon(samplePath([[-5.25, 3.32], [x + .46, z - .63]], .18), .75,
    (px, pz, i) => Math.max(at(px, pz) + .081, THREE.MathUtils.lerp(at(-5.25, 3.32) + .08, deck + .10, i / 10)),
    trailSurface('#a37f62')));
  clear(x, z, 3.10, 2.49);

  const sx = -5.86, sz = 1.5, station = plot(k, at, sx, sz, 2.65, 1.89, '#9a8976');
  for (const dx of [-1.03, 1.03]) for (const dz of [-.58, .58])
    k.part('column', sx + dx, station + .70, sz + dz, .103, 1.43, .103, wood, 0, 0, 'timber');
  k.part('roof', sx, station + 1.52, sz, 2.69, .50, 2.08, '#6c6653', 0, 0, 'roof');
  k.part('box', sx, station + .89, sz + .80, 1.5, .28, .09, '#685746', 0, 0, 'timber');
  addDistrictSigns(group, [{ x: sx, y: station + .89, z: sz + .855, width: 1.40, height: .26, text: ['瀑布站'], color: '#685746' }]);
  k.lamp(sx - .77, station + 1.26, sz + .66, .12, .13, .12, '#f3c996');
  clear(sx, sz, 3.04, 2.26);
  const tracks = samplePath([[-5.7,-2.3], [-6.40,-.2], [-7.25,1.3], [-7.53,2.8]], .37);
  for (const [tx, tz] of tracks) k.part('box', tx, at(tx,tz) + .075, tz, .77, .081, .14, '#68584a', 0, 0, 'timber');
  for (const side of [-1,1]) group.add(ribbon(tracks.map(([tx,tz])=>[tx + side * .22,tz]), .051,
    (tx,tz)=>at(tx,tz) + .121, surface('#9a9b8e', .57)));
  for (const [tx,tz] of tracks) clear(tx,tz,1.1,1.1);

  const upper = new THREE.Vector3(8.85, at(8.85, 6.0) + 2.45, 6.0);
  const lower = new THREE.Vector3(-7.35, at(-7.35, 3.15) + 2.45, 3.15);
  for (const p of [upper, lower]) {
    k.part('column', p.x, p.y - 1.25, p.z, .125, 2.60, .125, '#6e7770', 0, 0, 'metal');
    k.part('box', p.x, p.y, p.z, .53, .125, .17, '#7b837a', 0, 0, 'metal');
    clear(p.x, p.z, .83, .83);
  }
  scenicCable(group, lower, upper, .017, '#625d52');
  const car = lower.clone().lerp(upper, .41);
  scenicCable(group, car, car.clone().add(new THREE.Vector3(0, -.43, 0)), .028, '#675e58');
  k.part('box', car.x, car.y - .66, car.z, .54, .46, .43, '#ad4d39', 0, 0, 'metal');
  k.part('box', car.x, car.y - .57, car.z + .225, .48, .165, .049, '#9ba79a', 0, 0, 'glass');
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
  const path = [[-9.8, 15.1], [-7.5, 13.4], [-4.7, 11.6], [-2.0, 8.3], [-1.77, 5.5],
    [-1.73, 3.7], [-.93, 1.3], [1.55, -.65], [2.68, -4.55], [4.97, -8.0], [7.87, -11.2]];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)));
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

function wuling(k, group, at, clear, island) {
  const { road, center, height } = wulingRoad(island);
  group.add(road);
  for (const [i, [x, z]] of center.entries()) if (i % 10 === 0) clear(x, z, 2.75, 2.72);
  const deck = plot(k, at, wulingTerrace.x, wulingTerrace.z, wulingTerrace.w - .13, wulingTerrace.d - .13, '#969890');
  const join = center.reduce((best, p) => Math.abs(p[1] - 4.15) < Math.abs(best[1] - 4.15) ? p : best);
  const walkway = samplePath([join, [-.78, 4.15], [.51, 4.15]], .13);
  const ramp = ribbon(walkway, 1.24, (x, z, i) =>
    Math.max(height(x, z) + .145, THREE.MathUtils.lerp(height(...join) + .145, deck + .035, i / (walkway.length - 1))),
  trailSurface('#b9b2a0', 'stone'));
  ramp.name = 'wuling-platform-approach';
  group.add(ramp);
  k.part('box', -.47, (deck + at(-.47, 4.15)) / 2, 4.15, 1.8, Math.abs(deck - at(-.47, 4.15)) + .10, 1.12, '#88877a', 0, 0, 'stone');
  const loveDeck = plot(k, at, 5.29, 4.15, 1.82, 5.95, '#94958a');
  loveSign(k, group, 5.21, loveDeck + .45, 4.37);
  for (const z of [2.33, 6.01]) k.part('box', 4.65, deck + .27, z, .15, .54, 2.08, '#b4aca1', 0, 0, 'stone');
  const loveWalk = samplePath([[4.1, 4.15], [5.55, 4.15]], .12);
  group.add(ribbon(loveWalk, 1.05, (x, z, i) => Math.max(height(x, z) + .087,
    THREE.MathUtils.lerp(deck, loveDeck, i / (loveWalk.length - 1)) + .015), trailSurface('#aaa69a', 'stone')));
  for (const z of [2.04, 6.47]) {
    k.part('box', 1.03, deck + .24, z, 1.27, .14, .42, '#a0a09a', 0, 0, 'stone');
    k.part('box', 1.03, deck + .11, z, .94, .24, .31, '#757a73', 0, 0, 'stone');
  }
  k.part('box', 2.69, deck + .65, 1.64, .96, 1.30, .40, '#7e7e71', 0, 0, 'stone');
  k.part('box', 2.69, deck + 1.41, 1.64, 1.04, .22, .47, '#a8a595', 0, 0, 'stone');
  addDistrictSigns(group, [{ x: 2.69, y: deck + .78, z: 1.86, width: .82, height: .61,
    text: ['武嶺', '3275 m'], color: '#565e55' }]);
  for (let i = 0; i < 4; i++) k.part('box', 1.74 + i * .61, deck + .011, 5.13, .040, .023, 1.45, '#d3caab');
  clear(wulingTerrace.x, wulingTerrace.z, 6.6, 6.8);
  clear(5.29, 4.15, 2.4, 6.5);
  const rng = random(713);
  for (let i = 0; i < 100; i++) {
    const x = i < 65 ? 6.67 + rng() * 4.13 : -9.9 + rng() * 4.3, z = -2.1 + rng() * 13.5;
    const y = at(x, z);
    k.part(i % 4 ? 'cone' : 'canopy', x, y + .17, z, .32 + rng() * .40, .25 + rng() * .40, .49,
      i % 4 ? '#8d9a59' : '#91978a', rng() * Math.PI, 0, i % 4 ? 'paint' : 'stone');
  }
}

const forestCarBox = new THREE.BoxGeometry(1, 1, 1);
const forestCarWheel = new THREE.CylinderGeometry(.14, .14, .09, 10);

function forestCar(first) {
  const car = new THREE.Group();
  const paints = new Map();
  function part(geometry, x, y, z, w, h, d, color, wheel = false) {
    if (!paints.has(color)) paints.set(color, surface(color, .74));
    const mesh = new THREE.Mesh(geometry, paints.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    if (wheel) mesh.rotation.z = Math.PI / 2;
    car.add(mesh);
  }
  const box = (...args) => part(forestCarBox, ...args);
  box(0, .31, 0, .92, .23, 2.53, '#433e38');
  box(0, .72, 0, .88, .73, 2.46, first ? '#a64337' : '#bd624d');
  box(0, 1.14, 0, 1.00, .14, 2.59, '#56564c');
  for (const side of [-1, 1]) {
    for (let pane = -1; pane <= 1; pane++) box(side * .446, .852, pane * .66, .037, .31, .41, '#d8c5a6');
    box(side * .45, .56, 0, .035, .063, 2.44, '#e2be8d');
    for (const axle of [-.81, .81]) part(forestCarWheel, side * .42, .135, axle, 1, 1, 1, '#494743', true);
  }
  box(0, .89, 1.24, .39, .26, .035, '#c3c5ab');
  if (first) box(0, .58, 1.253, .19, .15, .06, '#f9d194');
  return car;
}

function redCypress(k, at, clear) {
  const x = 3.8, z = 8.55, y = at(x, z);
  clear(x, z, 4.6, 4.6);
  const rng = random(529);
  for (let tier = 0; tier < 6; tier++) {
    const taper = 1 - tier * .104;
    k.part('column', x + tier * .035, y + .5 + tier * .86, z, 1.03 * taper, 1.03, .97 * taper, tier % 2 ? '#825946' : '#744b3b', tier * .40, -.03, 'timber');
    for (const side of [-1, 1]) k.part('canopy', x + side * (1.0 - tier * .074), y + 2.16 + tier * .86, z + (rng() - .5) * 1.04,
      2.27 - tier * .17, 1.11, 2.45 - tier * .19, tier % 2 ? '#456e51' : '#537953', tier * .83, 0);
  }
  k.part('canopy', x + .24, y + 7.10, z, 1.09, 1.64, 1.20, '#547d57', .32);
  for (let i = 0; i < 7; i++) {
    const angle = i / 7 * Math.PI * 2;
    const px = x + Math.sin(angle) * .63, pz = z + Math.cos(angle) * .63;
    k.part('box', px, at(px, pz) + .22, pz, .28, .45, 1.32, '#76503d', angle, .20, 'timber');
  }
  const deck = plot(k, at, 4.4, 11.18, 2.62, 1.68, '#887c66');
  k.part('box', 4.4, deck, 11.18, 2.74, .12, 1.76, '#a7815e', 0, 0, 'timber');
  clear(4.4, 11.18, 3.25, 2.1);
  stairs(k, [[2.12,11.8],[2.84,11.12],[3.30,11.14]], .9, at);
  clear(2.68, 11.43, 1.62, 1.36);
  for (const px of [3.25,5.5]) k.part('box', px, deck + .28, 11.67, .14, .58, .95, wood, 0, 0, 'timber');
  return deck;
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
    clear(center.x, center.z, 1.34, 1.34);
  }
  const railing = new THREE.Group();
  railing.name = 'alishan-stair-railing';
  group.add(railing);
  const slope = Math.atan2(end.y - foot.y, length);
  for (const side of [-.44, .44]) {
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

function alishan(k, group, at, clear, house, island, invalidate) {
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
      k.part('box', x, (y + ground) / 2 - .075, z, 1.46, Math.max(.12, y - ground) + .08, 1.21, '#827969', yaw, 0, 'stone');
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
  house(k, -.2, pad, alishanStation.z, 4.1, 2.27, 1, '#83604c', '#535b50', { surface: 'timber' });
  clear(-.2, 12.3, 5.65, 5.15);
  group.userData.railReady = Promise.allSettled([
    loadModularTrack(group, fallback, curve, forestRailArt, invalidate),
    forestPlatform(k, group, curve, at, clear, pad, invalidate)
  ]);
  const cypressDeck = redCypress(k, at, clear);
  const link = samplePath([[1.75,12.95], [2.02,12.12], [2.89,11.79], [3.16,11.35], [4.10,11.18]], .22);
  const trail = ribbon(link, .68, (x, z, i) => Math.max(at(x, z) + .075,
    THREE.MathUtils.lerp(pad + .09, cypressDeck + .067, i / (link.length - 1))), trailSurface('#a48465'));
  trail.name = 'alishan-giant-tree-boardwalk';
  group.add(trail);
  for (const [i, [x, z]] of link.entries()) if (i % 4 === 0) clear(x, z, 1.17, 1.17);
  for (const z of [-7.2, -6.1, -5.0]) for (let i = 0; i < 5; i++) {
    const x = -7.1 + .68 * i + Math.sin(z * 2 + i) * .24;
    const y = at(x, z);
    k.part('canopy', x, y + .23, z, 1.25, .51 + i * .038, .92,
      i % 2 ? '#797a70' : '#979081', .29, -.11, 'stone');
    if (i % 2 === 0) clear(x, z, 1.12, .92);
  }
  const summit = plot(k, at, -.30, -11.6, 1.98, 1.41, '#89857a');
  k.part('box', -.30, summit + .044, -11.6, 2.03, .085, 1.47, '#9b795f', 0, 0, 'timber');
  k.part('box', -.30, summit + .289, -10.91, 2.03, .053, .075, '#84705a', 0, 0, 'timber');
  for (const x of [-1.20, -.30, .59]) k.part('column', x, summit + .15, -10.91, .065, .304, .065, wood, 0, 0, 'timber');
  clear(-.30, -11.6, 2.35, 1.77);
  stairs(k, [[-2.60,-13.10],[-2.24,-12.26],[-1.31,-11.62]], .68, at);
  for (const [x, z] of [[-2.60,-13.10],[-2.24,-12.26],[-1.31,-11.62]]) clear(x,z,.99,.95);

  const cars = [forestCar(true), forestCar(false)];
  const tangent = new THREE.Vector3(), point = new THREE.Vector3();
  for (const car of cars) group.add(car);
  group.userData.forestTrain = seconds => {
    for (const [i, car] of cars.entries()) {
      forestRailPose(curve, seconds + 55.55, i * 2.69, point, tangent);
      car.position.copy(point);
      car.position.y += .184;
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
  switch (island.profile) {
    case 'qixing': jiufen(kit, group, terrainSampler(island), clear, house); break;
    case 'shamao': wulai(kit, group, terrainSampler(island), clear); break;
    case 'hehuan': wuling(kit, group, height, clear, island); break;
    case 'tashan': alishan(kit, group, height, clear, house, island, invalidate); break;
  }
  return { group, clearings };
}

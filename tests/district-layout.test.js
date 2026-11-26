import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { Box3, Object3D, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { districtGrounds, districtPlots, layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { urbanPlots } from '../src/city-beautification.js';
import { districtDesigns, waterCourt } from '../src/district-designs.js';
import { buildDistrictFeature } from '../src/district-features.js';
import { createOcean, createSky } from '../src/ocean.js';
import { forestLapSeconds, forestRailCurve, forestRailPose } from '../src/forest-rail.js';
import { regularIslands, groundById, ranges, volcanoIsland } from '../src/islands.js';
import { alishanStation, jiufenTerraces, wulaiLevel } from '../src/mountains.js';
import { makeLandmarks } from '../src/models.js';
import { makeVolcanoIsland } from '../src/mountain-scenery.js';
import { setNightLights } from '../src/night-lighting.js';
import { placesById } from '../src/places.js';
import { towerCenter, towerElevation, towerFacadeDepth, towerTop } from '../src/tower-layout.js';
import { coastalCarTurn } from '../src/transport.js';
import { railFrame, railPoint, trainState, tunnel } from '../src/rail-geometry.js';
import { lap, stations } from '../src/rail-data.js';
import { addShallows, coastOutline, elevation, shore } from '../src/terrain.js';
import { volcanoWaterline } from '../src/volcano-shore.js';

async function bundledModel(name) {
  const data = await readFile(new URL('../public/art/' + name + '.glb', import.meta.url));
  const offset = 20 + data.readUInt32LE(12);
  const gltf = JSON.parse(data.subarray(20, offset));
  assert.ok(gltf.images.every(image => image.mimeType === 'image/webp' && image.bufferView >= 0));
  // Geometry is decoded here. Browser checks exercise the embedded WebP textures.
  delete gltf.images;
  delete gltf.textures;
  gltf.materials = gltf.materials.map(({ name }) => ({ name }));
  gltf.extensionsUsed = gltf.extensionsUsed.filter(key => key !== 'EXT_texture_webp');
  gltf.extensionsRequired = gltf.extensionsRequired.filter(key => key !== 'EXT_texture_webp');
  const json = Buffer.from(JSON.stringify(gltf));
  const jsonSize = Math.ceil(json.length / 4) * 4;
  const binary = data.subarray(offset);
  const glb = Buffer.alloc(20 + jsonSize + binary.length, 0x20);
  data.copy(glb, 0, 0, 20);
  glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(jsonSize, 12);
  json.copy(glb, 20);
  binary.copy(glb, 20 + jsonSize);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb.buffer, '');
  return scene;
}

test('each issue island has distinct streetscape plots with clear access routes', () => {
  const primary = new Set();
  for (const island of regularIslands) {
    const plots = urbanPlots[island.id];
    assert.equal(plots.length, island.id === 'soochow' ? 3 : 2);
    primary.add(plots[0].kind);
    const constraints = layoutConstraints(island);
    constraints.boxes.push(districtPlots[island.id]);
    for (const { kind, local, size } of plots) {
      const box = [...local, ...size];
      assert.ok(publicPlotFits(island, box, constraints), `${island.id}: ${kind}`);
      constraints.boxes.push(box);
    }
  }
  assert.equal(primary.size, regularIslands.length);
});

test('each civic district has distinct ground and a public layout clear of its approaches', () => {
  assert.equal(districtGrounds.length, 25);
  const civicGrounds = districtGrounds.filter(ground => ground.id !== "red-tile-village");
  assert.equal(new Set(civicGrounds.map(ground => districtDesigns[ground.id][1])).size, 24);
  const signatures = new Set();
  const worldPart = new Object3D();
  const boxPart = new Box3(new Vector3(-.5, -.5, -.5), new Vector3(.5, .5, .5));
  for (const ground of civicGrounds) {
    const plot = districtPlots[ground.id];
    assert.ok(publicPlotFits(ground, plot, layoutConstraints(ground)), ground.id);
    if (ground.id === 'promo-island') continue;
    const components = [];
    const bounds = new Box3();
    const kit = {
      part(shape, x, y, z, w, h, d, color, yaw = 0, tilt = 0, material = 'paint') {
        components.push(shape + material);
        worldPart.position.set(x, y, z);
        worldPart.rotation.set(tilt, yaw, 0);
        worldPart.scale.set(w, h, d);
        worldPart.updateMatrix();
        bounds.union(boxPart.clone().applyMatrix4(worldPart.matrix));
      },
      lamp() {}
    };
    const feature = buildDistrictFeature(kit, ground);
    assert.ok(feature && components.length >= 8, ground.id);
    const center = bounds.getCenter(new Vector3()), size = bounds.getSize(new Vector3());
    assert.ok(publicPlotFits(ground, [center.x, center.z, size.x, size.z], layoutConstraints(ground)), ground.id + ' model');
    signatures.add(components.join('|'));
  }
  assert.equal(signatures.size, 23);
});

test('the rain garden grades down within its site and leaves walking elevations continuous', () => {
  const environment = districtGrounds.find(ground => ground.id === 'environment');
  const [x, z, w, d] = waterCourt;
  assert.ok(publicPlotFits(environment, waterCourt, layoutConstraints(environment)));
  assert.ok(elevation(x, z, environment) < 1.33);
  assert.equal(elevation(x + w / 2, z, environment), 1.65);
  assert.equal(elevation(x, z + d / 2, environment), 1.65);
});

test('sun and moon occupy world space, and the rendering ocean keeps its established level', () => {
  const sky = createSky(), ocean = createOcean();
  const [, sun, moon] = sky.group.children;
  const day = { phase: .53, altitude: 1, twilight: 0, night: false };
  sky.update(day, { cloud: 28 });
  assert.equal(sun.visible, true);
  assert.equal(moon.visible, false);
  assert.ok(sun.position.y > 30 && sun.position.length() > 350);
  const firstDirection = sky.direction.clone();
  sky.update({ ...day, phase: .25, altitude: .70, night: true }, { cloud: 42 });
  assert.equal(sun.visible, false);
  assert.equal(moon.visible, true);
  assert.ok(firstDirection.distanceTo(sky.direction) > .25);
  assert.equal(ocean.mesh.material.uniforms.waterLevel.value, -.5);
});

test('outer ranges have different summits and descend smoothly to the existing coastline', () => {
  const [qixing, shamao, tashan] = ranges.filter(range => range.biome === 'mountain');
  assert.ok(elevation(-6, 14, qixing) > elevation(4.65, -6.9, qixing) + 6, 'Keelung Mountain rises beside the town');
  assert.ok(elevation(-.55, 0, shamao) < wulaiLevel(0));
  assert.ok(elevation(-8, 0, shamao) > wulaiLevel(0) + 5 && elevation(8, 0, shamao) > wulaiLevel(0) + 5);
  assert.ok(elevation(-.3, -11.6, tashan) > alishanStation.height + 6, 'Tashan rises above the railway and station');
  for (const mountain of [qixing, shamao, tashan]) for (let i = 0; i < 24; i++) {
    const angle = i / 24 * Math.PI * 2;
    const radius = shore(angle, mountain.radius, mountain.seed) * .925;
    assert.equal(elevation(Math.cos(angle) * radius, Math.sin(angle) * radius * mountain.along, mountain), mountain.height);
  }
});

test('mountain scenery follows graded terraces and has working night geometry', () => {
  const scene = makeLandmarks();
  for (const range of ranges.filter(range => range.biome === 'mountain')) {
    const model = scene.getObjectByName('mountain-' + range.profile);
    assert.ok(model.children.length > 4, range.profile);
    const bounds = new Box3().setFromObject(model);
    assert.ok(bounds.min.y >= .4 && bounds.max.y < range.peak + 5, range.profile);
  }
  for (const [range, terraces] of [[ranges[0], jiufenTerraces], [ranges[3], [alishanStation]]]) {
    for (const { x, z, height } of terraces) assert.ok(Math.abs(elevation(x, z, range) - height) < .35, range.profile);
  }
  const waterfall = scene.getObjectByName('mountain-shamao').children.find(part => part.userData.waterfall);
  assert.ok(waterfall.userData.waterfall.time);
  const jiufen = scene.getObjectByName('mountain-qixing').children.find(part => part.userData.jiufenLots);
  assert.ok(jiufen.userData.jiufenLots >= 24);
  for (const street of ['qingbian', 'jishan', 'shuqi']) assert.ok(jiufen.getObjectByName('jiufen-' + street));
  for (const name of ['wulai-nanshi-river', 'wulai-lovers-trail', 'alishan-giant-tree-boardwalk', 'harbor-sculpture-court'])
    assert.ok(scene.getObjectByName(name), name);
});

test('the school-side volcano uses the supplied shoreline and a lit LOVE terrace', async () => {
  const model = await bundledModel('atlas-volcano-island');
  const { modelScale, modelOffsetY } = volcanoIsland;
  model.scale.setScalar(modelScale);
  model.position.y = modelOffsetY;
  assert.ok(Math.abs(volcanoWaterline * modelScale + modelOffsetY - volcanoWaterline) < 1e-6);
  for (const name of ['Volcano_Base', 'Volacano_Sand', 'Volcanic_lava', 'Pyramid', 'Palm_tree_1']) {
    assert.ok(model.getObjectByName(name), name);
  }
  for (const name of ['Clouds', 'Ocean', 'Sun']) assert.equal(model.getObjectByName(name), undefined);
  const bounds = new Box3().setFromObject(model);
  assert.ok(bounds.min.distanceTo(new Vector3(...volcanoIsland.modelBounds[0])) < .02);
  assert.ok(bounds.max.distanceTo(new Vector3(...volcanoIsland.modelBounds[1])) < .02);
  assert.ok(bounds.getSize(new Vector3()).x > 70);
  const school = placesById.get('school'), ground = groundById.get(school.island);
  const facing = new Vector3(ground.x + school.local[0], 0, ground.z + school.local[1]);
  const volcano = makeVolcanoIsland(volcanoIsland, facing);
  const love = volcano.group.getObjectByName('volcano-love');
  assert.equal(love.children.filter(part => part.geometry?.type === 'ExtrudeGeometry').length, 4);
  const lamp = love.children.find(part => part.isPointLight);
  assert.equal(lamp.visible, false);
  setNightLights(volcano.group, true);
  volcano.light(true);
  assert.ok(lamp.visible && love.userData.loveMaterial.emissiveIntensity > 0);
  const deck = love.parent;
  volcano.group.updateMatrixWorld(true);
  const from = deck.getWorldPosition(new Vector3());
  assert.ok(facing.sub(from).normalize().dot(deck.getWorldDirection(new Vector3())) > .999);
  assert.equal(deck.scale.x, modelScale);
  const ray = new Raycaster(new Vector3(deck.position.x, 30, deck.position.z), new Vector3(0, -1, 0));
  assert.ok(ray.intersectObject(model.getObjectByName('Volacano_Sand'))[0]?.point.y > 0);
  addShallows(volcano.group, volcanoIsland, undefined, -.5);
  const foam = volcano.group.getObjectByName('coastal-shallows').geometry.getAttribute('position');
  assert.ok(volcanoIsland.shoreline.every((radius, i) => Math.abs(Math.hypot(foam.getX(i), foam.getZ(i)) - radius * .95) < 1e-5));
  const schoolCoast = coastOutline(ground);
  assert.ok(volcanoIsland.shoreline.every((radius, i, shoreline) => {
    const angle = i * Math.PI * 2 / shoreline.length;
    const x = volcanoIsland.x + radius * Math.cos(angle), z = volcanoIsland.z + radius * Math.sin(angle);
    return schoolCoast.every(point => Math.hypot(point.x - x, point.z - z) > 7);
  }));
});

test('Alishan railway stays on land and both cars move across the loop seam twice', () => {
  const island = ranges[3], curve = forestRailCurve(island);
  const expected = curve.getLength() / forestLapSeconds / 4;
  const point = new Vector3(), tangent = new Vector3(), previous = new Vector3();
  for (const offset of [0, 2.69]) {
    forestRailPose(curve, 0, offset, previous, tangent);
    const start = previous.clone(), direction = tangent.clone();
    for (let seconds = .25; seconds <= forestLapSeconds * 2; seconds += .25) {
      forestRailPose(curve, seconds, offset, point, tangent);
      assert.ok(Math.abs(point.distanceTo(previous) - expected) < .05);
      const z = point.z / island.along, angle = Math.atan2(z, point.x);
      assert.ok(Math.hypot(point.x, z) < shore(angle, island.radius, island.seed) * .9);
      assert.ok(point.y > elevation(point.x, point.z, island) + .25);
      previous.copy(point);
    }
    assert.ok(previous.distanceTo(start) < .001 && tangent.dot(direction) > .999);
  }
});

test('the bundled Matra cars clear the tunnel, stay coupled and serve all nine stops', async () => {
  const stopNames = new Set();
  for (let seconds = 0; seconds < lap; seconds += .25) {
    const state = trainState(seconds);
    if (state.stopped) stopNames.add(state.station.name);
  }
  assert.deepEqual([...stopNames], stations.map(station => station.name));
  const car = await bundledModel('atlas-matra-val-256');
  const bounds = new Box3().setFromObject(car);
  const size = bounds.getSize(new Vector3());
  assert.ok(size.x <= 1.25 && size.y <= 1.36 && size.z <= 2.66);
  assert.ok(Math.abs(bounds.min.y - .036) < .005, 'tires meet the track surface');
  for (let s = 0; s <= 65; s++) {
    const turn = tunnel.start + (tunnel.end - tunnel.start) * s / 65;
    const { forward, normal } = railFrame(turn);
    const yaw = Math.atan2(forward.x, forward.z);
    for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z]) {
      const offset = new Vector3(x, 0, z).applyAxisAngle(new Vector3(0, 1, 0), yaw);
      const lateral = Math.abs(offset.dot(normal)) + .08;
      assert.ok(lateral < tunnel.halfWidth && bounds.max.y < tunnel.spring +
        (tunnel.height - tunnel.spring) * Math.sqrt(1 - (lateral / tunnel.halfWidth) ** 2));
    }
  }
  for (let sample = 0; sample <= 720; sample++) {
    const turn = sample / 720;
    const cars = [0, 1, 2].map(index => railPoint(coastalCarTurn(turn, index)));
    for (let index = 1; index < cars.length; index++) {
      const gap = cars[index - 1].distanceTo(cars[index]) - size.z;
      assert.ok(gap > .07 && gap < .20, 'carriages keep the coupler spacing through the loop seam and hills');
    }
  }

});

test('101 exterior and climber share the raised tower dimensions', () => {
  const scene = makeLandmarks(), climber = scene.getObjectByName('tower-climber');
  const tower = placesById.get('tower');
  assert.ok(towerTop > 22 && towerTop < 22.4);
  assert.ok(Math.abs(new Box3().setFromObject(climber.parent).max.y - towerTop) < .025);
  const [, back] = towerCenter(...tower.local, tower.size[1]);
  climber.userData.pose(3, false);
  const start = climber.position.y;
  climber.userData.pose(15, false);
  assert.ok(climber.position.y > start + 2);
  assert.ok(climber.position.y < towerElevation(16.2));
  assert.ok(Math.abs(climber.position.z - back - towerFacadeDepth(climber.position.y, tower.size[1]) - .235) < .0001);
  climber.userData.pose(1, true);
  const still = climber.position.clone();
  climber.userData.pose(18, true);
  assert.ok(climber.position.equals(still));
});

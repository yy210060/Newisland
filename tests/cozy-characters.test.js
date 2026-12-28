import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { Bone, Box3, Group, MathUtils, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeLimb } from '../src/character-rig.js';
import { buildCozyPerson, disposeCozyPerson } from '../src/cozy-people.js';
import { cozyLook } from '../src/cozy-looks.js';
import { residents, representatives, servicePeople } from '../src/citizens.js';
import { residentAppearance } from '../src/resident-appearance.js';
import { buildGuestResident } from '../src/guest-residents.js';
import { guestResident } from '../src/guest-resident-looks.js';
import { residentPortrait } from '../src/resident-portraits.js';
import { bridgePath, makeBridges } from '../src/bridges.js';
import { villageHomeOpening } from '../src/village-layout.js';
import { mountWheelchair, poseCozyWheelchair, rollWheelchair, wheelchairModel } from '../src/wheelchair-art.js';

async function file(name) {
  return readFile(new URL('../public/art/' + name + '.glb', import.meta.url));
}

const manifestOf = glb => JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));

test('resident bodies and clothing share the bundled Cozy skeleton and support the existing palette', async () => {
  const bytes = await file('cozy-wardrobe');
  assert.ok(bytes.byteLength < 650_000, 'close-view wardrobe budget');
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const unique = new Set();
  for (const person of [...residents, ...representatives, ...servicePeople]) {
    const appearance = residentAppearance(person, 'plum');
    const look = cozyLook(person, appearance.index);
    unique.add(JSON.stringify(look));
    const rig = buildCozyPerson(scene, person, look, appearance);
    assert.ok(rig && Number.isFinite(rig.scale) && rig.scale > .6 && rig.scale < 2, person.id);
    assert.ok(rig.shirts.length && rig.shirts.every(shirt => '#' + shirt.color.getHexString() === appearance.shirt));
    assert.equal(rig.model.userData.person, person);
    assert.ok(rig.skeletons.every(skeleton => skeleton.bones.length === 19 && skeleton.bones.every(Boolean)));
    disposeCozyPerson(rig);
  }
  assert.ok(unique.size >= 40, 'residents keep varied outfits and head shapes');
});

test('both pet GLBs retain their source rigs, idle faces and embedded maps under the asset budget', async () => {
  for (const [fileName, requiredBones] of [
    ['cozy-cat-vuena', ['Head', 'Lids', 'FrontLowerLeg_L', 'BackLowerLeg_R']],
    ['cozy-biscuit-puppy', ['head', 'eye_L', 'shut_R', 'paw_FL', 'paw_BR']]
  ]) {
    const bytes = await file(fileName);
    const doc = manifestOf(bytes);
    assert.ok(bytes.byteLength < 350_000, fileName);
    assert.ok(doc.images.length >= 2 && doc.images.every(image => Number.isInteger(image.bufferView)));
    assert.deepEqual(doc.animations.map(clip => clip.name).sort(), ['idle', 'walk']);
    assert.ok(requiredBones.every(name => doc.skins[0].joints.some(index => doc.nodes[index].name === name)));
  }
});

test('the character limb solver preserves joint length and reaches planted feet under translation and turning', () => {
  const root = new Group(), upper = new Bone(), lower = new Bone(), foot = new Bone();
  root.add(upper);
  upper.add(lower);
  lower.add(foot);
  upper.position.set(.09, .44, 0);
  lower.position.y = -.23;
  foot.position.y = -.23;
  const leg = makeLimb(root, upper, lower, foot, new Vector3(0, 0, 1));
  const target = new Vector3(.10, .048, .10);
  for (const yaw of [0, 1.5, Math.PI]) {
    root.position.set(21, 1.65, -14);
    root.rotation.y = yaw;
    root.scale.setScalar(1.38);
    leg.solve(...target.toArray(), .07);
    const result = root.worldToLocal(foot.getWorldPosition(new Vector3()));
    assert.ok(result.distanceTo(target) < .001, result.toArray().join(','));
    const knee = root.worldToLocal(lower.getWorldPosition(new Vector3()));
    assert.ok(knee.z > .11 && Number.isFinite(knee.y));
    assert.ok(Math.abs(lower.position.length() - .23) < MathUtils.DEG2RAD / 10);
  }
});

test('each uploaded look uses the original resident identity and has a skinned, ground-aligned gait', async t => {
  // This test decodes mesh and skin data in Node. The browser decodes the
  // embedded image bytes when it loads the same model with GLTFLoader.
  const saved = { self: globalThis.self, createImageBitmap: globalThis.createImageBitmap };
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  t.after(() => {
    for (const [name, original] of Object.entries(saved)) {
      if (original === undefined) delete globalThis[name];
      else globalThis[name] = original;
    }
  });

  const mapping = {
    'resident-49': 'resident-alphonse',
    'resident-09': 'resident-edward',
    'resident-19': 'resident-levi'
  };
  assert.deepEqual(Object.fromEntries(residents.filter(guestResident)
    .map(person => [person.id, guestResident(person).model])), mapping);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const person of residents.filter(guestResident)) {
    const { model, height, accent } = guestResident(person);
    const bytes = await file(model);
    assert.ok(bytes.byteLength < 900_000, model);
    assert.match(residentPortrait(person), new RegExp(model + '-portrait[.]webp'));
    const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const rig = buildGuestResident(scene, person);
    assert.equal(rig.model.userData.person, person);
    assert.ok(rig.materials.some(material => material.name === 'outfit_' + accent));
    assert.ok(rig.skeletons.size > 0);
    const origin = new Vector3(15, 1.55, -8);
    const gait = { phase: 0, angle: .74, motion: 0, pedal: .7 };
    const box = new Box3();
    rig.pose(origin, gait, 1, undefined, 'walk');
    box.setFromObject(rig.model, true);
    assert.ok(Math.abs(box.min.y - origin.y) < .008, model);
    assert.ok(Math.abs(box.max.y - origin.y - height) < .025, model);
    for (const mode of ['walk', 'seat', 'bike', 'rest', 'umbrella']) {
      rig.pose(origin, { ...gait, motion: 1, phase: 1.25 }, 1, '#9a81a5', mode);
      box.setFromObject(rig.model, true);
      assert.ok(box.max.y > box.min.y && box.min.y > origin.y - .04, model + ' ' + mode);
    }
    for(const seatHeight of [.221,.391,.485]){
      rig.pose(origin,{...gait,seatHeight,sit:1},1.45,undefined,'seat');
      const hip=rig.model.getObjectByName('hips').getWorldPosition(new Vector3());
      if(accent!=='coat')assert.ok(Math.abs(hip.y-origin.y-seatHeight-.09*height*1.45)<.01,model);
      assert.ok(box.setFromObject(rig.model,true).min.y>origin.y-.04,model);
    }
    disposeCozyPerson(rig);
  }
});

test('the manual wheelchair aligns the rider and clears the village entrance and bridge', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = async name => {
    const bytes = await file(name);
    return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
  };
  const [chair, wardrobe] = await Promise.all([load(wheelchairModel), load('cozy-wardrobe')]);
  const deck = makeBridges().group.getObjectByName('bridge-deck:okinawa:red-tile-village');
  assert.ok(deck);
  const [, a, b] = bridgePath('okinawa', 'red-tile-village');
  const middle = a.clone().lerp(b, .5).setY(10);
  const lateral = new Vector3(b.z - a.z, 0, a.x - b.x).normalize();
  for (const person of [...residents, ...representatives].filter(item => item.usesWheelchair)) {
    const appearance = residentAppearance(person);
    const rig = buildCozyPerson(wardrobe, person, cozyLook(person, appearance.index), appearance);
    assert.equal(mountWheelchair(rig, null), false);
    assert.equal(mountWheelchair(rig, chair), true);
    rig.model.scale.setScalar(rig.scale);
    const gait = {}, traveled = Math.hypot(.38, .03);
    rollWheelchair(gait, .38, .03, true);
    assert.ok(gait.chairPitch > 0);
    rollWheelchair(gait, 0, .13, true);
    assert.equal(gait.chairPitch, 0);
    rollWheelchair(gait, 4, .90, true);
    rollWheelchair(gait, .10, 0, false);
    poseCozyWheelchair(rig, rig.scale, gait);
    rig.model.updateMatrixWorld(true);
    assert.equal(gait.chairDistance, traveled, 'lifts and other vehicles do not roll the wheels');
    assert.equal(rig.chair.wheels.length, 4);
    assert.ok(rig.chair.wheels.every(wheel => Math.abs(wheel.rotation.x - traveled / wheel.position.y % (Math.PI * 2)) < 1e-6));
    const wheelBounds = new Box3().setFromObject(rig.chair.model, true);
    const size = wheelBounds.getSize(new Vector3());
    const sweptWidth = Math.hypot(size.x, size.z);
    assert.ok(Math.abs(wheelBounds.min.y) < .008, 'tires are grounded');
    assert.ok(sweptWidth < villageHomeOpening.width - .15, 'the chair clears the Qingyu doorway even while turning');
    for (const sign of [-1, 1]) {
      const ray = new Raycaster(middle.clone().addScaledVector(lateral, sign * (sweptWidth + .13)), new Vector3(0, -1, 0));
      assert.ok(ray.intersectObject(deck).length, 'the bridge has space for two chairs to pass');
    }
    const get = name => rig.model.getObjectByName(name).getWorldPosition(new Vector3());
    for (const [suffix, side] of [['L', 'left'], ['R', 'right']]) {
      const foot = get('foot' + suffix), rest = get('foot_' + side);
      const hand = get('hand' + suffix), arm = get('arm_' + side);
      assert.ok(Math.abs(foot.x - rest.x) < .01 && Math.abs(foot.y - rest.y - .065) < .01);
      assert.ok(Math.abs(hand.x - arm.x) < .01 && Math.abs(hand.y - arm.y - .022) < .01);
    }
    disposeCozyPerson(rig);
  }
});

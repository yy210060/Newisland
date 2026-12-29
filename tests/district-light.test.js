import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, DirectionalLight, Group, HemisphereLight, ShaderLib, Vector3 } from 'three';
import { atmosphere, applySunlight } from '../src/atmosphere.js';
import { skyState } from '../src/sky-clock.js';
import { materialFor } from '../src/materials.js';
import { nightBatch, windowSchedule } from '../src/night-lighting.js';
import { districtLamp } from '../src/district-light.js';
import { memorialId } from '../src/memorial.js';

test('one glazing program follows the sky from bright weather into overcast dusk and night', () => {
  const glass = materialFor('glass'), version = glass.version;
  const shader = { ...ShaderLib.standard, uniforms: {} };
  glass.onBeforeCompile(shader);
  const { windowHorizon, windowZenith } = shader.uniforms;
  const sun = new DirectionalLight(), hemi = new HemisphereLight();
  const skies = new Set();
  for (const [time, cloud] of [['12:00', 4], ['17:13', 89], ['22:35', 10]]) {
    const state = skyState(Date.parse('2026-12-21T' + time + ':00+08:00'), {cloud});
    const air = atmosphere(state,{cloud});
    applySunlight(air,new Vector3(.33,.8,.6),hemi,sun);
    assert.ok(windowHorizon.value.equals(air.horizon));
    assert.ok(windowZenith.value.equals(air.zenith));
    skies.add(windowHorizon.value.getHex());
    assert.equal(glass.version,version);
  }
  assert.equal(skies.size,3);
});

function block(area) {
  const district = new Group(), building = new Group();
  district.userData.area = area;
  district.add(building);
  const lamps = nightBatch([0,1,2].map(x => ({x,y:1,z:0,w:.4,h:.54,d:.017,paint:'#ffddae'})));
  building.add(lamps);
  lamps.userData.windowPanes = [0,1];
  const schedule = windowSchedule(district);
  schedule(0);
  return lamps;
}

test('district light temperatures carry through to panes but leave utility lamps and memorial intact', () => {
  const care = block('care-island'), village = block('red-tile-village');
  const archive = block(memorialId);
  assert.ok(districtLamp('care-island').b > districtLamp('red-tile-village').b);
  const read = (mesh,i) => {
    const c = new Color();
    mesh.getColorAt(i,c);
    return c;
  };
  assert.ok(read(care,0).b > read(village,0).b);
  assert.equal(care.material, village.material);
  assert.equal(archive.geometry.getAttribute('paneLamp'),undefined);
  assert.notEqual(archive.material, care.material);
  const lamp = care.geometry.getAttribute('paneLamp');
  assert.ok(lamp.getX(0)>0 && lamp.getX(1)>0 && lamp.getX(0)!==lamp.getX(1));
  assert.equal(lamp.getX(2),0);
  for (const batch of [care,village,archive]) assert.equal(read(batch,2).getHex(),0xffddae);
});

test('private home glow and silhouettes share a single batch without dimming porch lights twice', () => {
  const district = new Group();
  district.userData.area = 'housing-services-island';
  district.userData.exterior = 'house';
  const windows = nightBatch([0,1].map(x => ({x,y:1,z:0,w:.4,h:.54,d:.017})));
  windows.userData.windowPanes = [0];
  windows.userData.units = [1,1];
  district.add(windows);
  const schedule = windowSchedule(district,[{id:'owner',home:'house',floor:0,room:1}]);
  schedule(45,()=> 'read');
  assert.equal(district.children.length,1);
  const { paneLamp, awake } = windows.geometry.attributes;
  assert.equal(awake.getX(0),1);
  assert.ok(paneLamp.getX(0)>0);
  assert.equal(paneLamp.getX(1),0);
  assert.equal(awake.getX(1),0);
  const shader = {...ShaderLib.basic,uniforms:{}};
  windows.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/paneLamp/);
  assert.match(shader.fragmentShader,/paneLight/);
  assert.match(shader.fragmentShader,/silhouette/);
  schedule(45,()=> 'sleep');
  assert.equal(awake.getX(0),0);
});

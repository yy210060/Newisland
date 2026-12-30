import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,MeshBasicMaterial,PlaneGeometry,ShaderLib,Vector3} from 'three';
import {fitSignLight,signFitting,signLevel,addSignReflections} from '../src/sign-light.js';
import {makeStreetLights} from '../src/street-lights.js';
import {materialFor} from '../src/materials.js';
import {exposure} from '../src/photo-light.js';
import {skyState} from '../src/sky-clock.js';
import {atmosphere} from '../src/atmosphere.js';

const noon=Date.parse('2026-12-25T12:00:00+08:00');
const late=Date.parse('2026-12-25T23:58:00+08:00');
const early=Date.parse('2026-12-25T18:40:00+08:00');

function plaque(name,model,faces){
  const screen=new Mesh(new PlaneGeometry(1.4,.24),new MeshBasicMaterial());
  fitSignLight(screen,name,model,1.4,faces);
  return screen;
}
function shader(material,lib){
  const program={...lib,uniforms:{}};
  material.onBeforeCompile(program);
  return program;
}

test('signs retain their own optics and district time, including the night shift and quiet memorial',()=>{
  const teal=signFitting('Community hospital','hospital');
  const school=signFitting('共學學校','school');
  const cinema=signFitting('昇平戲院');
  const tea=signFitting('阿妹茶樓');
  assert.equal(new Set([teal,school,cinema,tea].map(f=>f.mode)).size,4);
  assert.ok(teal.spill.g>teal.spill.r && tea.spill.r>tea.spill.g);
  assert.equal(signLevel(teal,1,1),1);
  assert.equal(signLevel(school,1,0),0);
  assert.ok(signLevel(school,19,1)<signLevel(school,17,1));
  assert.ok(signLevel(tea,23,1)<signLevel(tea,19,1));
  assert.ok(signLevel(cinema,22,1)>signLevel(tea,23,1));
  assert.equal(signFitting('紀念庭院').power,0);
  const home=signFitting('福木宅','village-home');
  assert.ok(signLevel(home,22.18,1,.02)<signLevel(home,22.18,1,.96));
});

test('walk-in front is registered, oriented at its physical door and removed without trailing light',()=>{
  const map=new Group(),house=new Group(),door=plaque('福木宅','village-home');
  house.add(door);
  house.position.set(-40,1.6,25);house.rotation.y=Math.PI/2;
  door.position.set(0,1.7,2);
  door.userData.walkSign=true;
  const target=new Vector3(-37,1.6,25);
  const {group,focus,signs}=makeStreetLights([],[],map);
  const light=group.children.find(o=>o.isSpotLight);
  const frame=(when,dark,close=true,inside=false)=>{
    signs(target,dark,when,close,inside);
    focus(target,dark>.5,close,true);
    assert.ok(group.children.filter(o=>o.visible&&o.isLight).length<=4);
  };
  const sign=shader(door.material,ShaderLib.basic);
  assert.match(sign.fragmentShader,/signCue/);
  const wash=shader(materialFor('timber'),ShaderLib.standard);
  const {shopLamp,shopPanel,shopAxis}=wash.uniforms;
  assert.match(wash.fragmentShader,/depth > -shopAxis.z/);
  assert.match(wash.vertexShader,/instanceTiling/);
  frame(early,1);
  assert.equal(shopLamp.value.w,0);
  map.add(house);
  frame(early,1);
  assert.equal(shopPanel.value.x,-38);
  assert.ok(shopAxis.value.x>.99 && Math.abs(shopAxis.value.y)<.001);
  assert.ok(shopLamp.value.w>0 && light.visible && light.intensity>0);
  assert.ok(light.position.x>shopPanel.value.x && light.target.position.y<light.position.y);
  const angle=light.target.position.clone().sub(light.position);
  const head=new Vector3(-37,2.75,25).sub(light.position);
  assert.ok(angle.angleTo(head)<light.angle,'person in the doorway receives light');
  const behind=new Vector3(-39,2.4,25).sub(light.position);
  assert.ok(angle.angleTo(behind)>light.angle,'person behind the wall stays out of the cone');
  const open=light.intensity;
  frame(late,1);
  assert.ok(light.intensity>0 && light.intensity<open);
  frame(late,1,true,true);
  assert.equal(shopLamp.value.w,0);
  frame(noon,0);
  assert.equal(sign.uniforms.signCue.value.y,0);
  assert.ok(!light.visible);
  frame(late,1,false);
  assert.equal(shopLamp.value.w,0);
  assert.ok(group.children.every(o=>!o.isLight||!o.visible));
  house.visible=false;
  frame(early,1);
  assert.equal(shopLamp.value.w,0);
  house.visible=true;
  frame(early,1);
  assert.ok(shopLamp.value.w>0);
  house.removeFromParent();
  frame(early,1);
  assert.equal(shopLamp.value.w,0);
});

test('photo time, not the machine clock, drives the lettering and its wet street reflection',()=>{
  const board=plaque('夜市','market'), map=new Group();
  map.add(board);
  const street=makeStreetLights([],[],map);
  const face=shader(board.material,ShaderLib.basic);
  const pane=shader(materialFor('glass'),ShaderLib.standard);
  assert.match(pane.fragmentShader,/panePixel/);
  const pavement={fragmentShader:'reflectedSky += impact*sky;',uniforms:{}};
  addSignReflections(pavement);
  assert.match(pavement.fragmentShader,/wetRay.xz/);
  assert.ok(pavement.fragmentShader.includes('reflectedSky += impact*sky;'));
  assert.equal(pane.uniforms.shopLamp,pavement.uniforms.shopLamp);
  for(const time of ['night','noon','night']){
    const {timestamp,data}=exposure(noon,{},time,'rain');
    const state=skyState(timestamp,data);
    const {dark}=atmosphere(state,data);
    street.signs(new Vector3(0,1,1),dark,timestamp,true);
    assert.equal(face.uniforms.signCue.value.x>0,time==='night');
    assert.equal(pavement.uniforms.shopLamp.value.w>0,time==='night');
  }
});

test('multiplexed B1 faces light each stop separately on both sides of the road',()=>{
  const board=plaque('B1','transit',[[0,3,10,-1],[0,3,10,1],[0,3,40,-1],[0,3,40,1]]);
  const infrastructure=new Group();
  infrastructure.add(board);
  const street=makeStreetLights([],[],new Group(),infrastructure);
  const {shopPanel,shopAxis}=shader(materialFor('stone'),ShaderLib.standard).uniforms;
  for (const z of [10,40])for (const side of [-1,1]){
    street.signs(new Vector3(0,1,z+side*2),1,early,true);
    assert.equal(shopPanel.value.z,z);
    assert.equal(shopAxis.value.y,side);
  }
});

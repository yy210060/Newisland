import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {regularIslands,memorialIsland} from '../src/islands.js';
import {exhibitSites} from '../src/walk-exhibit-sites.js';
import {createWalkExhibits} from '../src/walk-exhibits.js';

const clear={sample:(x,z,y,area)=>({x,y,z,area})};
function point(site,side=0,front=1.45){
  const sin=Math.sin(site.heading),cos=Math.cos(site.heading);
  return {x:site.x+side*cos+front*sin,y:site.y,z:site.z-side*sin+front*cos};
}

function pose(stand){
  const visible=stand.children.filter(c=>c.visible);
  assert.equal(visible.length,1);
  const {geometry:g}=visible[0];
  assert.ok(g.attributes.position.count<=7500);
  assert.equal(g.groups.length,2);
  assert.equal(g.groups[0].count+g.groups[1].count,g.attributes.position.count);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  assert.ok(min.x>=-.575 && max.x<=.575 && min.z>=-.28 && max.z<=.28);
  assert.ok(min.y>=-.03 && max.y<=1.55);
  return g;
}

test('all 11 outdoor lessons change the 3D object in both languages and stay inside their surveyed footprint',()=>{
  assert.deepEqual(new Set(exhibitSites.map(s=>s.id)),new Set(regularIslands.map(s=>s.id)));
  for(const en of [false,true]){
    const landmarks=new Group(),display=createWalkExhibits(landmarks,clear,en);
    const stand=landmarks.getObjectByName('WalkExhibits');
    const messages=new Set();
    for(const site of exhibitSites){
      const p=point(site);
      display.update(p,site.id);
      assert.equal(stand.rotation.y,site.heading);
      assert.deepEqual(stand.position.toArray(),[site.x,site.y,site.z]);
      const before=pose(stand);
      const action=display.interaction(p,site.id);
      assert.equal(action.lesson,site.id);
      assert.equal(action.id,'exhibit-'+site.id);
      const changed=action.activate();
      const after=pose(stand);
      assert.notDeepEqual(before.attributes.position.array,after.attributes.position.array);
      assert.equal(action.activate(),'');
      const reverse=display.interaction(p,site.id);
      assert.notEqual(reverse.label,action.label);
      const restored=reverse.activate();
      assert.equal(before,pose(stand));
      for(const text of [action.label,reverse.label,changed,restored]){
        assert.equal(/\p{Script=Han}/u.test(text),!en);
        assert.ok(text.length>2);
      }
      messages.add(changed);
      messages.add(restored);
    }
    assert.equal(messages.size,22);
    display.update(memorialIsland,memorialIsland.id);
    assert.equal(stand.children.length,0);
    display.dispose();
  }
});

test('the pedestal blocks feet at its own level and only its unobstructed front is operable',()=>{
  const landmarks=new Group(),display=createWalkExhibits(landmarks,clear);
  const fenced=createWalkExhibits(new Group(),{sample:()=>null});
  for(const site of exhibitSites){
    const p=point(site);
    display.update(p,site.id);
    fenced.update(p,site.id);
    assert.equal(fenced.interaction(p,site.id),null);
    assert.equal(display.interaction(point(site,0,-1.4),site.id),null);
    assert.equal(display.interaction(point(site,0,2.5),site.id),null);
    assert.equal(display.interaction({...p,y:p.y+1.2},site.id),null);
    assert.equal(display.interaction(p,'plaza'),null);
    for(const [side,front,inside] of [[0,0,true],[.7,0,true],[0,.421,true],[.70,.40,false],[0,.5,false],[.8,0,false]]){
      const {x,y,z}=point(site,side,front);
      assert.equal(display.blocked(x,y,z,site.id),inside);
      assert.equal(display.blocked(x,y+2,z,site.id),false);
      assert.equal(display.blocked(x,y-2,z,site.id),false);
      assert.equal(display.blocked(x,y,z,'plaza'),false);
    }
  }
  display.dispose();
  fenced.dispose();
});

test('leaving releases both poses, returning retains the setting until the walk is closed',()=>{
  const site=exhibitSites[0],feet=point(site);
  const landmarks=new Group(),display=createWalkExhibits(landmarks,clear);
  display.update(feet,site.id);
  const stand=landmarks.children[0];
  const original=display.interaction(feet,site.id);
  original.activate();
  const next=display.interaction(feet,site.id);
  let released=0;
  for(const mesh of stand.children)mesh.geometry.addEventListener('dispose',()=>released++);
  display.update(null);
  assert.equal(released,2);
  assert.equal(next.activate(),'');
  assert.equal(display.interaction(feet,site.id),null);
  display.update(feet,site.id);
  assert.equal(display.interaction(feet,site.id).label,next.label);
  display.dispose();
  display.update(feet,site.id);
  assert.equal(landmarks.children.length,0);
  assert.equal(display.blocked(site.x,site.y,site.z,site.id),false);
});

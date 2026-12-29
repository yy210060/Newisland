import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {fieldTrip} from '../src/field-trip.js';
import {cityLenses} from '../src/city-lenses.js';
import {observationPlots} from '../src/city-observations.js';
import {cameraShot} from '../src/cinema-camera.js';
import {textArticle} from '../src/text-content.js';
import {makeTranslator} from '../src/translator.js';
import ui from '../src/english-ui.json' with {type:'json'};
import education from '../src/english-education.json' with {type:'json'};

test('street close-ups share the trail and cover each observation plot once',()=>{
  const modes=fieldTrip.map(stop=>stop.shot);
  assert.deepEqual(modes.slice(0,4),['street','close-seminar','close-interchange','bus']);
  assert.deepEqual(new Set(modes.slice(4)),new Set(Object.keys(observationPlots).map(id=>'close-'+id)));
  assert.equal(new Set(modes).size,14);
  assert.equal(modes.length,14);
  assert.deepEqual(new Set(modes.filter(m=>m.startsWith('close-'))),new Set(cityLenses.keys()));
  for(const stop of fieldTrip.slice(4))assert.equal(stop.shot,'close-'+stop.topic);
  assert.equal(fieldTrip.some(stop=>stop.topic==='transitional-justice'),false);
});

test('the camera is still across time, centres the actual exhibit and can turn without moving the eye',()=>{
  const camera=new PerspectiveCamera(),focus=new Vector3();
  for(const [mode,site] of cityLenses)for(const ratio of [.38,.58,.76,1.5,2.32]){
    cameraShot(mode,0,ratio,null,camera,focus);
    assert.ok(focus.distanceTo(site.center)<1e-6,mode);
    const orig=camera.position.clone(),direction=focus.clone();
    const point=focus.clone().project(camera);
    assert.ok(Math.hypot(point.x,point.y)<1e-6 && Math.abs(point.z)<1,mode);
    cameraShot(mode,123,ratio,null,camera,focus);
    assert.ok(focus.equals(direction)&&orig.equals(camera.position),mode);
    cameraShot(mode,124,ratio,null,camera,focus,90);
    assert.ok(!focus.equals(direction)&&orig.equals(camera.position),mode);
    assert.ok(camera.position.y>2 && camera.near>0 && camera.fov<100,mode);
  }
});

test('each prompt is keyboard selectable, translated, and links directly to its topic in the text edition',()=>{
  const html=textArticle(),t=makeTranslator({...ui,...education});
  const section=html.split('<section id="text-trip"')[1].split('</section>')[0];
  const items=section.split('<li>').slice(1);
  assert.equal(items.length,fieldTrip.length);
  for(const [i,{title,note,topic}] of fieldTrip.entries()){
    for(const text of [title,note]){
      assert.ok(items[i].includes('tabindex="0" data-text-block>'+text),text);
      assert.doesNotMatch(t(text),/\p{Script=Han}/u);
    }
    assert.ok(items[i].includes('href="#text-'+topic+'"'));
    assert.ok(html.includes('<section id="text-'+topic+'"'));
  }
});

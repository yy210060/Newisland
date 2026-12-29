import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera, Vector3} from 'three';
import {cameraShot} from '../src/cinema-camera.js';
import {bearing,inclination} from '../src/view-turn.js';

test('continuous turns across the seam and a safe vertical limit',()=>{
  assert.equal(bearing(179+4),-177);
  assert.equal(bearing(-179-4),177);
  assert.equal(bearing(360*30+1),1);
  assert.equal(inclination(86),65);
  assert.equal(inclination(-111),-65);
});
test('every scenic lens looks behind its eye and returns to its exact heading after two turns',()=>{
  const camera=new PerspectiveCamera(),focus=new Vector3();
  for(const mode of ['aerial','street','sunset','qixing','shamao','hehuan','tashan','yanbaru','lookout','cloudbank','sunrise']){
    const point=(yaw,pitch=0)=>{
      cameraShot(mode,4,.52,null,camera,focus,yaw,undefined,pitch);
      return camera.getWorldDirection(new Vector3());
    };
    const forward=point(0),eye=camera.position.clone();
    const opposite=point(-180);
    assert.ok(Math.hypot(forward.x+opposite.x,forward.z+opposite.z)<1e-6,mode);
    assert.ok(point(720).distanceTo(forward)<1e-6);
    assert.ok(point(179.9).distanceTo(point(-179.9))<.004);
    assert.ok(point(90,60).y>point(90,-60).y);
    assert.ok(camera.position.equals(eye));
  }
});

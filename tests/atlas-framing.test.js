import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { atlasDirection, overviewFrame, mapOffset, mapTarget } from '../src/map-view.js';
import { coastOutline } from '../src/terrain-shape.js';
import { mainMapIslands, dailyIslands } from '../src/islands.js';
import { observatory } from '../src/observatory-site.js';

const coast = [...mainMapIslands, ...dailyIslands, observatory].flatMap(coastOutline);
function extent(direction, view) {
  const back = direction.clone().normalize();
  const {half, centerX, centerY} = overviewFrame(coast, back, view);
  const right = new Vector3(back.z, 0, -back.x).normalize(), up = back.clone().cross(right);
  const scale = view.height / (2 * half);
  let min = Infinity, max = -Infinity, low = Infinity, high = -Infinity;
  for (const p of coast) {
    const rel = p.clone().sub(mapTarget);
    const x = view.width/2 + scale * (rel.dot(right)-centerX);
    const y = view.height/2 - scale * (rel.dot(up)-centerY);
    assert.ok(x >= 10 && x <= view.width - 10 && y >= view.top-.001 && y <= view.height-view.bottom+.001);
    min = Math.min(x,min); max = Math.max(x,max);
    low = Math.min(y,low); high = Math.max(y,high);
  }
  return (max-min)*(high-low);
}
test('responsive bearings give the coast more space without losing any shoreline to the HUD',()=>{
  for(const [width,height,top,bottom] of [[390,844,160,64],[386,641,150,60],[320,568,120,106],[844,390,100,60],[1040,600,155,65]]) {
    const view = {width,height,top,bottom};
    const direction = atlasDirection(width/height);
    assert.ok(Math.abs(direction.length()-mapOffset.length())<1e-8);
    const gain=extent(direction,view)/extent(mapOffset,view);
    assert.ok(gain>1.10, width+' gain '+gain);
  }
});

test('the orbit crosses the short seam, never cuts through the target and takes its last metres slowly',async()=>{
  const {mapApproach}=await import('../src/map-view.js');
  const offset=degrees=>new Vector3().setFromSphericalCoords(152,.88,degrees*Math.PI/180);
  const camera={position:new Vector3()};
  for(const [a,b] of [[1,10],[10,1],[2,2],[1,1.00005]]){
    const path=mapApproach(offset(179),offset(-179),a,b);
    let last=-1;
    for(let i=0;i<=100;i++){
      const t=path.sample(i/100,camera);
      assert.ok(t>=last && t<=1);
      assert.ok(Math.abs(camera.position.length()-152)<1e-6 && camera.position.z< -116);
      if(i===50 && b/a>3)assert.ok(t>.7);
      if(i===50 && a/b>3)assert.ok(t<.3);
      last=t;
    }
    assert.equal(camera.zoom,b);
    assert.equal(last,1);
    assert.ok(camera.position.distanceTo(offset(-179))<1e-9);
  }
});

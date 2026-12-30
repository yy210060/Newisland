import assert from 'node:assert/strict';
import test from 'node:test';
import {Color,Raycaster,Vector3} from 'three';
import {terraceArt} from '../src/terrace-art.js';
import {terraces,entranceLine,treadHeight,turnWidth} from '../src/terraces.js';

for (const [id,t] of Object.entries(terraces)) {
  test(id+' has supported stair treads and space for both wheels at switchbacks',()=>{
    const mesh=terraceArt(t);
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
    function check(x,y,z,epsilon=.013) {
      ray.ray.origin.set(x,y+1,z);
      const hit=ray.intersectObject(mesh)[0];
      assert.ok(hit && Math.abs(hit.point.y-y)<epsilon,JSON.stringify({id,x,y,z,surface:hit?.point.y}));
    }
    const step=(t.bottom-.32-t.top)/t.steps;
    for(let i=0;i<t.steps;i++) {
      const z=t.top+step*(i+.5);
      for(const offset of [-.26,.26]) check(t.x+offset,treadHeight(t,z),z);
    }
    // Atlas wheelchair extends .293 either side of the origin and .307 in
    // front. Sweep its sides along both runs and its full radius through turns.
    const ramp=entranceLine(t,true);
    for(let i=1;i<ramp.length;i++) {
      const [x,y,z]=ramp[i], [a,b,c]=ramp[i-1];
      for(const side of [-.30,.30]) for(const f of [.05,.5,.95]) {
        check(a+(x-a)*f+(x===a?side:0),b+(y-b)*f,c+(z-c)*f+(z===c?side:0));
      }
    }
    for(const index of [1,4,5,8,9]) {
      const [x,y,z]=ramp[index];
      for(let i=0;i<16;i++){
        const angle=Math.PI*i/8;
        check(x+Math.cos(angle)*.425,y,z+Math.sin(angle)*.425,.022);
      }
    }
    mesh.geometry.dispose();
  });
}

test('landing pavers and drainage ribs follow each grade, with clear space at the outer railing',()=>{
  const styles=new Set();
  for(const [id,t] of Object.entries(terraces)){
    const mesh=terraceArt(t), y=entranceLine(t,true)[4][1];
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
    const surface=(x,z)=>{
      ray.ray.origin.set(x,y+1,z);
      const hit=ray.intersectObject(mesh)[0];
      assert.ok(hit,'missing paving at '+[id,x,z]);
      return hit;
    };
    const palette=new Set();
    // Sweep the full line between the turns, including the outside radius.
    for(let i=0;i<=19;i++)for(const dx of [.10,.27,.52,.77,.945,turnWidth-.14]){
      const p=surface(t.last+dx,t.runZ+t.gap*i/19);
      assert.ok(Math.abs(p.point.y-y)<.009,'screen obstructs '+id);
      palette.add(new Color().fromBufferAttribute(mesh.geometry.attributes.color,p.face.a).getHex());
    }
    styles.add([...palette].sort().join('/'));
    const length=t.last-t.first, z=t.runZ+1.5*t.gap-.127;
    const low=entranceLine(t,true)[7][1]+.005;
    let ribs=0,slots=0;
    for(let i=0;i<80;i++){
      const u=(i+.5)*(length-.24)/80;
      const level=surface(t.last-u,z).point.y;
      const height=level-(y-(y-low)*u/length);
      assert.ok(height>.003 && height<.009,'drain slope at '+id);
      if(height>.006)ribs++;
      else slots++;
    }
    assert.ok(ribs>22 && slots>22,id);
    mesh.geometry.dispose();
  }
  assert.equal(styles.size,Object.keys(terraces).length);
});

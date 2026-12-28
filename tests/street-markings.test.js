import assert from 'node:assert/strict';
import test from 'node:test';
import { Color } from 'three';
import { groundById } from '../src/islands.js';
import { busStops, roadPosition } from '../src/okinawa.js';
import { streetLayout } from '../src/street-layout.js';
import { streetCastings } from '../src/street-castings.js';
import { crossingSites, roadPaint } from '../src/street-markings.js';
import { buildKerbs, kerbBlocks, promenade } from '../src/promenade.js';

test('zebra bars only mark full Tideport crossings and bend markers clear both shuttle stops',()=>{
  const route=streetLayout(groundById.get('okinawa'));
  const sites=crossingSites(route);
  assert.equal(sites.length,2);
  assert.ok(sites.every(site=>site.span<route.vehicle.width && site.width<=route.walks[0].width));
  const stops=busStops.map(([turn])=>roadPosition(turn));
  const draw=roadPaint(route.vehicle,sites,stops);
  const bends=[];
  let x,z,bars=0;
  draw({
    save(){},restore(){},rotate(){},
    translate(a,b){x=a;z=b;},
    fillRect(a,b,w){
      if (w<.3) bends.push([x,z]);
      else if(this.globalCompositeOperation==='source-over') bars++;
    }
  });
  assert.equal(bars,10);
  assert.ok(bends.length>=3);
  for(const [x,z] of bends)for(const stop of stops)assert.ok(Math.hypot(stop.x-x,stop.z-z)>2.65);
  assert.equal(crossingSites(streetLayout(groundById.get('civic-services-island'))).length,0);
});

test('corner lenses and district ironwork share the existing walkway and skip the memorial',()=>{
  const lens=new Color('#fbd992');
  for(const id of ['soochow','learning-island','transitional-justice']){
    const island=groundById.get(id);
    const stones=buildKerbs(island,kerbBlocks(island,promenade(island)),'#b4a883');
    const lids=streetCastings(island).filter(c=>c.w>0);
    const {position,color}=stones.geometry.attributes;
    let markers=0;
    for(let i=0;i<color.count;i++){
      if(Math.abs(lens.r-color.getX(i))+Math.abs(lens.g-color.getY(i))+Math.abs(lens.b-color.getZ(i))>.00001)continue;
      assert.ok(position.getY(i)>1.81);
      markers++;
    }
    if(id==='transitional-justice'){
      assert.equal(markers,0);
      assert.equal(lids.length,0);
    }else{
      assert.ok(markers>0 && markers%8===0);
      assert.equal(new Set(lids.map(c=>c.z)).size,3);
    }
  }
});

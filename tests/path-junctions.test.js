import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgeLobbies, bridgeStreetEnds, lobbyApproach } from '../src/bridges.js';
import { groundById } from '../src/islands.js';
import { islandFootways } from '../src/routes.js';
import { buildKerbs, kerbBlocks, promenade } from '../src/promenade.js';
import { paintFootways } from '../src/path-junctions.js';
import { streetLayout } from '../src/street-layout.js';
import { terraces, entranceLine, terraceExit } from '../src/terraces.js';
import { schoolShell } from '../src/entrances.js';
import { placesById, buildingAccess } from '../src/places.js';

function sample(walks, side=401, extent=4) {
  const pixels = new Uint8Array(side*side*4);
  paintFootways(pixels,side,extent,walks);
  const cell = x => Math.floor((x/extent + 1)*side/2);
  return (x,z,channel=2) => pixels[(cell(z)*side+cell(x))*4+channel];
}

test('a T junction has a continuous inset, rounded shoulders and a straight far side', () => {
  const lane = (...lines) => ({width:1.3, lines});
  const main = [[-3,0],[3,0]], spur = [[0,3],[0,0]];
  for (const lines of [[main,spur],[spur,main],[main,spur,spur]]) {
    const mask = sample([lane(...lines)]);
    for (const side of [-1,1]) {
      assert.equal(mask(.73*side,.73,1),255);
      assert.equal(mask(.80*side,.80),255);
      assert.equal(mask(.94*side,.94),0);
      assert.equal(mask(.94*side,.94,3),255);
      assert.equal(mask(1.12*side,1.12,3),0);
    }
    assert.equal(mask(0,-.72),0);
    assert.equal(mask(2,.72),0);
  }
  const parallel = sample([lane(main, [[-3,1.72],[3,1.72]])]);
  assert.equal(parallel(0,.86,3),0);
});

test('resident paths stay inside the finished walk and the port approach joins the village bridge', () => {
  for (const g of groundById.values()) {
    if (g.biome === 'beach') continue;
    const {walks} = promenade(g);
    const mask = sample(walks,g.radius>20?768:512,1.34*g.radius*Math.max(1,g.along));
    const harbor = g.biome === 'okinawa';
    const base = harbor && bridgeStreetEnds(g)[0].line[0];
    if (harbor) {
      const {vehicle}=streetLayout(g);
      const entry=walks.find(w=>w.taper).lines[0][0];
      assert.ok(walks.some(w=>w.lines.some(([a,b]) => vehicle.line.includes(a) &&
        Math.hypot(entry[0]-b[0],entry[1]-b[1]) < .001)));
    }
    let checked = 0;
    for (const [a,b] of islandFootways(g.id)) {
      if (harbor && Math.hypot(b.x-g.x-base[0],b.z-g.z-base[1])>.001) continue;
      for (let step=0; step<=20; step++) {
        const {x,z} = a.clone().lerp(b,step/20);
        assert.equal(mask(x-g.x,z-g.z,1),255,g.id);
      }
      checked++;
    }
    assert.ok(checked>0,g.id);
  }
});

test('the school path joins the shared landing at full width and both routes reach the raised doorway',()=>{
  const school=placesById.get('school'), g=groundById.get(school.island);
  const t=terraces.school, [,cz,,depth]=schoolShell(school);
  const door=buildingAccess(school).door;
  assert.ok(door[2] >= cz+depth/2 && door[2] < cz+depth/2+.35);
  const [[x,z],[turn]]=terraceExit(t);
  const mask=sample(promenade(g).walks,512,1.34*g.radius*Math.max(1,g.along));
  for (let i=0;i<=20;i++) {
    for(const offset of [-.5,0,.5]) assert.equal(mask(x+(turn-x)*i/20,z+offset),255);
  }
  for (const ramp of [false,true]) {
    const path=entranceLine(t,ramp);
    assert.deepEqual(path[0],door);
    assert.deepEqual(path.at(-1),[x,door[1]-t.rise,z]);
  }
});

test('every lift entry expands smoothly and is full width at the sill', () => {
  for (const [id,{base,axis}] of bridgeLobbies) {
    const g=groundById.get(id);
    const entry=streetLayout(g).walks.find(w=>w.taper);
    const [[ax,az], [bx,bz]]=entry.lines[0];
    assert.ok(Math.hypot(ax+g.x-base.x+lobbyApproach*axis.x,az+g.z-base.z+lobbyApproach*axis.z)<1e-6);
    const mask=sample([{...entry,lines:[[[0,0],[Math.hypot(bx-ax,bz-az),0]]]}]);
    assert.equal(mask(0,.70),0);
    assert.equal(mask(entry.taper/2,.79),255);
    assert.equal(mask(entry.taper/2,.88),0);
    assert.equal(mask(entry.taper,entry.width/2-.04),255);
    assert.equal(mask(entry.taper,entry.width/2+.04),0);
  }
});

test('open kerb ends descend to the walk while the rest of each run stays raised', () => {
  for (const g of groundById.values()) {
    const blocks = kerbBlocks(g,promenade(g));
    if (!blocks.length) continue;
    const {geometry}=buildKerbs(g,blocks,'#edcf93');
    const attr=geometry.attributes.position;
    const tips = blocks.flatMap(([a,b]) => [a,b]).filter(([x,z]) =>
      blocks.filter(([a,b]) => [a,b].some(p => Math.hypot(x-p[0],z-p[1]) < .001)).length === 1);
    let lowVertices = 0;
    for (let i=0; i<attr.count; i++) {
      const y=attr.getY(i);
      if (y<=1.66 || y>=1.68) continue;
      lowVertices++;
      const x=attr.getX(i),z=attr.getZ(i);
      assert.ok(tips.some(p=>Math.hypot(p[0]-x,p[1]-z)<.24),g.id);
    }
    assert.ok(tips.length && lowVertices >= tips.length*2,g.id);
    geometry.dispose();
  }
});

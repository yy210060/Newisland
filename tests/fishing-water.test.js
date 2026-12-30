import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Mesh,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {groundById,ranges} from '../src/islands.js';
import {makeTerrain,shore} from '../src/terrain.js';
import {beachShore} from '../src/beach.js';
import {seaLevel} from '../src/ocean.js';
import {makeLandmarks} from '../src/models.js';
import {harborWharf} from '../src/harbor-wharf.js';
import {makeBridges} from '../src/bridges.js';
import {createTransit} from '../src/transport.js';
import {district} from '../src/play/district.js';
import {duckLap} from '../src/duck-schedule.js';
import {duckPosition} from '../src/plaza-ferry.js';
import {ferryCurve,sailLoop} from '../src/inshore-lanes.js';
import {seaLanes} from '../src/offshore.js';
import {fishingSites} from '../src/fishing-sites.js';
import {createFishingMarkers} from '../src/fishing-markers.js';
import {createWalkAvatar} from '../src/walk-avatar.js';
import {shoreCast} from '../src/shore-cast.js';
import {fishingWater} from '../src/fishing-water.js';

function point(site,distance,side,y){
  const sin=Math.sin(site.heading),cos=Math.cos(site.heading);
  return new Vector3(site.x+sin*distance+cos*side,y,site.z-cos*distance+sin*side);
}

// Sample the drift envelope across the entire retrieval, including both ends.
function eachFloat(site,check){
  const {distance,side,near}=fishingWater(site);
  assert.ok(distance>near&&near>0,site.id);
  for(let i=0;i<=8;i++)for(const drift of [-.25,0,.25]){
    check(point(site,near+(distance-near)*i/8,side+drift,seaLevel+.08));
  }
}

function banksAt(site){
  return [...groundById.values(),...ranges].filter(g=>Math.hypot(g.x-site.x,g.z-site.z)<g.radius*1.3+22);
}

test('all fishing floats stay outside banks, decorative buoys and shipping routes',t=>{
  const root=new Group(),markers=createFishingMarkers(root),boats=[];
  t.after(()=>markers.dispose());
  for(let i=0;i<=300;i++){
    const sail=new Vector3(),duck=new Vector3();
    sailLoop(i/300*Math.PI*2,sail);
    duckPosition(i/300*duckLap/2,duck,new Vector3());
    boats.push(sail,duck,ferryCurve.getPointAt(i/300));
  }
  for(const site of fishingSites){
    markers.update(site,site.area);
    const marker=root.getObjectByName('fishing-buoy').position;
    const banks=banksAt(site);
    eachFloat(site,p=>{
      assert.ok(Math.hypot(p.x-marker.x,p.z-marker.z)>1,site.id+' buoy');
      assert.ok(boats.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>2.1),site.id+' inshore traffic');
      assert.ok(seaLanes.every(l=>Math.abs(l.z-p.z)>3),site.id+' shipping lane');
      for(const g of banks){
        const x=p.x-g.x,z=(p.z-g.z)/g.along;
        let radius=shore(Math.atan2(z,x),g.radius,g.seed)*1.075;
        if(g.biome==='beach')radius=beachShore(radius,x,1.075);
        assert.ok(Math.hypot(x,z)>radius+.12,site.id+' near '+g.id);
      }
    });
  }
});

test('rod tip and shoulder camera have clear paths to the float over piers, boardwalks and terrain',()=>{
  const landmarks=makeLandmarks(()=>{},[]),wharf=harborWharf().group;
  // Decorative wharf meshes are excluded from picking in the game.
  wharf.traverse(m=>{if(m.isMesh)m.raycast=Mesh.prototype.raycast;});
  const fixed=[wharf,makeBridges().group,createTransit(()=>{}).infrastructure,district(new Group()).root];
  function visible(m){
    return m.visible&&!m.userData.nightLight&&(!m.parent||visible(m.parent));
  }
  for(const site of fishingSites){
    const objects=[...fixed,...banksAt(site).map(makeTerrain),...landmarks.children.filter(n=>n.userData.area===site.area)];
    objects.forEach(o=>o.updateMatrixWorld(true));
    const avatar=createWalkAvatar(null,()=>{});
    const cast=shoreCast(new Group(),{avatar,feet:new Vector3(site.x,site.y,site.z)},site);
    cast.update({phase:'waiting',load:0,reach:100,elapsed:0},null,0,true);
    const tip=avatar.rodTip(new Vector3());
    const cameras=[['portrait',.46],['landscape',1.6],['zoom',.46]].map(([name,aspect])=>{
      const view=new PerspectiveCamera();
      cast.aim(view,new Vector3(),aspect,name==='zoom');
      view.updateMatrixWorld();
      return [name,view.position,view];
    });
    cast.dispose();
    avatar.dispose();
    eachFloat(site,p=>{
      for(const [name,from,view] of [['rod',tip],...cameras,['surface',new Vector3(p.x,5,p.z)]]){
        if(view){
          const ndc=p.clone().project(view);
          assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1,site.id+' outside '+name+' view');
        }
        const ray=new Raycaster(from,p.clone().sub(from).normalize(),0,from.distanceTo(p));
        const hit=ray.intersectObjects(objects,true).find(h=>visible(h.object));
        assert.ok(!hit,site.id+' '+name+' blocked at '+hit?.point.toArray());
      }
    });
  }
});

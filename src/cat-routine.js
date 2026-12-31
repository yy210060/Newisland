import {MathUtils,Vector3} from 'three';
import {groundById} from './islands.js';
import {walkLoop} from './routes.js';
import {scenicShuttle} from './sky-shuttle.js';

import {gardenDistrict as district} from './pet-home.js';
const smooth=(t,a,b)=>MathUtils.smoothstep(t,a,b);
const blend=(t,a,b)=>smooth(t,a,a+.48)*(1-smooth(t,b-.48,b));
const duration=44.8, floor=.064, cushion=.224;
let plot,route;
export function gardenLoop(){
  // Walk towards the east tea stand on the south campus promenade.
  return route??=walkLoop(district).slice().reverse();
}

export function verandaSite(){
  if(plot)return plot;
  const island=groundById.get(district);
  const x=island.x+4.65,z=island.z+14.45;
  const loop=gardenLoop();
  let distance=0;
  // Connect the house to the south walk without changing the public loop.
  for(let i=1;i<loop.length;i++){
    const a=loop[i-1],b=loop[i],length=a.distanceTo(b);
    if(a.x<=x&&b.x>x&&a.z<z&&b.z<z&&a.z>island.z&&b.z>island.z){
      const u=(x-a.x)/(b.x-a.x);
      const gate=new Vector3().lerpVectors(a,b,u);
      return plot={center:new Vector3(x,gate.y,z),entry:gate.z-z,distance:distance+length*u,
        bearing:Math.atan2(b.x-a.x,b.z-a.z)};
    }
    distance+=length;
  }
  throw new Error('Garden walk has no campus entrance');
}

export function verandaBlocks(x,y,z,area){
  if(area!==district)return false;
  const p=verandaSite().center;
  const dx=x-p.x,dz=z-p.z;
  return Math.abs(y-p.y)<1.85 && dz<2.10 && dx<1.31 &&
    ((dx>-1.31 && dz>-1.02) || (dx>-2.345 && dz>.24));
}

export function byBowl(point,area){
  if(area!==district)return false;
  const p=verandaSite().center;
  return Math.abs(point.y-p.y)<.3 && point.z<p.z-.72 &&
    Math.hypot(point.x-p.x-.68,point.z-p.z+.59)<2.04;
}

// Turn in place before drinking, step onto the cushion, then use the same
// unobstructed aisle on the way back. Phase times refer to this visit only.
export function sampleVeranda(t,point,action){
  const {entry,bearing}=verandaSite();
  // Visit the fabric fish on the rug, turn there, then cross the bed
  // again to reach the same clear aisle by the open door.
  const play=smooth(t,29.55,31.55)-smooth(t,35.8,37.8);
  const depart=smooth(t,39.4,41.25),settle=smooth(t,6.2,7.98);
  const approach=smooth(t,.32,3.41)-smooth(t,41.25,44.34);
  const mat=settle-depart;
  const z=entry+(-.59-entry)*approach+.76*mat+.961*play;
  point.set(.234*approach-.539*mat+.298*play,
    floor*smooth(z,-1.24,-.90)+(cushion-floor)*smooth(mat,.12,.86)-.142*smooth(play,.39,.77),z);
  action.turn=bearing*(1-smooth(t,0,.48))
    +Math.PI/2*(smooth(t,3,3.76)-smooth(t,5.64,6.34))
    -.61*(smooth(t,5.98,6.49)-smooth(t,7.46,8.08))
    +.17*smooth(t,8,9.2)
    +.13*smooth(t,29.2,29.78)+Math.PI*smooth(t,34.51,35.87)
    +.35*smooth(t,38.52,39.63)-.65*smooth(t,40.85,41.54)
    +(bearing-Math.PI)*smooth(t,44.15,44.78);
  action.play=blend(t,31.66,34.53);
  action.drink=blend(t,3.71,5.67);
  action.kneading=blend(t,8.29,11.32);
  action.groom=blend(t,11.42,14.75);
  action.doze=smooth(t,14.86,16.7)*(1-smooth(t,27.54,29.2));
  action.pivot=Math.sin(t*16)*Math.max(blend(t,2.93,3.9),blend(t,34.45,35.94));
  action.name='veranda';
  action.elapsed=t;
  action.duration=duration;
  action.paw=-1;
  action.tempo=.96;
  return point;
}

export function verandaVisit(){
  const site=verandaSite();
  return {distance:site.distance,duration,center:site.center,
    sample(action,point){
      sampleVeranda(action.elapsed,point,action);
      point.add(site.center);
    }};
}

// Keep the detailed model and its geometry out of the initial panorama.
export function gardenDisplay(parent,invalidate,cottage){
  const {center}=verandaSite();
  let model,loading=false,refill=false;
  const showShuttle=scenicShuttle(parent),rides=[];
  const walker=new Vector3();
  return {
    refill(){refill=true;invalidate();},
    frame(eye,target,close,seconds,still,night,pet,temp){
      if(pet?.care?.scenic || rides.length){
        rides.length=0;
        if(pet?.care?.scenic)rides.push(pet.care.scenic);
        showShuttle(rides,false);
      }
      const range=model?.visible?36:34;
      // The same non-interactive rig travels across the bridges. Keep it
      // in range of the observer even when the cottage is out of sight.
      const away=pet?.care?.away;
      const near=close&&(center.distanceToSquared(target)<range*range ||
        (away && walker.copy(center).add(away).distanceToSquared(target)<range*range));
      if(cottage)cottage.visible=!near||!model;
      if(!near){
        if(model)model.visible=false;
        refill=false;
        return;
      }
      if(!model){
        if(!loading){
          loading=true;
          import('./cat-veranda.js').then(({createVeranda})=>{
            model=createVeranda();
            model.position.copy(center);
            model.visible=false;
            parent.add(model);
            invalidate();
          }).catch(error=>console.warn('Garden shelter unavailable',error));
        }
        return;
      }
      model.visible=true;
      model.userData.frame(eye);
      model.userData.update(seconds,still,night,pet?.activity,refill,temp,pet?.care);
      refill=false;
    }
  };
}

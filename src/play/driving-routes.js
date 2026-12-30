import {MathUtils,Vector3} from 'three';
import {stations} from '../rail-data.js';
import {railPoint,stationAccess} from '../rail-geometry.js';
import {forestRailCurve} from '../forest-rail.js';
import {ranges} from '../islands.js';
import {legs} from '../west-bay.js';
import {westNames} from '../west-bay-service.js';
import {shuttleRoadPoint,shopStop} from '../okinawa.js';
import {deckPoint,bridgeHeads} from '../scooter-bridge.js';
import {walkLoop} from '../routes.js';
import {duckPosition} from '../plaza-ferry.js';
import {duckWait,duckLeg} from '../duck-schedule.js';
import {ferryCurve} from '../inshore-lanes.js';
import {flightPosition} from '../flight.js';

const samples=(count,sample)=>Array.from({length:count+1},(_,i)=>sample(i/count));
const railNames=['Free Speech','Haven','Land Voices','Night Market','Childhood','Inclusion Park','Equality Garden','Harbour','Justice Court'];

// Convert the map's alignments to distance once per session. The timetable
// still advances on its own clock while a trainee operates this vehicle.
export function drivingRoute(id,en=false) {
  const text=(zh,eng)=>en?eng:zh;
  const path=[],distance=[],stops=[];
  let length=0,speed=4,lane=0,loop=false;
  function add(points,name,side=1){
    for(const p of points) {
      const d=path.length?path.at(-1).distanceTo(p):0;
      if(path.length&&d<1e-6)continue;
      length+=d;path.push(p);distance.push(length);
    }
    stops.push({name,at:length,side});
  }
  const tangent=new Vector3();
  switch(id){
    case 'rail':
      loop=true;speed=10;
      for(const [i,start] of stations.entries()) {
        const end=stations[(i+1)%stations.length];
        const {forward,platform,position}=stationAccess(end);
        const sign=Math.sign(platform.sub(position).dot(new Vector3(forward.z,0,-forward.x)));
        const arc=(end.turn-start.turn+1)%1;
        add(samples(Math.ceil(2048*arc),t=>railPoint(start.turn+t*arc)),text(end.name,railNames[(i+1)%stations.length]),sign);
      }
      break;
    case 'forest':{
      loop=true;speed=5.4;
      const island=ranges.find(i=>i.profile==='tashan'), curve=forestRailCurve(island);
      // Same survey reference as the level forest platform.
      const surveyed=curve.getSpacedPoints(500);
      const gap=p=>Math.hypot(p.x+.17,p.z-14.14);
      const start=surveyed.reduce((best,p,i)=>gap(p)<gap(surveyed[best])?i:best,0)/500;
      add(samples(640,t=>curve.getPointAt((start+t)%1).add(new Vector3(island.x,.184,island.z))),text('阿里山站','Alishan'),-1);
      break;
    }
    case 'bus':
      lane=.116;speed=6.4;
      legs.forEach((points,i)=>add(points,text(westNames[i+1],['West Bay','School','Ferris Wheel'][i]),i===0?-1:1));
      break;
    case 'bus2':
      lane=.12;speed=4.6;
      add(samples(384,t=>shuttleRoadPoint(t*shopStop,new Vector3())),text('海陶工坊','Pottery studio'),-1);
      break;
    case 'bike':
      loop=true;lane=.44;speed=3.4;
      add(walkLoop('soochow').map(p=>p.clone().setY(1.674)),text('學程環道','Campus loop'));
      break;
    case 'scooter':
      speed=5.8;lane=.19;
      add(samples(260,t=>deckPoint(MathUtils.lerp(bridgeHeads[0].z,bridgeHeads[1].z,t),-.46)),text('住宅停車區','Housing parking'));
      break;
    case 'duck':
      speed=5;lane=.21;
      add(samples(420,t=>{
        const p=new Vector3();duckPosition(duckWait+duckLeg*t,p,tangent);return p;
      }),text('想法廣場','Ideas Plaza'));
      break;
    case 'boat':
      speed=6.5;lane=.55;
      add(samples(448,t=>ferryCurve.getPointAt(t)),text('東岸南碼頭','South berth'));
      break;
    case 'flight':
      speed=11;lane=4;
      add(samples(720,t=>{
        const p=new Vector3();flightPosition(t,false,p,tangent);return p;
      }),text('潮港航空站','Tideport'));
      break;
    default:throw new Error('Unknown route '+id);
  }
  // Two-way terminal at West Bay. The far cab becomes the front one
  // only after all boarding has finished.
  function at(d,p){
    d=loop?MathUtils.euclideanModulo(d,length):MathUtils.clamp(d,0,length);
    let lo=0,hi=distance.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(distance[mid]<d)lo=mid;else hi=mid;
    }
    return p.lerpVectors(path[lo],path[hi],(d-distance[lo])/(distance[hi]-distance[lo]));
  }
  const behind=new Vector3(),ahead=new Vector3();
  function pose(d,p,dir,offset=0,stopIndex){
    const leg=id==='bus'?stopIndex??(d<stops[0].at?0:d<stops[1].at?1:2):-1;
    const reach=id==='bike'?.55:.22;
    let a=d-reach,b=d+reach;
    if(leg>=0){
      a=Math.max(leg?stops[leg-1].at:0,a);
      b=Math.min(stops[leg].at,b);
    }
    at(d,p);dir.copy(at(b,ahead)).sub(at(a,behind)).normalize();
    // +X in vehicle coordinates is the driver's left when facing +Z.
    p.x-=dir.z*offset;p.z+=dir.x*offset;
  }
  return {id,length,stops,speed,lane,loop,pose};
}

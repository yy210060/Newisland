import * as THREE from 'three';
import { footPath, pathDistance, walkPosition } from './routes.js';
import { deckPoint } from './scooter-bridge.js';
import { placesById } from './places.js';

const homes='housing-services-island', mall='mall-island';
const journeys=new Map();
function access(place,home){
  const path=footPath(place,home?homes+':14':mall+':0');
  if(!path.length)return [];
  const end=home?deckPoint(37,-1.94):deckPoint(-9,2.1);
  const gate=home?new THREE.Vector3(77.14,1.69,37):new THREE.Vector3(86.55,1.69,-9);
  return [...path,gate,end];
}
export function ridePlan(from,to,seconds) {
  const a=placesById.get(from)?.island,b=placesById.get(to)?.island;
  if(!((a===homes&&b===mall)||(a===mall&&b===homes)))return null;
  const key=from+'/'+to+'/'+seconds;
  if(journeys.has(key))return journeys.get(key);
  const lead=access(from,a===homes),exit=access(to,b===homes).reverse();
  if(!lead.length||!exit.length)return null;
  const direction=a===homes?-1:1;
  const riding=[];
  const lane=-direction*.46;
  for(let i=0;i<=360;i++){
    const z=direction===1?-8+i/8:36-i/8;
    const turn=THREE.MathUtils.smoothstep(Math.min(z+8,36-z),0,1.4);
    riding.push(deckPoint(z,lane*turn+(z<0?.58:-.58)*(1-turn)));
  }
  // Round the turns between the bay aisle and the through lane.
  function turn(bay,entry,sign){
    const tangent=entry.clone();
    tangent.z=bay.z;
    const path=new THREE.QuadraticBezierCurve3(bay,tangent,entry).getPoints(16);
    return sign===1?path.slice(0,-1):path.slice(0,-1).reverse();
  }
  riding.unshift(...turn(lead.at(-1),riding[0],1));
  riding.push(...turn(exit[0],riding.at(-1),-1));
  const length=pathDistance(riding),before=pathDistance(lead),after=pathDistance(exit);
  if((before+after)/2.4+length/4>seconds)return null;
  const speed=(before+after+length*.48)/seconds;
  const board=before/speed,park=seconds-after/speed;
  const plan={lead,exit,riding,length,seconds,board,park};
  journeys.set(key,plan);
  return plan;
}

export function ridePosition(plan,t,point,ahead) {
  if(t<plan.board) {
    walkPosition(plan.lead,t/plan.board,point);
    return false;
  }
  if(t>=plan.park) {
    walkPosition(plan.exit,(t-plan.park)/(plan.seconds-plan.park),point);
    return false;
  }
  const f=(t-plan.board)/(plan.park-plan.board);
  walkPosition(plan.riding,f,point);
  walkPosition(plan.riding,f+.12/plan.length,ahead);
  return true;
}

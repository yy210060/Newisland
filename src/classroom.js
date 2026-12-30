// Both the courtyard and the cutaway sample one timetable. Sample it from
// the island clock so the class can be entered at any point in a lesson.
import {cycle,blend,turn} from './activity-clock.js';
import {placesById,buildingAccess} from './places.js';
import {schoolSeating} from './seat-layout.js';
import {terraces,entranceLine,terraceBase} from './terraces.js';

const school=placesById.get('school');
const [cx,cz]=school.local, [width]=school.size;
const {door,lobby}=buildingAccess(school);
const {pupils}=schoolSeating(width);
const grade=lobby[1], crossZ=lobby[2]-.26;
const lane=width*.14, turnTime=.43;
const pi=Math.PI;

// From the west landing go around the end of the reserved cycle lane.
// A centre approach through the open long side avoids the basket supports.
// Desk, time at school door, path after the common corner, final orientation.
const children=[
  [4,197,[[-2.5,2.46],[-2.25,3.60]],1.65],
  [2,201.8,[[-5.92,2.46],[-5.76,3.55]],1.40],
  [3,200.2,[[-4.49,2.46],[-4.63,3.57]],-1.53],
  [1,198.6,[[-.34,2.46],[.06,3.53]],-1.57],
  [0,195.4,[[3.22,2.46],[3.22,3.42]],0]
];

function trip([desk,depart,points,face]) {
  const [sx,sz]=pupils[desk],x=cx+sx,z=cz+sz;
  const side=cx+(sx>0?lane:-lane);
  const nodes=[[x,grade,z-.025],[side,grade,z-.025],[side,grade,crossZ]];
  if(Math.abs(side-door[0])>.001)nodes.push([door[0],grade,crossZ]);
  const threshold=nodes.length;
  nodes.push(...entranceLine(terraces.school,false),[-6.19,terraceBase,-.72],
    [-6.99,terraceBase,.26],[-6.99,terraceBase,1.74],[-6.16,terraceBase,2.46],
    ...points.map(([px,pz])=>[px,terraceBase,pz]));
  const legs=[];
  let distance=0,clock=0;
  for(let i=1;i<nodes.length;i++){
    const [x,y,z]=nodes[i-1], [tx,ty,tz]=nodes[i];
    const dx=tx-x,dy=ty-y,dz=tz-z;
    const length=Math.hypot(dx,dy,dz);
    if(length<1e-6)continue;
    const speed=i<=threshold ? .79 : dy<0 ? .76 : 1.02;
    const duration=length/speed;
    legs.push({x,y,z,dx,dy,dz,length,distance,start:clock,duration,angle:Math.atan2(dx,dz)});
    distance+=length;
    clock+=duration;
  }
  const start=depart-legs[threshold].start;
  return {x,z,face,start,finish:start+clock,legs};
}
const paths=children.map(trip);

// Blend the heading across corners, leaving the feet on the plotted line.
// Reverse the same time samples for the walk back to class.
function travel(path,clock,returning,actor,pose) {
  const {legs,start,finish,face}=path;
  const away=returning?pi:0;
  if(clock<start) {
    const t=blend(start-turnTime-clock,0,.94);
    pose.sit=t;
    pose.z=path.z-.025-(.164*actor.scale-.025)*t;
    pose.angle=turn(pi,legs[0].angle+away,blend(clock,start-turnTime,start));
    return;
  }
  const elapsed=clock-start;
  const i=legs.findLastIndex(leg=>leg.start<=elapsed);
  const leg=legs[i];
  const {dx,dy,dz,duration,angle}=leg;
  const local=elapsed-leg.start;
  const f=Math.min(1,local/duration);
  pose.x=leg.x+dx*f;
  pose.y=leg.y+dy*f;
  pose.z=leg.z+dz*f;
  pose.inside=pose.z<=door[2];
  pose.phase=(leg.distance+leg.length*f)*2*pi/(actor.scale*.72)*(returning?-1:1);
  const window=.19;
  pose.motion=blend(Math.min(elapsed,finish-clock),0,window);
  if(clock>=finish){
    pose.angle=turn(angle+away,face,blend(clock-finish,0,turnTime));
    return;
  }
  let heading=angle;
  if(i>0 && local<window)heading=turn(legs[i-1].angle,angle,blend(local,-window,window));
  else if(i+1<legs.length && duration-local<window)
    heading=turn(angle,legs[i+1].angle,blend(local-duration,-window,window));
  pose.angle=heading+away;
}

function lesson(index,t,pose) {
  // Respond in turn rather than moving a whole row in unison.
  if(index===0 && t>=105 && t<114) return 'hand';
  if(index===4 && t>=114 && t<116) return 'hand';
  if(index===4 && t>=116 && t<129){
    pose.sit=1-blend(Math.min(t-116,129-t),0,1.04);
    return 'answer';
  }
  if(index===3 && t>146 && t<151)return 'stretch';
  const activity=cycle(t+index*7,36);
  if(activity<(index===0?18:8))return 'listen';
  if(index===1 || activity<21)return 'write';
  return 'read';
}

function teacher(t) {
  // Stay beside the blackboard, between the two banks of desks.
  const board=cycle(t,80);
  const chalk=blend(Math.min(board,16-board),0,1.6);
  const ask=blend(Math.min(t-105,130-t),0,1.25);
  const scan=.36*Math.sin(t*.47)*(1-ask);
  // The chalk hand is offset to the teacher's right. Turn obliquely so
  // the tip meets the board and the torso remains outside the front desk.
  return {x:cx-lane,y:grade,z:cz-1.66+.17*chalk,
    angle:turn(.33+scan,pi-.78,chalk)+ask*turn(1.03,-.94,blend(t,113,115)),
    phase:chalk*pi,motion:.41*Math.sin(chalk*pi),sit:0,action:chalk>.93?'board':'teach',beat:t,inside:true};
}

export function classroom(actor,seconds,still=false) {
  if(actor.island!==school.island)return null;
  const t=still?51:cycle(seconds,240);
  if(actor.role==='teacher')return teacher(t);
  if(actor.role!=='pupil')return null;
  const index=Number(actor.id.split('-').at(-1))-1;
  const path=paths[index];
  if(!path)return null;
  const pose={x:path.x,y:grade,z:path.z,angle:pi,phase:0,motion:0,sit:0,
    seatHeight:.221/actor.scale,deskHeight:.638/actor.scale,action:'walk',beat:t+index*3,inside:true};
  // 221 is the middle of recess. Keep the split inside everyone's break.
  const unwrapped=t<120?t+240:t;
  const back=unwrapped>221;
  const clock=221-Math.abs(unwrapped-221);
  if(clock<path.start-turnTime-.94){
    pose.sit=1;
    pose.action=lesson(index,t,pose);
    pose.work=blend(path.start-turnTime-.94-clock,0,.52);
    pose.z=path.z-.025-(.164*actor.scale-.025)*pose.sit;
  } else {
    travel(path,clock,back,actor,pose);
    pose.work=blend(clock-path.finish-turnTime,0,.45);
    if(clock>=path.finish+turnTime){
      pose.action=index===4?'catch':index%2===0?'stretch':'listen';
      pose.beat=t;
      pose.deskHeight=undefined;
    }
  }
  return pose;
}

// After quiet reading, the children pack up in their usual seating order.
// Reuse the outbound half of the tested stair route; at dismissal there is
// no reverse leg. Each child waves on arrival at their own meeting spot.
export function afterClass(actor,seconds,still,untilClosing) {
  const leaving = !still && actor.role==='pupil' && untilClosing<40;
  const pose = classroom(actor,leaving?221-untilClosing:51);
  if (actor.role==='teacher') pose.action='watch';
  else if (pose.sit===1) pose.action='read';
  else if (!pose.inside && pose.work>0) pose.action='farewell';
  pose.beat=still?0:seconds;
  return pose;
}

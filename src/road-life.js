import {walkWidths} from './path-widths.js';
import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';

// Crossings follow the exact tangent of the footway at each end.
function crossing(island,z,slope,post){
  return {z,slope,post,half:walkWidths(island).loop/2*Math.hypot(1,slope)};
}
export const crossings = [
  crossing('mall-island',1.447,-.52,3.25),crossing('housing-services-island',37.924,-.025,36.25)
];

const paint='#fff0c9';
export const bayCount=13;
const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
const segments=[[0,1], [1,.5], [1,-.5], [0,-1], [-1,-.5], [-1,.5], [0,0]];

export function bayNumber(box,at,x,row,slot,sign) {
  const label=String(slot+1).padStart(2,'0');
  for(const side of [-1,1]) {
    const mask=digits[label[side<0?0:1]];
    for(const [bit,[u,v]] of segments.entries()) {
      if(!(mask&(1<<bit))) continue;
      box(at(x+side*.058+u*.033,row*.265-v*.058*sign,.006),
        u ? .014 : .051,.009,u ? .052 : .014,paint);
    }
  }
}

// A swept two-wheeler symbol in each lane. Each stroke follows the camber.
export function laneMarks(beam, deckPoint) {
  for (const dir of [-1,1]) {
    const z=dir>0?14:25;
    const at=(x,d)=>deckPoint(z+d*dir,dir*(x-.46),.012);
    const stroke=(x,d,u,v,w=.028)=>beam(at(x,d),at(u,v),w,.011,paint);
    for(const x of [-.156,.156])for(let j=0;j<10;j++) {
      const a=j*Math.PI/5,b=(j+1)*Math.PI/5;
      stroke(x+.072*Math.cos(a),-.09+.072*Math.sin(a),x+.072*Math.cos(b),-.09+.072*Math.sin(b),.023);
    }
    stroke(-.156,-.09,-.042,-.06,.053);
    stroke(-.042,-.06,.09,.056,.068);
    stroke(-.125,.042,.013,.042,.055);
    stroke(.156,-.09,.067,.16);
    stroke(.067,.16,.005,.16);
  }
}

// Four demand-activated crossing beacons and two sets of bay markers share
// one unlit batch. Stationary traffic uses exactly the same batch as daytime.
export function bridgeSignals(box,beam,deckPoint,parkingBay) {
  const laneLights = 4+2*bayCount;
  const walkLights=laneLights+16;
  const lamps=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial({toneMapped:false}),walkLights+4*6);
  lamps.name='潮弧大橋・行人警示燈與停車格';
  const amber=new Color('#ffb926'), dark=new Color('#463d36'), clear=new Color('#4eae9c');
  const red=new Color('#ff5745'), green=new Color('#68ffd2'), idle=new Color('#2c4047');
  const transform=new Matrix4(), rotation=new Matrix4();
  function lamp(i,p,w,h,d,color,angle=0) {
    lamps.setMatrixAt(i,transform.makeScale(w,h,d).premultiply(rotation.makeRotationZ(angle)).setPosition(p));
    lamps.setColorAt(i,color);
  }
  const zones=crossings.map(({z,slope,post,half},i)=>{
    const figures=[];
    for(const side of [-1,1]) {
      const center=deckPoint(post,side*.99);
      const at=(x,y,d)=>center.clone().set(center.x+x,center.y+y,post+d);
      box(at(0,.649,0),.065,.416,.065,'#215967');
      box(at(0,.944,0),.274,.314,.084,'#18576f');
      box(at(0,1.137,0),.226,.091,.104,'#364150');
      lamp(2*i+(side===1?1:0),at(0,1.137,0),.186,.058,.112,dark);
      // Double-sided vehicle signal on the existing mast. A red stop
      // bar and a green straight arrow can be distinguished by shape.
      const start=laneLights+8*i+(side===1?4:0);
      box(at(0,1.355,0),.28,.348,.094,'#122833');
      box(at(0,1.544,0),.305,.035,.165,'#245264');
      lamp(start,at(0,1.454,0),.201,.058,.107,idle);
      lamp(start+1,at(0,1.276,0),.048,.142,.107,green);
      for(const arm of [-1,1])lamp(start+(arm===1?2:3),at(arm*.029,1.319,0),.046,.124,.109,green,arm*.785);
      // A red waiting figure stands still. The mint figure strides.
      // Extrude through both faces of the sign and reuse the mast batch.
      const index=walkLights+6*(2*i+Number(side===1));
      const figure=walking=>{
        const tint=walking?green:red;
        const stride=walking?.56:.06;
        const lean=walking?.29:0;
        lamp(index,at(lean*.063,1.035,0),.047,.047,.1,tint);
        lamp(index+1,at(0,.963,0),.034,.084,.1,tint,-lean);
        for (const dir of [-1,1]) {
          lamp(index+(dir===1?2:3),at(dir*(walking?.047:.036),.954,0),.024,.083,.101,tint,dir*(walking?1.05:.18));
          lamp(index+(dir===1?4:5),at(dir*(walking?.032:.019),.881,0),.024,.106,.101,tint,dir*stride);
        }
      };
      figures.push(figure);
      figure(false);
      const x=side*.46;
      const end=u=>deckPoint(z+u*slope+side*1.19,u,.009);
      beam(end(x-.346),end(x+.346),.079,.012,paint);
    }
    return {x:deckPoint(z).x,z,slope,half,figures,busy:false,lit:false};
  });
  const occupied=new Array(bayCount).fill(null);
  for(const home of [false,true]) for(let i=0;i<bayCount;i++) {
    const {point}=parkingBay(home,i);
    point.x-=.212;
    point.y+=.012;
    lamp(4+bayCount*Number(home)+i,point,.058,.02,.113,clear);
  }
  function park(slot,home) {
    if(occupied[slot]===home)return;
    occupied[slot]=home;
    lamps.setColorAt(4+slot,home===false?amber:clear);
    lamps.setColorAt(4+bayCount+slot,home===true?amber:clear);
    lamps.instanceColor.needsUpdate=true;
  }
  function onCrossing(p,zone){
    if(Math.abs(p.z-zone.z)>zone.half+1 || p.y<1.4 || p.y>2.24)return false;
    const dx=p.x-zone.x;
    return Math.abs(dx)<=1.49 && Math.abs(p.z-zone.z-zone.slope*dx)<=zone.half+.19;
  }
  function sense(seconds,reduced,people,modes,visitor) {
    for(const [i,zone] of zones.entries()){
      const wasBusy=zone.busy;
      zone.busy=!!(visitor?.feet && !visitor.onBoard && !visitor.ridingLift && !visitor.insideRoom &&
        onCrossing(visitor.feet,zone));
      if(!zone.busy)for(const [id,p] of people) {
        if(!onCrossing(p,zone))continue;
        if(modes.get(id)!=='ground' && modes.get(id)!=='bike')continue;
        zone.busy=true;
        break;
      }
      if(zone.busy && !wasBusy)zone.arrival=seconds;
      // Keep the vehicle indication steady even while the amber
      // pedestrian beacon is in the dark half of its cycle.
      if(zone.busy!==wasBusy) {
        for(let side=0;side<2;side++) {
          const start=laneLights+8*i+4*side;
          lamps.setColorAt(start,zone.busy?red:idle);
          for(let arm=1;arm<4;arm++) lamps.setColorAt(start+arm,zone.busy?idle:green);
        }
        for(const figure of zone.figures)figure(zone.busy);
        lamps.instanceMatrix.needsUpdate=true;
        lamps.instanceColor.needsUpdate=true;
      }
      const lit=zone.busy && (reduced || (seconds-zone.arrival)%.86<.52);
      if(lit===zone.lit)continue;
      zone.lit=lit;
      for(let side=0;side<2;side++)lamps.setColorAt(2*i+side,lit?amber:dark);
      lamps.instanceColor.needsUpdate=true;
    }
  }
  function crossingAhead(point,forward) {
    if(!forward || Math.abs(forward.z)<.55)return Infinity;
    let nearest=Infinity;
    for(const zone of zones) {
      if(!zone.busy)continue;
      const dx=point.x-zone.x;
      const distance=(zone.z+zone.slope*dx-point.z)*Math.sign(forward.z);
      if(Math.abs(dx)<1.45 && distance>.99)nearest=Math.min(distance,nearest);
    }
    return nearest;
  }
  function crossingBrake(point,forward){
    const distance=crossingAhead(point,forward);
    if(distance>=4.15)return 0;
    // Decelerate progressively on approach, keeping the final portion
    // of the yield allowance for the full stop before the crossing.
    const u=Math.min(1,(4.15-distance)/(4.15-2.12));
    return .52*u*u*(3-2*u);
  }
  return {lamps,park,sense,crossingBrake,
    yieldToCrossing:(point,forward)=>crossingAhead(point,forward)<2.12};
}

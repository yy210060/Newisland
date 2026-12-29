import {MathUtils,Vector3} from 'three';
import {verandaSite} from './cat-routine.js';
import {groundById} from './islands.js';
import {footPath} from './routes.js';

// Campus junction, destination ring point, sightline in destination-local
// coordinates and time spent looking. All four bridges have level decks.
const visits=[
  [2,'housing',12,-1.37,-4.52,4.2],  // Planted roofs of the paired houses.
  [2,'expression',7,-5.08,1.66,5.4], // Neighbourhood notice board.
  [3,'children',13,1,-14,6.6],       // Open water north of the promenade.
  [3,'disability',1,3.18,3.93,4.8]   // Shaded seats and two drinking fountains.
];
const cache=[];
const stride=2*Math.PI/.74;
const speed=.98,ramp=.39;
const turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

// Compile each outing only on first use. Positions and headings can then be
// sampled in either time direction without a clock, mutable cursor or RNG.
export function createCarerTrip(index){
  const id=MathUtils.euclideanModulo(index,visits.length);
  return cache[id]??=plan(...visits[id]);
}

function plan(junction,destination,stop,lookX,lookZ,linger){
  const {center,entry,bearing}=verandaSite();
  const home=new Vector3(.70,0,-1.25);
  const gate=new Vector3(home.x,0,entry+home.x/Math.tan(bearing));
  const street=footPath('soochow:'+junction,destination+':'+stop);
  const path=[home,gate,...street.map(p=>p.clone().sub(center))];
  const island=groundById.get(destination);
  const target=new Vector3(island.x+lookX,0,island.z+lookZ).sub(center);
  const end=path.at(-1),sight=heading(end,target);
  const parts=[];
  let duration=0,distance=0;
  function add(part,seconds){
    parts.push({...part,start:duration,end:duration+seconds,distance});
    duration+=seconds;
  }
  function pivot(a,from,to){
    const angle=turn(from,to);
    add({a,from,angle},.34+.32*Math.abs(angle));
  }
  function walk(points){
    const angles=points.slice(1).map((p,i)=>heading(points[i],p));
    const bends=angles.map((angle,i)=>i?turn(angles[i-1],angle):0);
    const sharp=i=>i===0||i===angles.length||Math.abs(bends[i])>1.45;
    for(let i=0;i<angles.length;i++){
      const a=points[i],b=points[i+1],from=angles[i],length=a.distanceTo(b);
      // At acute approaches brake before turning on the spot. Blend the
      // other headings around their junctions, keeping feet on the deck.
      const up=sharp(i)?ramp:0,down=sharp(i+1)?ramp:0;
      if(i&&up)pivot(a,angles[i-1],from);
      add({a,b,from,length,up,down,incoming:up?0:bends[i],outgoing:down?0:bends[i+1]},
        length/speed+(up+down)/2);
      distance+=length;
    }
  }
  walk(path);
  pivot(end,heading(path.at(-2),end),sight);
  add({a:end,from:sight,angle:0},linger);
  pivot(end,sight,heading(end,path.at(-2)));
  walk(path.reverse());
  pivot(home,0,Math.PI);

  function sample(seconds,out={}){
    const time=MathUtils.clamp(seconds,0,duration);
    let i=0;
    while(i<parts.length-1&&parts[i].end<=time)i++;
    const p=parts[i],t=time-p.start,left=p.end-time;
    out.x=p.a.x;out.y=p.a.y;out.z=p.a.z;
    out.motion=0;
    out.phase=p.distance*stride;
    if(!p.b){
      out.angle=p.from+p.angle*MathUtils.smoothstep(time,p.start,p.end);
      // Match the neutral pose before rejoining the ordinary garden route.
      if(time===duration)out.phase=0;
      return out;
    }
    const s=t<p.up?speed*t*t/(2*p.up):left<p.down?
      p.length-speed*left*left/(2*p.down):speed*(t-p.up/2);
    const f=s/p.length;
    out.x+=(p.b.x-p.a.x)*f;
    out.y+=(p.b.y-p.a.y)*f;
    out.z+=(p.b.z-p.a.z)*f;
    out.phase=(p.distance+s)*stride;
    out.motion=t<p.up?t/p.up:left<p.down?left/p.down:1;
    const blend=Math.min(.5,p.length/2);
    out.angle=p.from-p.incoming*MathUtils.smoothstep(-s,-blend,blend)
      +p.outgoing*MathUtils.smoothstep(s-p.length,-blend,blend);
    return out;
  }
  return {duration,destination,sample};
}

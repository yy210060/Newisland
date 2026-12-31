import {Vector3} from 'three';
import {footPath,walkLoop} from './routes.js';
import {legAt} from './ekiden-clock.js';

export const loopStops=['campus','children:4','labor:4','environment:4','indigenous:4','housing:4','expression:6','campus'];
export const hillStops=['campus','children:4','labor:4','environment:4','beach-island:0','hakone'];
export const placeNames={
  campus:['東吳外雙溪校門','Soochow gate'],children:['兒童權利島','Children’s Rights'],
  labor:['勞動尊嚴島','Labour Rights'],environment:['環境正義島','Environmental Justice'],
  indigenous:['原民土地島','Indigenous Rights'],housing:['居住權利島','Housing Rights'],
  expression:['言論自由島','Free Expression'],'beach-island':['人權海灘','Human Rights Beach'],
  hakone:['箱根島・蘆之湖畔','Hakone · Lake Ashi']
};
export const stopName=(id,en)=>placeNames[id.split(':')[0]][Number(!!en)];

// Store one physical circuit, not thousands of samples for a whole morning.
// The extra laps give the miniatures a natural stride on the small island chain.
function measure(points){
  const lengths=[0];
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],d=p.distanceTo(q);
    const slope=d?(q.y-p.y)/d:0;
    lengths.push(lengths[i-1]+d*(1+Math.max(-.15,Math.min(.42,3.4*slope))));
  }
  const total=lengths.at(-1);
  function sample(s,out){
    if(s<=0)return out.copy(points[0]);
    if(s>=total)return out.copy(points.at(-1));
    let a=0,b=lengths.length-1;
    while(b-a>1){const m=(a+b)>>1;if(lengths[m]<=s)a=m;else b=m;}
    return out.lerpVectors(points[a],points[b],(s-lengths[a])/(lengths[b]-lengths[a]));
  }
  return {total,sample};
}
function circuit(stop,lake){
  if(stop==='hakone')return lake;
  // Do not use the paths around the cat house or the sand for repeat laps.
  if(stop==='campus'||stop.startsWith('beach-'))return [];
  return walkLoop(stop.split(':')[0]);
}
function junction(road,loop,fallback,reverse){
  // Choose the point farthest from the exchange, where the bridge joins
  // the ring road. Keep all elevation samples on the bridge.
  const test=p=>loop.some(v=>v.distanceToSquared(p)<1e-7);
  const i=reverse?road.findIndex(test):road.findLastIndex(test);
  return i===-1?fallback:i;
}
function linkLoop(path,p){
  const i=path.findIndex(q=>q.distanceToSquared(p)<1e-7);
  return i<0?[]:[...path.slice(i+1),...path.slice(1,i+1)];
}
function stretch(road,first,last){
  const {total,sample}=measure(road);
  const a=junction(road,first,Math.min(4,road.length-2),false);
  const b=junction(road,last,road.length-3,true);
  const crossing=road.slice(a,b+1);
  const lap=measure([...crossing,...linkLoop(last,road[b]),
    ...crossing.slice(0,-1).reverse(),...linkLoop(first,road[a])]);
  const entrance=measure(road.slice(0,a+1)).total;
  return {total,lap:lap.total,sample(s,count,out){
    if(s<entrance)return sample(s,out);
    const round=s-entrance;
    if(round<lap.total*count)return lap.sample(round%lap.total,out);
    return sample(s-lap.total*count,out);
  }};
}
export function course(race,hill){
  const stops=race.id===1?loopStops:race.id===2?hillStops:[...hillStops].reverse();
  const roads=stops.slice(1).map((to,i)=>{
    const from=stops[i];
    if(to==='hakone')return hill.hillCourse();
    if(from==='hakone')return hill.hillCourse().reverse();
    return footPath(from,to,true,true);
  });
  const lake=hill?.lakeLoop();
  const legs=roads.map((path,i)=>stretch(path,circuit(stops[i],lake),circuit(stops[i+1],lake)));
  const lanes=race.splits.map((splits,team)=>legs.map((leg,i)=>{
    const seconds=(splits[i+1]-splits[i])/1000;
    const rounds=Math.max(0,Math.round((seconds*(2.95+.055*team+.08*Math.sin(i))-leg.total)/leg.lap));
    const length=leg.total+rounds*leg.lap;
    return {rounds,length,speed:length/seconds};
  }));
  const behind=new Vector3(),ahead=new Vector3();
  function position(team,time,out,advance=0){
    const splits=race.splits[team],i=legAt(splits,time),lane=lanes[team][i];
    const {sample}=legs[i],s=Math.min(lane.length,Math.max(0,(time-splits[i])*.001*lane.speed+advance));
    sample(s,lane.rounds,out);sample(Math.max(0,s-.26),lane.rounds,behind);sample(Math.min(lane.length,s+.26),lane.rounds,ahead);
    const yaw=Math.atan2(ahead.x-behind.x,ahead.z-behind.z);
    const offset=.13+.12*(team%3);
    const shift=Math.min(1,s*.5,(lane.length-s)*.5);
    // Two rows of three behind the start and beyond the finish keep the
    // chute open. Fade to the regular running lane over the first two metres.
    const first=i===0&&s<2,last=i===legs.length-1&&lane.length-s<2;
    const spread=first||last?(team%3-1)*.7:0;
    const depth=(first?(team<3?0:-.76):last?(team<3?.76:0):0)*(1-shift);
    const side=offset*shift*Math.min(1,ahead.distanceTo(behind)/.48)+spread*(1-shift);
    out.x+=side*Math.cos(yaw)+depth*Math.sin(yaw);
    out.z+=depth*Math.cos(yaw)-side*Math.sin(yaw);
    return yaw;
  }
  return {roads,stops,position,lanes};
}

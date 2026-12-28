import {ranges} from './islands.js';
import {cycle,pulse} from './activity-clock.js';
import {camera} from './village-duties.js';
import {staff,teal,ink,white,red,wood,blue} from './workshop.js';
import {forestLapSeconds} from './forest-rail.js';

function tea(g,{hands,t,left,right}){
  const f=pulse(cycle(t,20),4,12,1.5);
  const y=.441+f*.128;
  left(-.121,.417,.169);right(.167,y,.178);hands.tilt=.29;
  g.mug(-.094,.413,.253);
  g.O(teal,.084,y,.227,.164,.162,.156);
  g.R(wood,.161,y,.219,.129,.127,.121);
  g.D(wood,.078,y+.086,.223,.096,.036,.096);
  g.rod(teal,[.057,y,.227],[-.064,y+.036-.06*f,.25],.042);
  if(f>.73)for(let i=0;i<4;i++)g.O('#b56c34',-.069,.461+.088*cycle(t*2+i*.25,1),.253,.021,.041,.019);
}
function hike(g,{hands,left,right,t,wave}){
  const f=pulse(cycle(t,23),2,9,1.62),x=.174-.171*f,y=.422+.193*f;
  hands.look=.34*wave*(1-f);hands.tilt=-.28*f;
  left(-.188,.522,.174);right(x+.053,y,.199);
  g.rod(wood,[-.238,.014,.151],[-.186,.601,.171],.03);
  g.D(blue,x,y,.23,.091,.192,.091,-1.39*f);
  g.D(white,x,y+.109*Math.cos(1.39*f),.23-.109*Math.sin(1.39*f),.047,.042,.047,-1.39*f);
}
// The passing engine is nearest the station at 51.35 s of its 58 s lap.
export function flagRaised(seconds){
  return pulse(cycle(seconds,forestLapSeconds),48.4,56.3,1.26);
}
function signal(g,{hands,p,left,right,wave}){
  const f=p.still?0:flagRaised(p.railTime??p.time);
  const x=.214+.039*f*wave,y=.35+f*.345;
  hands.look=.36*wave;left(-.177,.316,.054);right(x,y,.121);
  g.rod(ink,[x,y-.091,.116],[x,y+.31,.116],.018);
  g.B(red,x+.104,y+.248,.119,.211,.146,.019,0,.21*wave);
}
// Coordinates and heights refer to the built terraces, above the bare terrain.
const posts={
  qixing:['artisan',-7.75,-3.35,0,1,7.996,{action:'tea',desk:[],seat:true,perform:tea}],
  shamao:['traveller',-6.15,4.8,Math.PI/2,.64,5.502,{action:'photo',perform:camera}],
  hehuan:['student',2.57,3.65,Math.PI/2,1.12,8.37,{action:'hike',perform:hike}],
  tashan:['crew',4.44,11.57,0,-.64,7.795,{action:'flag',perform:signal,fixed:true}]
};
export const mountainStaff=ranges.map(ground=>{
  const [role,x,z,yaw,length,y,job]=posts[ground.profile];
  const path=[[x,z],[x+length*Math.cos(yaw),z-length*Math.sin(yaw)]];
  const member=staff(ground.profile,role,x,z,yaw,{path,y,period:160,...job},1.13);
  member.ground={...ground,id:ground.profile};
  return member;
});

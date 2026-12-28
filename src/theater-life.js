import {ranges} from './islands.js';
import {staff,brass,white,red} from './workshop.js';
import {cycle,pulse,blend} from './activity-clock.js';

// Both paths start on the forecourt. The guest goes in before the usher,
// who comes back to the door first. They wait out the show behind the lobby.
const ridge=ranges.find(ground=>ground.profile==='qixing');
const ground={...ridge,id:ridge.profile};
function tickets(g,{p,hands,left,right,nod}){
  const usher=p.action==='admit';
  const pass=p.still?1:pulse(cycle(p.beat,60),4,11,1.6);
  const reach=.178+.179*pass;
  hands.tilt=.17+.16*pass;
  if(usher){
    left(-.065,.516,reach);
    right(.094,.518,.149);
    if(pass===1)nod();
  } else {
    left(-.108,.391,.092);
    right(.065,.516,reach);
    g.B(white,.065,.516,reach+.052,.141,.018,.145);
    g.B(red,.065,.527,reach+.082,.139,.009,.031);
    g.B(brass,.065,.529,reach+.022,.063,.009,.012);
  }
}
function entry(p,actor,signals){
  const hour=signals?.hour??12;
  p.hidden=hour<10||hour>=21||p.z< -7.72;
  // Two half-height steps bridge the small difference between the plots.
  p.y=p.job.y+.150*(blend(-p.z,6.13,6.27)+blend(-p.z,6.37,6.51));
}
function post(role,action,path,angle,away){
  const [[x,z]]=path;
  const actor=staff(ground.id,role,x,z,angle,{
    action,path,away,period:60,offset:35,pace:.72,y:7.5883,perform:tickets,update:entry
  },1.02);
  actor.ground=ground;
  return actor;
}
export const theaterStaff=[
  post('crew','admit',[[3.00,-5.91],[3.74,-5.91],[3.74,-7.97]],Math.PI/2,32),
  post('student','ticket',[[3.74,-5.91],[3.74,-7.97]],-Math.PI/2,40)
];

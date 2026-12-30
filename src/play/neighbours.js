import {residents,residentsById} from '../citizens.js';
import {fingerprint} from './actors.js';

const hobbies={
  court:'basketball volleyball badminton football track skate',park:'frisbee yoga track bike football',
  beach:'surf swim shells boat',garden:'library yoga lookout',market:'shop cafe restaurant',
  airport:'groundcrew flight bus2',lookout:'forest wheel lookout cinema',school:'classroom library badminton track',
  harbor:'duck boat rail bus',hospital:'hospital yoga swim',wheel:'wheel cinema scooter',
  fire:'fire police bus rail','village-hall':'police classroom home','village-workshop':'home scooter groundcrew',
  'village-store':'restaurant shop cafe','village-garden':'shells frisbee bike skate'
};
export const interests=p=>(hobbies[p.hobby]??'home').split(' ');
// Rotate the local cast each hour without editing a resident's owner-defined
// profile or advancing the shared timetable on the server.
export function lineup(id,now,guest,player){
  const hour=Math.floor(now/3600000);
  const score=p=>(interests(p).includes(id)?0:100)+(fingerprint(p.id+id)%71+hour)%71;
  const rank=residents.filter(p=>p.id!==player).sort((a,b)=>score(a)-score(b));
  const invite=residentsById.get(guest);
  if(invite&&guest!==player)rank.unshift(...rank.splice(rank.indexOf(invite),1));
  return rank.slice(0,12);
}
export function company(profile,partner){
  if(partner&&!profile.friends.includes(partner.id))profile.friends.push(partner.id);
}

import {streetTrails} from './street-walk.js';
import {groundById} from './islands.js';
import {parkID,parkLanding} from './play/site.js';
import {observatory,globeLanding} from './observatory-site.js';
import {cinemaDoor} from './walk-cinema.js';
import {fishingSites} from './fishing-sites.js';
import {walkRooms} from './walk-rooms.js';
import {walkStops} from './walk-stops.js';
import {stopId} from './walk-ticket.js';

export const rides=['train','bus','forest','cable'];

// A quick jump needs a landing but has no pedestrian route of its own.
// Keep those landings out of the loop that builds the named street options.
export function walkDestinations(english,t){
  const streets=streetTrails();
  const trails=[...streets],groups=new Map();
  function add(group,name,id,arrival){
    const label=t(group);
    if(!groups.has(label))groups.set(label,[]);
    groups.get(label).push({id,name:t(name)});
    if(arrival)trails.push({id,island:arrival.area,arrival,points:[]});
  }

  const campus=groundById.get('soochow');
  const lectern={x:campus.x,y:2.09,z:campus.z-2.04,heading:0,area:campus.id};
  add('互動體驗',observatory.name,observatory.id,globeLanding);
  add('互動體驗',english?'Sports Park':'共融運動公園',parkID,parkLanding);
  add('互動體驗','教室研讀','classroom',lectern);
  add('互動體驗',english?'Everyday rights in practice':'生活中的人權抉擇','scenarios');
  add('互動體驗','臺灣魚類圖鑑','fishbook');
  add('互動體驗',english?'Shengping Theater':'昇平戲院','cinema',cinemaDoor);
  for(const site of fishingSites)add('漁港釣魚',english?site.en:site.name,site.id,site);
  for(const route of streets)add(route.group,route.name,route.id);
  for(const {place,landing} of walkRooms){
    const known=trails.find(route=>route.id===place.id);
    if(known){known.arrival=landing;continue;}
    add('室內入口',place.name,place.id);
    trails.push({id:place.id,place:place.id,island:place.island,arrival:landing,points:[]});
  }
  for(const stop of walkStops)if(stop.kind==='bus'){
    const id=stopId(stop);
    // The collapsed native select omits group labels. Distinguish the
    // platform from the identically named hospital or school entrance.
    add('B1 公車站',t(stop.name)+(english?' · B1 stop':'・B1 公車站'),id);
    trails.push({id,name:stop.name,island:stop.area,points:[stop.point]});
  }
  ['環島列車','西灣 B1 公車','阿里山列車','烏來纜車'].forEach((name,i)=>add('沿線觀光',name,rides[i]));
  return {trails,groups};
}

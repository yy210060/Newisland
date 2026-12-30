import {Group} from 'three';
import {releaseArt} from './art.js';
import {cast} from './actors.js';
import {blank} from './motion.js';
import {lineup} from './neighbours.js';

export function programme(beach,weather,now){
  const hour=(Math.floor(now/3600000)+8)%24;
  const options=beach
    ? weather.rain||weather.night||hour<7||hour>17?['shells']:['surf','swim','shells']
    : weather.rain?['badminton','track']:hour<10?['track','football']:['football','volleyball','basketball','track','badminton'];
  return options[Math.floor(now/90000)%options.length];
}

// Reuse the player rules and venue rather than animating a separate crowd.
// Only one neighbourhood can be in range. Freeze off camera, then free
// resources after a grace period so walking around the edge doesn't thrash.
export function openPractice(root,origin,engine,beach){
  let group,last,finished,game,team,time=0,seen=0;
  const keys=blank(),noop=()=>{};
  function clear(){
    game?.dispose?.();
    if(group)releaseArt(group);
    group=game=team=last=undefined;
  }
  function start(weather,still){
    clear();
    group=new Group();group.position.copy(origin);root.add(group);
    const now=Date.now(),id=programme(beach,weather,now);
    group.name='residents-'+id;
    const profile={outfit:0},roster=lineup(id,now);
    team=cast(group,roster,profile,true);
    finished=false;
    game=engine.createGame({group,profile,id,roster,weather,reduced:still,mode:'watch',auto:true,
      actor:team.actor,status:noop,score:noop,finish(){finished=true;}});
  }
  return {update(near,seconds,still,weather){
    if(group)group.visible=near;
    if(!near){
      last=undefined;
      if(group&&seconds-seen>25)clear();
      return;
    }
    seen=seconds;
    if(last!=null&&(still||seconds-last<1/24))return;
    if(!game||finished)start(weather,still);
    const dt=last==null?1/60:Math.min(.08,seconds-last);last=seconds;
    const n=Math.ceil(dt*60);
    for(let i=0;i<n&&!finished;i++){
      time+=dt/n;team.begin(time);game.step(dt/n,keys);team.end();
    }
  },clear};
}

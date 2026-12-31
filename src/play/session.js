import {residentsById} from '../citizens.js';
import {residentAppearance} from '../resident-appearance.js';
import {occasionLook} from '../look-design.js';
import {Color,DirectionalLight,Group,HemisphereLight,Scene} from 'three';
import {cast} from './actors.js';
import {releaseArt} from './art.js';
import {blank,clock} from './motion.js';
import {parkOrigin} from './site.js';
import {lineup,company} from './neighbours.js';
import {record} from './passport.js';

const engines={
  field:()=>import('./sports.js'), travel:()=>import('./driving.js'), coast:()=>import('./coast.js'),
  venue:()=>import('./venues.js'), fitness:()=>import('./fitness.js')
};
function studio(night){
  const scene=new Scene();
  scene.background=new Color(night?0x304860:0xb6e1e7);
  const sun=new DirectionalLight(0xffe4bb,night?1.5:2.06);
  sun.position.set(4,7,3);
  scene.add(new HemisphereLight(0xfffaf1,0xfed9b3,night?1.62:1.81),sun);
  return scene;
}

export async function prepareSession(entry,world){
  const [engine]=await Promise.all([engines[entry.engine](),entry.engine==='field'?world.ensurePark():null]);
  return engine;
}

export function session({entry,engine,mode,profile,world,guest,walker,en,reduced,status,meter,result,notify}){
  const {id,gear}=entry,auto=mode==='watch';
  const weather=world.weather(),input=blank(),run=clock(),group=new Group();
  const isolated=['venue','fitness'].includes(entry.engine)?studio(weather.night):null;
  const partners=entry.engine==='field'||['frisbee','wheel'].includes(id);
  const roster=lineup(id,Date.now(),partners?guest:null,walker.avatar?.id);
  const person=!auto&&residentsById.get(walker.avatar?.id);
  if(!auto)roster.unshift(person??null);
  const occasion=['surf','swim'].includes(id)?'swim':'sport';
  const look=person&&residentAppearance({...person,design:occasionLook(person.design,occasion,person.wardrobe)});
  const team=cast(group,roster,profile,auto,look);
  if(entry.engine==='field')group.position.copy(parkOrigin);
  if(entry.engine==='coast')group.position.copy(engine.coastOrigin);
  (isolated??world.scene).add(group);
  let game,ended=false,points=0,first=false,capture=false,disposed=false;
  function finish(label,n){
    if(ended||disposed)return;
    ended=true;
    if(!auto){record(profile,id,n??points,gear);if(partners)company(profile,roster[1]);}
    result(label,roster[1],auto);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    game?.dispose?.();
    releaseArt(group);
  }
  try{
    game=engine.createGame({id,group,en,reduced,auto,mode,profile,actor:team.actor,weather,roster,
      transit:world.transit,alishan:world.alishan,status,meter,finish,snapshot(){capture=true;},score(n){points+=n;}});
  }catch(error){dispose();throw error;}
  const controls=blank();
  return {input,roster,scene:isolated,dispose,paused:false,
    get ended(){return ended;},
    toggle(){first=!first;return first;},
    step(dt){
      if(ended||disposed||this.paused)return;
      run(dt*(profile.slow?.6:1),input,(delta,buttons,t)=>{
        team.begin(t);
        Object.assign(controls,buttons);
        if(entry.engine==='field')controls.z=-buttons.z;
        game.step(delta,controls);
        team.end();
        return !ended;
      });
    },
    aim(view,focus,aspect){
      game.aim(view,focus,aspect,first);
      view.position.add(group.position);focus.add(group.position);
      view.aspect=aspect;view.near=.04;view.far=isolated?220:850;
      // With the lens tilted fully down the stadium fills the frame. Cull
      // the distant city only if no part of the horizon can be visible.
      if(!isolated&&entry.engine==='field'&&!first)view.far=Math.max(72,view.position.distanceTo(focus)+42);
      if(entry.engine==='coast'&&!first&&aspect<.82){
        const tilt=Math.atan2(view.position.y-focus.y,Math.hypot(view.position.x-focus.x,view.position.z-focus.z));
        // Use the sea plane as the far bound only when the top ray also
        // points down. A drag back to the horizon restores the full vista.
        const upper=tilt-view.fov*Math.PI/360;
        if(upper>.04)view.far=Math.min(850,Math.max(68,(view.position.y+1.5)/Math.sin(upper)+10));
      }
      view.updateProjectionMatrix();view.lookAt(focus);
    },
    afterDraw(canvas){
      if(!capture)return;
      capture=false;
      try{
        canvas.toBlob(blob=>{
          if(!blob)return notify(false);
          const link=document.createElement('a');
          link.href=URL.createObjectURL(blob);link.download='island-'+id+'.png';link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),60000);notify(true);
        });
      }catch{notify(false);}
    }
  };
}

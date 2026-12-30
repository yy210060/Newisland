import {groundById,memorialIsland} from './islands.js';
import {outdoorFootprints} from './outdoor-paths.js';
import {t} from './language.js';
import {conversation,staffRole} from './walk-dialogues.js';

// Doors and corners are not shortcuts to people on the other side. Use
// the actual building lots, minus the outdoor route planner's turning buffer.
const lots=new Map();
function behindWall(area,a,b){
  const land=groundById.get(area);
  if(!land)return false;
  if(!lots.has(area))lots.set(area,outdoorFootprints(land));
  for(const lot of lots.get(area)){
    const dx=b.x-a.x,dz=b.z-a.z;
    const x=lot.minX+.34-a.x,X=lot.maxX-.34-a.x;
    const z=lot.minZ+.34-a.z,Z=lot.maxZ-.34-a.z;
    if((!dx&&(x>0||X<0))||(!dz&&(z>0||Z<0)))continue;
    const entry=Math.max(0,dx?Math.min(x/dx,X/dx):0,dz?Math.min(z/dz,Z/dz):0);
    const exit=Math.min(1,dx?Math.max(x/dx,X/dx):1,dz?Math.max(z/dz,Z/dz):1);
    if(entry<exit-.005)return true;
  }
  return false;
}

function quiet(p){
  return (p.x-memorialIsland.x)**2+(p.z-memorialIsland.z)**2<(memorialIsland.radius+2)**2;
}

export function nearbySpeaker(scene,walker,previous=null){
  const {feet,area,heading}=walker;
  if(area===memorialIsland.id || quiet(feet) || walker.onBoard || walker.ridingLift)return null;
  const forwardX=Math.sin(heading),forwardZ=-Math.cos(heading);
  let best=null,score=Infinity;
  function consider(target){
    const p=target.feet;
    if(!p||Math.abs(feet.y-p.y)>.7)return;
    const x=p.x-feet.x,z=p.z-feet.z,d2=x*x+z*z;
    const held=target===previous;
    if(d2>(held?3.7:3.2)**2||quiet(p))return;
    const dist=Math.sqrt(d2),along=x*forwardX+z*forwardZ;
    // Keep the same speaker as two passers-by cross; looking away breaks the lock.
    if(along<dist*(held ? .28 : walker.third ? .44 : .67))return;
    const cost=dist+(dist-along)*1.5-(held ? .85 : 0);
    if(cost>=score||behindWall(area,feet,p))return;
    best=target;
    score=cost;
  }
  for(const target of scene.walkResidents??[]){
    const {person,hidden,canTalk}=target;
    if(hidden||!canTalk||person.id===walker.avatar?.id)continue;
    if(person.kind==='resident'||person.kind==='service')consider(target);
  }
  for(const target of scene.walkStaff??[]){
    if(target.actor.island===area)consider(target);
  }
  return best;
}

// The only input surface is the same walk toolbar on desktop and mobile.
// The scene actors remain scenery, with no personal profiles or hit targets.
export function bindNeighbours({scene,walker,tray,on,english,talk,enabled,meet}){
  let current=null,last=-Infinity,x,z,heading,area;
  const button=document.createElement('button');
  button.id='walk-talk';
  button.className='map-button';
  button.type='button';
  button.hidden=true;
  button.translate=false;
  button.style.cssText='grid-column:1/-1;min-width:0;white-space:normal;overflow-wrap:anywhere';
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-keyshortcuts','G');
  tray.querySelector('.walk-bar').append(button);
  const cooldown=new WeakMap();
  const map=tray.parentElement;
  function tick(time){
    if(!enabled()){
      // Native dialogs make the map inert. Leave the row in place behind
      // the dialog, including on a paused frame after returning to the walk.
      if(current&&map.querySelector('dialog[open]'))return;
      current=null;
      last=-Infinity;
      if(!button.hidden)button.hidden=true;
      return;
    }
    // Frame time is in seconds. Keep single-frame key nudges responsive
    // even if the simulation is paused or motion has been reduced.
    if(time>=last&&time-last<.2&&walker.area===area){
      if(walker.feet.x===x&&walker.feet.z===z&&heading===walker.heading)return;
      if(!scene.walkReduced&&time>last&&time-last<.1)return;
    }
    ({x,z}=walker.feet);
    ({area,heading}=walker);
    last=time;
    const next=nearbySpeaker(scene,walker,current);
    if(next===current)return;
    current=next;
    if(!next){
      if(document.activeElement===button)map.querySelector('#viewport canvas')?.focus({preventScroll:true});
      button.hidden=true;
      return;
    }
    // Refer to the fictional character, never put words in a claimant's mouth.
    const who=next.actor?staffRole(next.actor,english):t(next.person.name);
    button.textContent=(english?'Talk to ':'打招呼 · ')+who+' 〔G〕';
    button.hidden=false;
    if(next.person?.kind==='resident'&&!scene.walkReduced&&time>=(cooldown.get(next)??-Infinity)){
      next.visitor={x,z,familiar:true};
      cooldown.set(next,time+20);
    }
  }
  walker.tickNeighbours=tick;
  function greet(){
    if(!current||!enabled()||nearbySpeaker(scene,walker,current)!==current)return;
    if(current.person?.kind==='resident')meet?.(current.person);
    talk(conversation(current,english));
  }
  on(button,'click',greet);
  on(map,'keydown',event=>{
    if(event.key.toLowerCase()!=='g'||event.repeat||event.altKey||event.ctrlKey||event.metaKey||
      !current||!enabled()||event.target.closest('dialog,input,select,textarea,[contenteditable]'))return;
    event.preventDefault();
    greet();
  });
  return ()=>{
    button.remove();
    for(const person of scene.walkResidents??[])if(person.visitor)person.visitor=null;
    delete walker.tickNeighbours;
  };
}

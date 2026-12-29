import {bearing,inclination} from './view-turn.js';
import {streetTrails} from './street-walk.js';
import {freeWalker,nearbyDoor} from './free-walk.js';
import {createWalkGround} from './walk-ground.js';
import {createWalkCamera} from './walk-camera.js';
import {createWalkAvatar} from './walk-avatar.js';
import {groundById} from './islands.js';
import {placesById} from './places.js';
import {english,t} from './language.js';
import {readLocal,storeLocal} from './ui.js';
import {walkNote} from './walk-notes.js';
import './walk.css';

const rides=['train','bus','forest','cable'];
const preference='atlas-walk-third';
const keyActions={w:'forward',s:'back',a:'left',d:'right',shift:'fast',q:'down',r:'up',
  arrowup:'forward',arrowdown:'back',arrowleft:'turnLeft',arrowright:'turnRight'};
const directions={forward:[0,1],back:[0,-1],left:[-1,0],right:[1,0]};

export function openStreet(map,scene,overview,finish,routeId){
  const get=id=>map.querySelector('#walk-'+id);
  const tray=get('tray'),select=get('route'),place=get('place'),view=get('view');
  const canvas=map.querySelector('#viewport canvas'),status=get('status');
  const describedBy=canvas.getAttribute('aria-describedby');
  const notes=get('notes'),reading=get('reading'),help=get('help-button'),guide=get('help');
  const rideView=get('ride'),pad=get('pad'),knob=pad.querySelector('span');
  const walkHelp=guide.textContent;
  const setup=new AbortController();
  function on(element,type,action,capture=false){
    element.addEventListener(type,action,{signal:setup.signal,capture});
  }
  const trails=streetTrails();
  const groups=new Map();
  function add(group,name,value){
    if(!groups.has(group)){
      const el=document.createElement('optgroup');
      el.label=t(group);
      select.append(el);
      groups.set(group,el);
    }
    groups.get(group).append(new Option(t(name),value));
  }
  select.replaceChildren();
  for(const route of trails)add(route.group,route.name,route.id);
  ['環島列車','西灣 B1 公車','阿里山列車','烏來纜車'].forEach((name,i)=>add('轉乘觀光',name,rides[i]));
  let riding=false,trail,rideAngle=0,tilt=0,drag=null,stick=null;
  const here=new Option();
  here.hidden=true;
  here.value='current-location';
  select.append(here);
  let shownArea,near,atLift;
  const inputs=new Map();
  const ground=createWalkGround(trails,scene.walkLandmarks);
  const camera=createWalkCamera(scene.walkSolids,(x,z,h)=>ground.sample(x,z,h,walker.area)?.y);
  const walker=freeWalker(ground,camera,{third:readLocal(preference,true),changed:refresh});
  function focus(){canvas.focus({preventScroll:true});}
  function location(){
    return t(groundById.get(walker.area)?.name??(walker.area==='west-bay'?'西灣轉運中心':'九份豎崎路'));
  }
  function refresh(){
    if(riding)return;
    if(shownArea!==walker.area){
      shownArea=walker.area;
      status.textContent=location();
      reading.textContent=walkNote(shownArea,english);
      // Keep the original quick jumps intact when crossing into another area.
      here.textContent=location();
      select.value=shownArea===trail.island?trail.id:here.value;
    }
    const lift=walker.ridingLift?null:ground.liftAt(walker.feet);
    const action=walker.ridingLift?'搭乘電梯中':lift?(lift.y>walker.feet.y?'搭電梯上樓':'搭電梯下樓'):null;
    let door=action?null:nearbyDoor(walker.feet,walker.area);
    if(!action&&!door&&trail.place&&trail.island===walker.area&&walker.feet.distanceTo(trail.points.at(-1))<2.6)
      door=placesById.get(trail.place);
    if(action===atLift && near===door)return;
    near=door;
    atLift=action;
    place.hidden=!action&&!near;
    place.disabled=walker.ridingLift;
    if(!place.hidden){
      place.textContent=t(action??'查看設施');
      place.title=action?t(action):t(near.name);
      place.setAttribute('aria-label',action?t(action):t('查看設施')+' · '+t(near.name));
      status.textContent=place.getAttribute('aria-label');
    }
  }
  function look(dx,dy){
    if(riding){
      rideAngle=bearing(rideAngle+dx*180/Math.PI);
      tilt=inclination(tilt+dy*180/Math.PI);
      scene.lookAround(rideAngle,tilt,rideView.value);
    }else{
      walker.turn(dx,dy);
      scene.redrawStreet();
    }
  }
  function show(button,visible){
    (button===notes?reading:guide).hidden=!visible;
    button.setAttribute('aria-expanded',String(visible));
  }
  on(help,'click',()=>{show(notes,false);show(help,guide.hidden);});
  on(notes,'click',()=>{show(help,false);show(notes,reading.hidden);});
  function updateView(){
    view.textContent=t(riding?'返回步行':walker.third?'第一人稱':'第三人稱');
    view.title=t(riding?'返回步行':walker.third?'切換至第一人稱':'切換至第三人稱');
    view.setAttribute('aria-label',view.title);
  }
  function change(resume=false){
    release();
    riding=rides.includes(select.value);
    tray.classList.toggle('riding',riding);
    notes.hidden=riding;
    rideView.hidden=!riding;
    pad.hidden=riding;
    if(riding)show(notes,false);
    guide.textContent=riding?t('拖曳畫面環視，Home 讓視角回正。選擇返回步行就能接著走。'):walkHelp;
    rideAngle=tilt=0;
    shownArea=near=atLift=undefined;
    place.hidden=true;
    if(!riding){
      trail=trails.find(route=>route.id===select.value);
      if(resume)refresh();
      else walker.select(trail);
    }
    updateView();
    scene.composePhoto('auto','auto',0,riding?select.value:'walk',0,0,rideView.value);
    focus();
  }
  function toggle(){
    if(riding){select.value=trail.id;change(true);return;}
    walker.setThird(!walker.third);
    storeLocal(preference,walker.third);
    updateView();
    status.textContent=t(walker.third?'第三人稱':'第一人稱');
    scene.redrawStreet();
  }
  function use(){
    if(riding||walker.ridingLift)return;
    if(walker.takeLift()){scene.redrawStreet();focus();return;}
    if(!near)return;
    finish();
    scene.streetPlace(near.id);
  }
  rideView.value='driver';
  on(select,'change',()=>{if(select.value!==here.value)change();});
  on(view,'click',toggle);
  on(rideView,'change',()=>{rideAngle=tilt=0;look(0,0);focus();});
  on(get('exit'),'click',overview);
  on(place,'click',use);

  function up(id){
    const action=inputs.get(id);
    inputs.delete(id);
    if(action&&![...inputs.values()].includes(action))walker.held.delete(action);
  }
  function setStick(x,z){
    const size=Math.max(1,Math.hypot(x,z));
    walker.setStick(x/size,z/size);
    knob.style.transform='translate('+x/size*36+'px,'+-z/size*36+'px)';
  }
  function release(){
    inputs.clear();walker.held.clear();drag=stick=null;setStick(0,0);
  }
  function slide(e){
    const x=e.clientX-stick.x,z=stick.y-e.clientY;
    if(x*x+z*z<36)setStick(0,0);
    else setStick(x/43,z/43);
  }
  function nudge(){
    walker.step(.095,scene.walkReduced);
    scene.redrawStreet();
  }
  on(pad,'pointerdown',e=>{
    if(e.button!==0||stick)return;
    const rect=pad.getBoundingClientRect();
    stick={id:e.pointerId,x:rect.left+rect.width/2,y:rect.top+rect.height/2};
    pad.setPointerCapture(e.pointerId);
    const dir=directions[e.target.dataset.walk];
    if(dir)setStick(...dir);
    else slide(e);
    nudge();
  });
  on(pad,'pointermove',e=>{if(stick?.id===e.pointerId)slide(e);});
  on(pad,'click',e=>{
    const dir=directions[e.target.dataset.walk];
    if(!e.detail&&dir){setStick(...dir);nudge();setStick(0,0);}
  });
  on(canvas,'pointerdown',e=>{
    if(e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);
    const touch=e.pointerType==='touch';
    const scale=touch?Math.min(1.18,Math.max(.78,390/Math.min(canvas.clientWidth,canvas.clientHeight))):1;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,ready:!touch,scale};
  });
  on(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-e.clientX,dy=e.clientY-drag.y;
    if(!drag.ready&&dx*dx+dy*dy<16)return;
    drag.ready=true;
    look(dx*.006*drag.scale,dy*.005*drag.scale);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const type of ['lostpointercapture','pointerup','pointercancel']){
    on(canvas,type,e=>{if(drag?.id===e.pointerId)drag=null;});
    on(pad,type,e=>{if(stick?.id===e.pointerId){stick=null;setStick(0,0);}});
  }
  on(document,'keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||!map.contains(e.target)||e.target.matches('p,select,input,textarea'))return;
    const key=e.key.toLowerCase();
    if(key==='home'){
      e.preventDefault();
      if(riding){rideAngle=tilt=0;look(0,0);}
      else{release();walker.reset();scene.redrawStreet();}
      return;
    }
    if(key==='v'||key==='e'||key==='p'){
      e.preventDefault();
      if(!e.repeat){
        if(key==='v')toggle();
        if(key==='e')use();
        if(key==='p')get('photo').click();
      }
      return;
    }
    const action=keyActions[key];
    if(!action)return;
    if(action!=='fast')e.preventDefault();
    if(riding){
      if(action==='fast')return;
      if(action==='left'||action==='turnLeft')look(-.16,0);
      else if(action==='right'||action==='turnRight')look(.16,0);
      else look(0,(action==='forward'||action==='up') ? .12 : -.12);
    }else if(!e.repeat){
      inputs.set(key,action);walker.held.add(action);
      if(action!=='fast')nudge();
    }
  },true);
  on(document,'keyup',e=>up(e.key.toLowerCase()),true);
  on(window,'blur',release);
  on(document,'visibilitychange',release);
  on(map,'focusout',e=>{if(!map.contains(e.relatedTarget))release();});
  scene.setStreet(walker,createWalkAvatar);
  tray.hidden=false;
  canvas.setAttribute('aria-describedby','walk-help');
  if(routeId&&trails.some(route=>route.id===routeId))select.value=routeId;
  change();
  if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
  return ()=>{
    setup.abort();release();show(help,false);show(notes,false);
    guide.textContent=walkHelp;
    if(describedBy)canvas.setAttribute('aria-describedby',describedBy);
    else canvas.removeAttribute('aria-describedby');
    tray.hidden=true;
    select.replaceChildren();
  };
}

import {bearing,inclination} from './view-turn.js';
import {streetTrails,streetWalker} from './street-walk.js';
import {english,t} from './language.js';
import {walkNote} from './walk-notes.js';
import './walk.css';

const rides=['train','bus','forest','cable'];
const keyActions={w:'forward',s:'back',a:'left',d:'right',
  arrowup:'forward',arrowdown:'back',arrowleft:'left',arrowright:'right'};

export function openStreet(map,scene,overview,finish,routeId){
  const get=id=>map.querySelector('#walk-'+id);
  const tray=get('tray'),select=get('route'),place=get('place'),progress=get('progress');
  const canvas=map.querySelector('#viewport canvas'),status=get('status');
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
  let riding=false,trail,rideAngle=0,tilt=0,drag=null,previous='';
  const rideView=get('ride');
  rideView.value='driver';
  const notes=get('notes'),reading=get('reading'),help=get('help-button');
  let shownArea;
  function readArea(){
    if(reading.hidden)return;
    const id=walker.area;
    if(shownArea!==id){
      reading.textContent=walkNote(id,english);
      shownArea=id;
    }
  }
  const walker=streetWalker((s,length,lift)=>{
    const percent=Math.round(s/length*100);
    progress.value=String(Math.round(s/length*1000));
    progress.setAttribute('aria-valuetext',percent+'%');
    const label=lift?'搭乘電梯中':s===length?'抵達終點':'';
    if(previous!==label)status.textContent=t(label);
    previous=label;
    readArea();
  });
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
    get(button.getAttribute('aria-controls').slice(5)).hidden=!visible;
    button.setAttribute('aria-expanded',String(visible));
  }
  on(help,'click',()=>{
    show(notes,false);
    show(help,get('help').hidden);
  });
  on(notes,'click',()=>{
    show(help,false);
    show(notes,reading.hidden);
    readArea();
  });
  function change(){
    release();
    riding=rides.includes(select.value);
    tray.classList.toggle('riding',riding);
    rideView.hidden=!riding;
    notes.hidden=riding;
    if(riding)show(notes,false);
    rideAngle=tilt=0;
    status.textContent=previous='';
    const next=trails.find(route=>route.id===select.value);
    if(next && next!==trail)walker.select(next);
    if(next)trail=next;
    place.hidden=riding||!trail?.place;
    scene.composePhoto('auto','auto',0,riding?select.value:'walk',0,0,rideView.value);
  }
  on(select,'change',change);
  on(rideView,'change',()=>{rideAngle=tilt=0;look(0,0);});
  on(get('exit'),'click',overview);
  on(place,'click',()=>{
    if(!trail?.place||riding)return;
    finish();
    scene.streetPlace(trail.place);
  });
  on(progress,'input',()=>{
    walker.seek(progress.valueAsNumber*walker.length/1000);
    scene.redrawStreet();
  });
  on(get('forward-view'),'click',()=>{
    walker.resetLook();
    rideAngle=tilt=0;
    look(0,0);
  });
  const inputs=new Map();
  function down(id,action){
    if(riding){
      if(action==='right'||action==='left') look(action==='right'?.16:-.16,0);
      else look(0,action==='forward'?.12:-.12);
      return;
    }
    if(inputs.has(id))return;
    inputs.set(id,action);
    walker.held.add(action);
    // A short tap still takes a small, predictable step on a slow GPU.
    walker.step(.13);
    scene.redrawStreet();
  }
  function up(id){
    const action=inputs.get(id);
    inputs.delete(id);
    if(!action)return;
    for(const held of inputs.values())if(held===action)return;
    walker.held.delete(action);
  }
  function release(){inputs.clear();walker.held.clear();drag=null;}
  for(const button of tray.querySelectorAll('[data-walk]')){
    const action=button.dataset.walk;
    on(button,'pointerdown',e=>{
      if(e.button!==0)return;
      button.setPointerCapture(e.pointerId);
      down(e.pointerId,action);
    });
    for(const type of ['lostpointercapture','pointerup','pointercancel'])on(button,type,e=>up(e.pointerId));
    on(button,'click',e=>{
      if(e.detail===0){down('tap',action);up('tap');}
    });
  }
  on(canvas,'pointerdown',e=>{
    if(e.button!==0 || drag)return;
    canvas.setPointerCapture(e.pointerId);
    // Keep a short touch still. Scale the turn by the short side of
    // the viewport, so rotation feels the same in either orientation.
    const touch=e.pointerType==='touch';
    const scale=touch?Math.min(1.18,Math.max(.78,390/Math.min(canvas.clientWidth,canvas.clientHeight))):1;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,ready:!touch,scale};
  });
  on(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-e.clientX,dy=e.clientY-drag.y;
    if(!drag.ready && dx*dx+dy*dy<16)return;
    drag.ready=true;
    look(dx*.006*drag.scale,dy*.005*drag.scale);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const type of ['lostpointercapture','pointerup','pointercancel'])
    on(canvas,type,e=>{if(drag?.id===e.pointerId)drag=null;});
  on(document,'keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||!map.contains(e.target)||e.target.matches('p'))return;
    const key=e.key.toLowerCase();
    if((e.target===select||e.target===rideView||e.target===progress)&&(key.startsWith('arrow')||key==='home'))return;
    if(key==='home'&&riding){e.preventDefault();rideAngle=tilt=0;look(0,0);return;}
    if(key==='home'&&!riding){
      e.preventDefault();
      walker.resetLook();walker.seek(0);scene.redrawStreet();return;
    }
    const action=keyActions[key];
    if(!action)return;
    e.preventDefault();
    if(!e.repeat||riding)down(key,action);
  },true);
  on(document,'keyup',e=>up(e.key.toLowerCase()),true);
  on(window,'blur',release);
  on(document,'visibilitychange',release);
  on(map,'focusout',e=>{if(!map.contains(e.relatedTarget))release();});
  scene.setStreet(walker);
  tray.hidden=false;
  if(routeId && trails.some(route=>route.id===routeId))select.value=routeId;
  change();
  if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
  select.focus({preventScroll:true});
  return ()=>{
    setup.abort();release();show(help,false);show(notes,false);
    tray.hidden=true;
    select.replaceChildren();
  };
}

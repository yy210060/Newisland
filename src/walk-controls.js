import {parkID,parkLanding} from './play/site.js';
import {observatory,globeLanding} from './observatory-site.js';
import {bearing,inclination} from './view-turn.js';
import {streetTrails} from './street-walk.js';
import {freeWalker,nearbyDoor} from './free-walk.js';
import {createWalkGround} from './walk-ground.js';
import {fishingSites,fishingSiteAt} from './fishing-sites.js';
import {createFishingMarkers} from './fishing-markers.js';
import {fieldActivities} from './field-activities.js';
import {walkTicket,stopId} from './walk-ticket.js';
import {walkStops,stopLanding} from './walk-stops.js';
import {createWalkExhibits} from './walk-exhibits.js';
import {walkRooms,createWalkRooms} from './walk-rooms.js';
import {campusOnApproach} from './walk-campus.js';
import {createWalkRailings} from './walk-railings.js';
import {nearMemorialGate,memorialBlocked} from './bridges.js';
import {memorialId} from './memorial.js';
import {createWalkCamera} from './walk-camera.js';
import {createWalkAvatar} from './walk-avatar.js';
import {groundById} from './islands.js';
import {placesById} from './places.js';
import {yardBlocked} from './cat-yard.js';
import {byBowl,verandaBlocks,verandaSite} from './cat-routine.js';
import {english,t} from './language.js';
import {readLocal,storeLocal} from './ui.js';
import {walkCrowd} from './walk-crowd.js';
import {bindNeighbours} from './walk-neighbours.js';
import {scenarios} from './walk-scenarios.js';
import {walkVisits} from './walk-visits.js';
import {cinemaDoor,byCinema} from './walk-cinema.js';
import {createWalkLighting} from './walk-lighting.js';
import {walkNote} from './walk-notes.js';
import {walkMinimap} from './walk-minimap.js';
import './walk.css';

const rides=['train','bus','forest','cable'];
const preference='atlas-walk-third';
const keyActions={w:'forward',s:'back',a:'left',d:'right',shift:'fast',q:'down',r:'up',
  arrowup:'forward',arrowdown:'back',arrowleft:'turnLeft',arrowright:'turnRight'};
const directions={forward:[0,1],back:[0,-1],left:[-1,0],right:[1,0]};

export function openStreet(map,scene,overview,finish,routeId){
  const get=id=>map.querySelector('#walk-'+id);
  const tray=get('tray'),select=get('route'),place=get('place'),view=get('view');
  get('play').textContent=english?'Activities':'玩設施';
  const canvas=map.querySelector('#viewport canvas'),status=get('status');
  const describedBy=canvas.getAttribute('aria-describedby');
  const notes=get('notes'),reading=get('reading'),help=get('help-button'),guide=get('help');
  const rideView=get('ride'),pad=get('pad'),knob=pad.querySelector('span');
  const originalHelp=guide.textContent;
  const walkHelp=originalHelp+(english?' Press F for activities.':'按 F 開啟設施活動。');
  const setup=new AbortController();
  function on(element,type,action,capture=false){
    element.addEventListener(type,action,{signal:setup.signal,capture});
  }
  const activities=fieldActivities(map,english,false,id=>activities.talk(scenarios(english,id)));
  const visits=walkVisits(english);
  const trails=streetTrails();
  const campus=groundById.get('soochow');
  const lectern={x:campus.x,y:2.09,z:campus.z-2.04,heading:0,area:campus.id};
  const fishing=new Map(fishingSites.map(site=>[site,{id:site.id,label:t('開始釣魚'),site}]));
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
  add('互動體驗',observatory.name,observatory.id);
  add('互動體驗',english?'Sports Park':'共融運動公園',parkID);
  add('互動體驗','教室研讀','classroom');
  add('互動體驗',english?'Everyday rights in practice':'生活中的人權抉擇','scenarios');
  add('互動體驗','臺灣魚類圖鑑','fishbook');
  add('互動體驗',english?'Shengping Theater':'昇平戲院','cinema');
  trails.push({id:'cinema',island:'qixing',arrival:cinemaDoor,points:[]});
  for(const site of fishingSites)add('漁港釣魚',english?site.en:site.name,site.id);
  for(const route of trails)add(route.group,route.name,route.id);
  trails.push({id:parkID,island:parkID,arrival:parkLanding,points:[]});
  trails.push({id:observatory.id,island:observatory.id,arrival:globeLanding,points:[]});
  for(const arrival of [lectern,...fishingSites]){
    trails.push({id:arrival.id??'classroom',island:arrival.area,arrival,points:[]});
  }
  for(const {place,landing} of walkRooms){
    const known=trails.find(route=>route.id===place.id);
    if(known){known.arrival=landing;continue;}
    add('室內入口',place.name,place.id);
    trails.push({id:place.id,place:place.id,island:place.island,arrival:landing,points:[]});
  }
  select.value=trails[0].id;
  for(const stop of walkStops)if(stop.kind==='bus'){
    const id=stopId(stop);
    add('B1 公車站',stop.name,id);
    trails.push({id,name:stop.name,island:stop.area,points:[stop.point]});
  }
  ['環島列車','西灣 B1 公車','阿里山列車','烏來纜車'].forEach((name,i)=>add('沿線觀光',name,rides[i]));
  let riding=false,trail,rideAngle=0,tilt=0,drag=null,stick=null;
  const here=new Option();
  here.hidden=true;
  here.value='current-location';
  select.append(here);
  let shownArea,near,atLift,atGate,inHall;
  const inputs=new Map();
  const interact=get('interact'),feedback=get('feedback'),study=get('study');
  let item,exhibits;
  const markers=scene.walkLandmarks?.isGroup?createFishingMarkers(scene.walkLandmarks):null;
  const railing=createWalkRailings(scene.walkSolids);
  const garden=verandaSite().center;
  const ribbons=[];
  const street=createWalkGround(trails,scene.walkLandmarks,(x,y,z,area)=>
    railing(x,y,z) || verandaBlocks(x,y,z,area) ||
    (area==='soochow' && Math.abs(y-garden.y)<.4 && yardBlocked(x-garden.x,z-garden.z)) ||
    exhibits?.blocked(x,y,z,area) || ((area==='justice'||area==='expression')&&memorialBlocked(x,z)),points=>ribbons.push(points));
  const hall=campusOnApproach(scene.walkLandmarks,street,english);
  const rooms=createWalkRooms(scene.walkLandmarks,hall.ground);
  const ground=rooms.ground;
  if(scene.walkLandmarks?.isGroup)exhibits=createWalkExhibits(scene.walkLandmarks,ground);
  const camera=createWalkCamera(scene.walkSolids,(x,z,h)=>ground.sample(x,z,h,walker.area)?.y,
    feet=>Math.max(hall.indoors?.(feet)??0,rooms.tight(feet)),rooms.clip);
  const walker=freeWalker(ground,camera,{third:readLocal(preference,true),changed:refresh,crowd:walkCrowd(scene)});
  walker.crowdGround=ground;
  const removeMap=walkMinimap(tray,walker,ribbons,()=>inHall==='inside'?walker.openBuilding:null,on);
  walker.lighting=createWalkLighting(rooms,hall);
  const ticket=walkTicket({get,on,walker,scene,ground,focus,embark,land});
  const unbindNeighbours=bindNeighbours({scene,walker,tray,on,english,
    meet:person=>import('./play/passport.js').then(async({passport})=>{
      const book=await passport();
      if(!book.profile.friends.includes(person.id)){
        book.profile.friends.push(person.id);
        book.save();
      }
    }),
    talk:dialogue=>{release();focus();activities.talk(dialogue);},
    enabled:()=>!walker.playOpen&&!riding&&!rooms.inside&&!inHall&&!activities.open&&!walker.ridingLift&&!atGate});
  const rest=document.createElement('button');
  rest.type='button';rest.id='walk-rest';rest.className='map-button';rest.hidden=true;
  const roomTools=document.createElement('div');
  roomTools.className='walk-room-tools';
  study.before(roomTools);
  roomTools.append(rest,study);
  function restLabel(){
    const sitting=walker.pose==='sit';
    const label=sitting?(english?'Stand up':'起身'):(english?'Sit down':'坐下');
    if(rest.textContent!==label)rest.textContent=label;
  }
  function sit(){
    if(rest.hidden)return;
    release();focus();
    walker.setPose(walker.pose==='sit'?null:'sit',.266,walker.heading,rooms.seat(walker.feet,scene.walkResidents,scene.walkStaff,hall.hall));
    restLabel();scene.redrawStreet();
  }
  on(rest,'click',sit);
  function focus(){canvas.focus({preventScroll:true});}
  function location(){
    if(walker.area===parkID)return english?'Sports Park':'共融運動公園';
    if(walker.area===observatory.id)return t(observatory.name);
    return t(groundById.get(walker.area)?.name??(walker.area==='west-bay'?'西灣轉運中心':'九份豎崎路'));
  }
  const bowl={
    id:'garden-bowl', label:english?'Refresh the water':'換一碗清水',
    activate(){
      scene.refillBowl();
      return english?'Fresh water is ready. Give the cat room to come over.':'清水換好了，留點空間讓貓咪自己過來。';
    }
  };
  function visitHere(){
    if(rooms.inside)return visits.action(rooms.inside.id);
    if(byBowl(walker.feet,walker.area))return bowl;
    if(byCinema(walker.feet,walker.area))return visits.action('cinema');
    if(walker.area==='leisure-island'&&nearbyDoor(walker.feet,walker.area)?.id==='garden')return visits.action('garden');
  }
  function showAction(room,activated=false){
    const next=riding?null:visitHere()??hall.interaction?.(walker.feet)??exhibits?.interaction(walker.feet,walker.area)??
      fishing.get(fishingSiteAt(walker.feet,walker.area));
    if(!activated && next?.id===item?.id && room===inHall)return;
    item=next;
    interact.hidden=!item;
    study.hidden=!item?.lesson;
    if(!activated){
      feedback.hidden=!!item||!room;
      if(!feedback.hidden&&rooms.place){
        feedback.textContent=t(rooms.place.name)+' · '+(room==='inside'?t('從原門走出即可回到街道。'):t('靠近自動門即可走入。'));
        return;
      }
      if(!feedback.hidden)feedback.textContent=t(room==='inside'?'走近桌燈、筆記本或講桌試試看。':'從大門直接走進教室。');
    }
    if(item){
      interact.textContent=item.label;
      if(!activated)status.textContent=item.label;
    }
  }
  function activate(){
    if(!item||riding)return;
    release();
    focus();
    if(item.site){
      walker.setPose('fish',.234,item.site.heading);
      scene.redrawStreet();
      return activities.fish(scene.walkReduced,item.site);
    }
    if(item.visit){
      const name=placesById.get(item.visit)?.name;
      return activities.talk(visits.open(item.visit,name,scene.walkReduced,activities.study));
    }
    const note=item.activate();
    showAction(inHall,true);
    feedback.textContent=note;
    feedback.hidden=false;
    status.textContent=note;
    scene.redrawStreet();
    if(item?.id.startsWith('campus-note-'))activities.study(item.topic);
  }
  on(study,'click',()=>{
    if(!item?.lesson||riding)return;
    release();
    focus();
    activities.study(item.topic??item.lesson);
  });
  on(interact,'click',activate);
  function refresh(){
    if(riding)return;
    if(shownArea!==walker.area){
      shownArea=walker.area;
      status.textContent=location();
      reading.textContent=shownArea===parkID?(english?'Everyone has a right to recreation. A level entrance and open sidelines make it easier to join a team.':'每個人都有參與休閒活動的權利。平坦的入口與留空的球場邊線，讓更多人能一起上場。'):walkNote(shownArea,english);
      // Keep the original quick jumps intact when crossing into another area.
      here.textContent=location();
      select.value=shownArea===trail.island?trail.id:here.value;
    }
    ticket.approach();
    const lift=walker.ridingLift?null:ground.liftAt(walker.feet);
    const action=walker.ridingLift?'搭乘電梯中':lift?(lift.y>walker.feet.y?'搭電梯上樓':'搭電梯下樓'):null;
    const hallState=hall.update(walker.feet,scene.walkNight);
    const room=rooms.update(walker.feet,walker.area,scene.walkNight)??hallState;
    walker.insideRoom = room === 'inside';
    walker.openBuilding=rooms.place?.id??(hall.hall?.visible?'campus':null);
    let door=action?null:rooms.inside??nearbyDoor(walker.feet,walker.area);
    if(!action&&!door&&trail.place&&trail.points.length&&trail.island===walker.area&&walker.feet.distanceTo(trail.points.at(-1))<2.6)
      door=placesById.get(trail.place);
    if(walker.area===observatory.id)door=observatory;
    const gate=nearMemorialGate(walker.feet);
    get('play').hidden=!!gate||walker.ridingLift;

    exhibits?.update(walker.feet,walker.area);
    walker.fishingShore=markers?.update(walker.feet,walker.area);
    const seating=room==='inside'||byCinema(walker.feet,walker.area);
    if(rest.hidden===seating)rest.hidden=!seating;
    if(!rest.hidden)restLabel();
    showAction(room);
    if(gate===atGate && (gate || (action===atLift && near===door && room===inHall)))return;
    atGate=gate;
    inHall=room;
    if(gate){
      near=atLift=null;
      place.hidden=place.disabled=false;
      place.textContent=t('轉型正義島導讀');
      place.title=t('此處停止漫遊，請開啟導讀。');
      place.setAttribute('aria-label',place.title+' '+place.textContent);
      status.textContent=place.getAttribute('aria-label');
      return;
    }
    near=door;
    atLift=action;
    place.hidden=!action&&!near;
    place.disabled=walker.ridingLift;
    if(!place.hidden){
      place.textContent=t(near===observatory?'轉動地球儀':action??'查看設施');
      place.title=action?t(action):t(near.name);
      place.setAttribute('aria-label',action?t(action):place.textContent+' · '+t(near.name));
      status.textContent=place.getAttribute('aria-label');
    }else status.textContent=location();
    if(room&&rooms.place){
      status.textContent=t(rooms.place.name)+' · '+(room==='inside'?t('從原門走出即可回到街道。'):t('靠近自動門即可走入。'));
    }else if(room){
      status.textContent=t(room==='inside'?'已進入人權學程教室，從原門走出。':'前方自動門可直接走入人權學程教室。');
      if(near?.id==='campus'){
        place.textContent=t('校園介紹');
        place.setAttribute('aria-label',place.textContent);
      }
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
    const action=walker.onBoard?'直接抵達':riding?'返回步行':null;
    view.textContent=t(action??(walker.third?'第一人稱':'第三人稱'));
    view.title=t(action??(walker.third?'切換至第一人稱':'切換至第三人稱'));
    view.setAttribute('aria-label',view.title);
  }
  function prepare(aboard){
    release();
    walker.setPose(null);
    rest.hidden=true;
    riding=aboard;
    get('play').hidden=aboard;
    for(const id of ['fishbook','scenarios'])select.querySelector('[value="'+id+'"]').disabled=aboard;
    tray.classList.toggle('riding',riding);
    notes.hidden=riding;
    rideView.hidden=!riding;
    pad.hidden=riding;
    if(riding)show(notes,false);
    guide.textContent=walker.onBoard?t('拖曳環視，V 切換視角，E 預約下一站下車。'):
      riding?t('拖曳畫面環視，Home 讓視角回正。選擇返回步行就能接著走。'):walkHelp;
    rideAngle=tilt=0;
    shownArea=near=atLift=atGate=inHall=undefined;
    item=null;
    study.hidden=interact.hidden=feedback.hidden=true;
    if(riding){
      hall.update(null);rooms.update(null);walker.openBuilding=null;walker.insideRoom=false;
      exhibits?.update(null);
      walker.fishingShore=markers?.update(null);
    }
    place.hidden=true;
    updateView();
  }
  function cameraAt(mode){
    scene.composePhoto('auto','auto',0,mode,0,0,rideView.value);
    focus();
  }
  function embark(kind){
    prepare(true);
    rideView.value='passenger';
    cameraAt(kind);
  }
  function land(stop,point){
    prepare(false);
    select.value=stopId(stop);
    trail=trails.find(route=>route.id===select.value);
    if(point)walker.arrive(point);
    else refresh();
    cameraAt('walk');
  }
  function change(resume=false){
    ticket.clear();
    prepare(rides.includes(select.value));
    if(!riding){
      trail=trails.find(route=>route.id===select.value);
      if(resume)refresh();
      else{
        const stop=walkStops.find(s=>stopId(s)===trail.id);
        const point=trail.arrival??(stop&&stopLanding(stop,ground));
        if(point)walker.arrive(point);
        else if(stop?.kind==='bus'){
          status.textContent=t('站點暫時無法通行');
          trail=trails[0];
          walker.select(trail);
        }else walker.select(trail);
      }
    }
    cameraAt(riding?select.value:'walk');
  }
  function toggle(){
    if(walker.onBoard){ticket.finishNow();return;}
    if(riding){select.value=trail.id;change(true);return;}
    walker.setThird(!walker.third);
    storeLocal(preference,walker.third);
    updateView();
    status.textContent=t(walker.third?'第三人稱':'第一人稱');
    scene.redrawStreet();
  }
  function use(fromPlace=false){
    if(item&&!fromPlace)return activate();
    if(walker.ridingLift || ticket.use() || riding)return;
    if(walker.takeLift()){scene.redrawStreet();focus();return;}
    if(atGate){finish();scene.streetIsland(memorialId);return;}
    if(!near)return;
    // Reading a facility is modal. Keep this walker, camera and route alive.
    release();
    scene.streetPlace(near.id);
  }
  rideView.value='driver';
  on(select,'change',()=>{
    if(select.value==='fishbook'||select.value==='scenarios'){
      const practice=select.value==='scenarios';
      select.value=shownArea===trail.island?trail.id:here.value;
      release();focus();
      if(practice)activities.talk(scenarios(english));
      else activities.book();
    }else if(select.value!==here.value)change();
  });
  on(view,'click',toggle);
  on(rideView,'change',()=>{rideAngle=tilt=0;look(0,0);focus();});
  on(get('exit'),'click',overview);
  on(place,'click',()=>use(true));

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
    inputs.clear();walker.stop();drag=stick=null;setStick(0,0);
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
    drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,ready:!touch,scale};
  });
  on(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-e.clientX,dy=e.clientY-drag.y;
    if(!drag.ready&&dx*dx+dy*dy<16)return;
    drag.ready=true;
    look(dx*.006*drag.scale,dy*.005*drag.scale);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  on(canvas,'pointerup',e=>{
    if(!riding&&walker.area===observatory.id&&drag?.id===e.pointerId&&
      Math.hypot(drag.startX-e.clientX,drag.startY-e.clientY)<5&&scene.streetGlobe?.(e.clientX,e.clientY))use(true);
  });
  for(const type of ['lostpointercapture','pointerup','pointercancel']){
    on(canvas,type,e=>{if(drag?.id===e.pointerId)drag=null;});
    on(pad,type,e=>{if(stick?.id===e.pointerId){stick=null;setStick(0,0);}});
  }
  on(document,'keydown',e=>{
    if(walker.playOpen||activities.open||e.target.closest?.('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey||!map.contains(e.target)||e.target.matches('p,select,input,textarea'))return;
    const key=e.key.toLowerCase();
    if(key==='f'&&!get('play').hidden){e.preventDefault();if(!e.repeat)get('play').click();return;}
    if(key==='c'&&!rest.hidden){e.preventDefault();if(!e.repeat)sit();return;}
    if(key==='home'){
      e.preventDefault();
      if(riding){rideAngle=tilt=0;look(0,0);}
      else{release();walker.reset();scene.redrawStreet();}
      return;
    }
    if(key==='v'||key==='e'||key==='p'){
      e.preventDefault();
      if(!e.repeat){
        if(key==='v'){
          if(walker.onBoard){
            rideView.selectedIndex=(rideView.selectedIndex+1)%rideView.options.length;
            rideAngle=tilt=0;
            look(0,0);
            status.textContent=rideView.selectedOptions[0].textContent;
          }else toggle();
        }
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
  let playUI,closed=false;
  on(get('play'),'click',async()=>{
    if(riding||walker.playOpen||activities.open||walker.ridingLift||atGate)return;
    release();
    try{
      const {bindPlay}=await import('./play/ui.js');
      if(closed||riding||walker.playOpen)return;
      playUI??=bindPlay({tray,walker,scene,en:english,button:get('play')});
      playUI.open(near?.id??(byCinema(walker.feet,walker.area)?'cinema':null));
    }catch{
      feedback.hidden=false;
      feedback.textContent=english?'Could not load activities. Please retry.':'活動載入失敗，請再試一次。';
    }
  });
  scene.setStreet(walker,createWalkAvatar);
  tray.hidden=false;
  canvas.setAttribute('aria-describedby','walk-help');
  if(routeId&&trails.some(route=>route.id===routeId))select.value=routeId;
  change();
  if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
  return ()=>{
    closed=true;playUI?.dispose();
    removeMap();
    unbindNeighbours();roomTools.replaceWith(study);setup.abort();activities.dispose();markers?.dispose();ticket.clear();exhibits?.dispose();rooms.dispose();hall.dispose();release();show(help,false);show(notes,false);
    guide.textContent=originalHelp;
    if(describedBy)canvas.setAttribute('aria-describedby',describedBy);
    else canvas.removeAttribute('aria-describedby');
    tray.hidden=true;
    select.replaceChildren();
  };
}

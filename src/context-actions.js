import {groundById,memorialIsland} from './islands.js';
import {places} from './places.js';
import {stations} from './rail-data.js';
import {stationAccess} from './rail-geometry.js';
import {gates,stops} from './west-bay.js';
import {busStops,shuttleStep} from './okinawa.js';
import {scenicViews} from './scenic-views.js';
import {english,t} from './language.js';
import {icon} from './icons.js';

const label=(zh,en)=>english?en:zh;
const walk=id=>({type:'walk',id,title:label('散步','Walk'),symbol:'walk'});
const ride=(id,title)=>({type:'ride',id,title,symbol:id==='train'||id==='forest'?'train':'routes'});
const photo=(id,title=label('取景','Photo'),symbol='camera')=>({type:'photo',id,title,symbol});
const transport=(id,title)=>({type:'transport',id,title,symbol:'map'});
const follow=id=>({type:'follow',id,title:label('跟隨','Follow'),symbol:'discover'});
const profile={type:'person',title:label('近況','Profile'),symbol:'users'};
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;

// Use the actual station platforms, kerbs and shelters as anchors. Updating
// a route or shifting a district moves its shortcuts together with the stop.
function mapStops(){
  const points=[];
  const add=(id,name,point,radius,items)=>points.push({id,name,point,radius,items});
  const rail=[ride('train',label('搭列車','Ride train')),transport('rail',label('查路線','Route'))];
  const bus=[ride('bus',label('搭公車','Ride bus')),transport('west-bay',label('查班次','Times'))];
  const shuttle=[follow('shuttle'),transport('shuttle',label('看路線','Route'))];
  for(const s of stations)add('station-'+s.island,s.name,stationAccess(s).platform,4,rail);
  for(const [i,s] of stops.entries())add('bus-'+s.id,'B1 '+t(s.name),gates[i],s.id==='west-bay'?6:3.5,bus);
  for(const [i,[turn,reach,name]] of busStops.entries()){
    add('shuttle-'+i,'B2 '+t(name),shuttleStep(turn,false,reach,-1.72),2.7,shuttle);
  }
  const special={
    beach:[walk('beach'),photo('sunset',label('拍夕照','Sunset'),'sun')],
    yanbaru:[photo('yanbaru'),walk('yanbaru')],
    qixing:[photo('qixing'),walk('qixing')],
    shamao:[photo('shamao'),ride('cable',label('搭纜車','Cable car'))],
    tashan:[photo('tashan'),ride('forest',label('搭林鐵','Forest train'))],
    hehuan:[photo('hehuan'),photo('cloudbank',label('拍雲海','Cloud sea'),'cloud')],
    lookout:[photo('lookout')]
  };
  for(const [id,site] of scenicViews){
    const [x,,z]=site.center;
    add(id,site.name??label('山徑觀景台','Trail Lookout'),
      {x:site.island.x+x,z:site.island.z+z},id==='lookout'?2.8:9,special[id]);
  }
  const walks=new Set(['campus','school','airport','hospital','villa','villa-east','tower','market','police','fire','village-store']);
  for(const place of places){
    if(scenicViews.has(place.id)||!place.interior&&!special[place.id])continue;
    const {id,name,local,size}=place,g=groundById.get(place.island);
    const items=special[id]??[{type:'interior',id,title:label('室內','Inside'),symbol:'home'}];
    if(walks.has(id))items.push(walk(id));
    add(id,name,{x:g.x+local[0],z:g.z+local[1]},Math.max(2,...size)*.5+1,items);
  }
  return points;
}

// A place selected via "visit" can be offset by the HUD framing. Accept
// that one-shot selection, but release it when the map is panned or left.
export function nearbyContext(){
  const sites=mapStops();
  let pin,previous;
  function pick(focus,scale,targets,followed,hint){
    if(!focus || scale<(hint||pin?1.55:previous?2.55:2.9) ||
        distance2(focus,memorialIsland)<(memorialIsland.radius+4)**2){
      pin=null;
      return null;
    }
    if(hint){
      const site=sites.find(s=>s.id===hint);
      pin=site&&distance2(focus,site.point)<225?{x:focus.x,z:focus.z,site}:null;
    }
    if(pin && !followed && distance2(focus,pin)<1.6**2)return pin.site;
    pin=null;
    // Hide onboard residents, background staff and all non-resident actors.
    if(followed || scale>=4.5){
      let person,score=1.4**2;
      for(const target of targets){
        if(target.hidden || target.person.kind!=='resident')continue;
        if(followed){
          if(target.person.id===followed){ person=target.person;break; }
          continue;
        }
        const d=distance2(focus,target.point)*(previous?.person===target.person ? .55 : 1);
        if(d<score){score=d;person=target.person;}
      }
      if(person){
        if(previous?.person===person && previous.followed===followed)return previous;
        return {id:person.id,person,followed,items:followed?[profile]:[follow(person.id),profile]};
      }
      if(followed)return null;
    }
    let best=null,score=1;
    for(const site of sites){
      const d=distance2(focus,site.point)/(site.radius**2)*(previous===site ? .75 : 1);
      if(d<score){score=d;best=site;}
    }
    return best;
  }
  return (focus,scale,targets=[],followed,hint)=>previous=pick(focus,scale,targets,followed,hint);
}

export function setupContextActions(map,actions){
  const select=nearbyContext();
  const group=document.createElement('div');
  group.id='nearby-actions';
  group.setAttribute('role','group');
  group.setAttribute('aria-labelledby','nearby-caption');
  group.translate=false;
  group.hidden=true;
  map.querySelector('.map-footer').before(group);
  const name=document.createElement('strong');
  name.id='nearby-caption';
  function button(title,symbol){
    const el=document.createElement('button');
    el.className='map-button';
    el.type='button';
    el.innerHTML=icon(symbol,17);
    if(title){
      const text=document.createElement('span');
      text.textContent=title;
      el.append(text);
      el.title=title;
      el.setAttribute('aria-label',title);
    }
    return el;
  }
  const close=button('','close');
  close.classList.add('nearby-close');
  close.title=label('收起附近操作','Dismiss nearby actions');
  close.setAttribute('aria-label',close.title);
  group.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented)return;
    event.preventDefault();
    close.click();
  });
  let shown,shownAt,dismissed;
  close.addEventListener('click',()=>{
    dismissed=shown;
    group.hidden=true;
    map.querySelector('#viewport canvas')?.focus({preventScroll:true});
  });
  function actionButton(item){
    const el=button(item.title,item.symbol);
    const {id,type}=item;
    if(type==='interior')el.dataset.interior=id;
    if(type==='transport'||type==='person')el.setAttribute('aria-haspopup','dialog');
    if(type==='photo'||type==='ride')el.setAttribute('aria-controls','photo-tray');
    if(type==='walk')el.setAttribute('aria-controls','walk-tray');
    el.addEventListener('click',()=>{
      if(type==='walk')actions.walk(id,el);
      if(type==='photo'||type==='ride')actions.photo(id,el,type==='ride');
      if(type==='person')actions.person(shown.person);
      if(type==='transport')actions.transport(id,id==='rail'?shown.id:undefined);
      if(type==='follow')actions.follow(id);
    });
    return el;
  }
  return (focus,scale,targets,followed,hint)=>{
    // Keep the original trigger in the DOM for Escape and keyboard return.
    if(map.classList.contains('taking-photo'))return;
    const item=select(focus,scale,targets,followed,hint);
    if(item===shown && !hint)return;
    // A passer-by must never change a button under a finger or keyboard.
    if(focus && !hint && !followed && scale>=2.55 && shownAt &&
        distance2(focus,shownAt)<1.6**2 && group.matches(':focus-within,:active'))return;
    if(group.contains(document.activeElement))map.querySelector('#viewport canvas')?.focus({preventScroll:true});
    shown=item;
    shownAt=item?{x:focus.x,z:focus.z}:null;
    if(item!==dismissed || hint)dismissed=null;
    group.hidden=!item||!!dismissed;
    if(group.hidden)return;
    name.textContent=item.person?actions.personName?.(item.person)??label('附近居民','Resident'):t(item.name);
    group.replaceChildren(name,...item.items.map(actionButton),close);
  };
}

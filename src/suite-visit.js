import {Vector3} from 'three';
import {createWalkAvatar} from './walk-avatar.js';
import {roomEntry,planRoomPath,usePoint,posePoint} from './suite-layout.js';
import {furnishingById} from './furnishings.js';
import {fieldLesson} from './field-lessons.js';
import {fishJournal} from './fish-journal.js';
import {species} from './fish-species.js';
import {fishingSites} from './fishing-sites.js';

const lessons={read:'housing',computer:'privacy',tv:'expression',plant:'environment',meal:'health',coffee:'labor',pet:'access',collect:'indigenous'};
export function visitRoom(ui,view,{profile,en,room,person,wardrobe}){
  const {get,t,say,tabs,list,signal}=ui;
  const items=room.items.map(p=>furnishingById.get(p.id));
  const title=f=>en?f.en:f.name;
  const actions={
    sleep:t('躺下休息','Lie down'),sit:t('坐下','Sit'),meal:t('享用餐點','Eat a meal'),read:t('翻開書本','Read a book'),
    computer:t('使用電腦','Use computer'),tv:t('切換電視','Switch TV'),change:t('開關衣櫃','Open wardrobe'),
    fridge:t('開關冰箱','Open fridge'),plant:t('澆水','Water plant'),curtain:t('開關窗簾','Draw curtains'),
    light:t('開關燈','Toggle light'),collect:t('整理收藏','Inspect collection'),mirror:t('整理造型','Check outfit'),
    pet:t('整理用品','Arrange supplies'),coffee:t('泡杯咖啡','Brew coffee'),aquarium:t('觀察魚缸','Watch fish'),inspect:t('靠近看看','Inspect')
  };
  const avatar=createWalkAvatar(profile,()=>view.redraw());
  view.scene.add(avatar.group);
  const reduced=document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const feet=new Vector3(roomEntry.x,0,roomEntry.z);
  const switched=new Map();
  let frame=0,animateUntil=0,last=0,heading=0,pose={},standing=null,task=null,path=[];
  const message=t('點地板走動，點家具使用。也可以用方向鍵移動。','Select the floor to walk, or a furnishing to use it. Arrow keys also move.');
  tabs.innerHTML=`<div class="studio-row"><label>${t('前往','Go to')} <select data-dest><option value="-1">${t('門口','Door')}</option>
    ${items.map((f,i)=>`<option value="${i}">${i+1} · ${title(f)}</option>`).join('')}</select></label>
    <button data-use>${t('走過去','Go')}</button></div>
    <div class="studio-row"><button data-rest>${t('起身','Get up')}</button><button data-shade>${t('開關窗簾','Draw curtains')}</button></div>`;
  const select=get('[data-dest]'),use=get('[data-use]'),rest=get('[data-rest]');
  function update(dt=0,distance=0){
    avatar.update(feet,heading,distance,dt,true,reduced,pose);
    view.redraw();
  }
  function stop(){
    path=[];task=null;animateUntil=0;
    if(standing)feet.copy(standing);
    pose={};standing=null;rest.disabled=true;
    cancelAnimationFrame(frame);frame=last=0;
  }
  function signedPoint(i){
    const action=items[i].action;
    if(avatar.usesWheelchair||!['meal','computer','read'].includes(action))return i;
    const a=room.items[i];
    const near=room.items.map((p,k)=>({k,d:Math.hypot(p.x-a.x,p.z-a.z)}))
      .filter(e=>items[e.k].action==='sit'&&(action==='read'||e.d<1.5))
      .sort((u,v)=>u.d-v.d);
    return near[0]?.k??i;
  }
  function lesson(key){
    const page=fieldLesson(key,en);
    if(!page)return;
    const el=document.createElement('section');
    el.className='studio-lesson';
    el.innerHTML=`<h3>${page.title}</h3><p>${page.concept}</p><strong>${page.question}</strong>`;
    const answer=document.createElement('p');
    answer.setAttribute('role','status');
    for(const [n,choice] of page.choices.entries()){
      const button=document.createElement('button');button.textContent=choice.text;
      button.onclick=()=>{
        answer.textContent=(page.answer===n?t('答對了。','Correct. '):t('再想一想。','Try again. '))+choice.why;
        answer.scrollIntoView({block:'nearest'});
      };
      el.append(button);
    }
    const link=document.createElement('a');
    link.href=page.url;link.rel='noopener noreferrer';link.target='_blank';link.textContent=page.source+' ↗';
    el.append(answer,link);
    list.append(el);
  }
  function describe(i){
    const f=items[i];
    list.replaceChildren();
    if(!f){
      list.innerHTML=`<h3>${t('房間漫遊','Room walk')}</h3><p>${message}</p><div class="studio-pills"></div>`;
      for(const action of ['sit','read','sleep','computer','plant','meal','tv','light','change','aquarium']){
        const n=items.findIndex(item=>item.action===action);
        if(n<0)continue;
        const b=document.createElement('button');b.textContent=actions[action];b.onclick=()=>go(n);
        list.lastElementChild.append(b);
      }
    }else{
      const key=f.action;
      list.innerHTML=`<h3>${title(f)} · ${actions[key]}</h3>`;
      if(key==='mirror'||key==='change'){
        if(profile?.id===person.id&&person.design){
          const b=document.createElement('button');b.textContent=t('進入造型室','Open wardrobe');
          b.onclick=()=>{ui.close();wardrobe();};list.append(b);
        }else list.insertAdjacentHTML('beforeend',`<p>${t('只有認領者能更換這位居民的穿搭。','Only the resident’s owner may change this outfit.')}</p>`);
      }
      if(key==='aquarium'){
        const book=fishJournal(species,fishingSites);
        const recorded=species.filter(f=>book.entry(f.id));
        const fish=recorded.length?recorded:species.filter(f=>f.id==='clown');
        list.insertAdjacentHTML('beforeend',`<p>${recorded.length?t('已記錄的臺灣魚種','Fish from your journal'):t('礁岸觀察','Reef study')}</p>`);
        for(const fishType of fish){
          const note=document.createElement('p');
          note.textContent=title(fishType)+' · '+fishType.tip[Number(en)];
          list.append(note);
        }
      }
      if(lessons[key])lesson(lessons[key]);
    }
    list.scrollTop=0;
  }
  function activate({i,at,landing}){
    if(i<0){
      say(message);describe(-1);return;
    }
    const f=items[i],action=f.action;
    heading=landing.heading;
    const chair=items[at]?.action==='sit',bed=action==='sleep';
    if(bed||(chair&&!avatar.usesWheelchair)){
      const p=posePoint(room,at);
      if(p){
        standing=feet.clone();feet.set(p.x,p.y,p.z);heading=p.heading;
        pose={anchored:true,seatHeight:p.seat,sit:bed?0:1};
      }
    }
    if(['read','computer','meal','plant'].includes(action))pose.pose=action;
    if(action==='coffee'||action==='fridge')pose.pose='meal';
    if(bed)pose.pose='sleep';
    if(pose.pose&&!reduced)animateUntil=performance.now()+2400;
    const on=!(switched.get(i)??(action==='light'&&view.night));
    if(action==='curtain')view.curtains();
    else {switched.set(i,on);view.setActive(i,on);}
    rest.disabled=false;
    const toggle=['tv','light','change','fridge','computer'].includes(action);
    say(title(f)+' · '+(toggle?(on?t('已開啟','On'):t('已關閉','Off')):avatar.usesWheelchair&&chair?t('在旁休息','Resting alongside'):actions[action]));
    describe(i);
  }
  function tick(now){
    if(signal.aborted)return;
    const dt=Math.min(.08,(now-last)/1000||.016);last=now;
    let distance=0;
    while(path.length){
      const {x,z}=path[0],dx=x-feet.x,dz=z-feet.z,d=Math.hypot(dx,dz);
      if(d<.001){path.shift();continue;}
      heading=Math.atan2(dx,-dz);
      const amount=reduced?d:Math.min(d,dt*2.55);
      feet.x+=dx*amount/d;feet.z+=dz*amount/d;distance+=amount;
      if(amount===d)path.shift();
      if(!reduced)break;
    }
    if(!path.length&&task){activate(task);task=null;distance=0;}
    update(dt,distance);
    if(path.length||distance||now<animateUntil)frame=requestAnimationFrame(tick);
    else frame=last=0;
  }
  function go(i,point=roomEntry){
    stop();
    const at=i<0?-1:signedPoint(i);
    const landing=i<0?point:usePoint(room,at,feet);
    const steps=landing&&planRoomPath(room,feet,landing);
    if(!steps){say(t('這裡無法通行，請選擇旁邊的空地。','Blocked. Select an open floor tile.'),true);update();return;}
    view.mark(at);
    select.value=String(i);use.textContent=actions[items[i]?.action]??t('走過去','Go');
    task={i,at,landing};path=steps;
    say(i<0?t('走動中','Walking'):t('正在前往','Walking to ')+title(items[i]));
    if(reduced)tick(performance.now());else frame=requestAnimationFrame(tick);
  }
  get('[data-shade]').onclick=()=>say(view.curtains()?t('已拉開窗簾','Curtains open'):t('已拉上窗簾','Curtains drawn'));
  select.onchange=()=>{use.textContent=actions[items[+select.value]?.action]??t('走過去','Go');};
  use.onclick=()=>go(+select.value);
  rest.onclick=()=>{stop();view.mark(-1);update();describe(-1);say(message);};
  ui.el.addEventListener('keydown',e=>{
    if(e.target.matches('select,input,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
    const k=e.key.toLowerCase(),step={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]}[k];
    if(!step)return;
    e.preventDefault();stop();
    go(-1,{x:feet.x+step[0]*.38,z:feet.z+step[1]*.38});
  });
  signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);avatar.dispose();},{once:true});
  stop();update();describe(-1);say(message);
  return {go};
}

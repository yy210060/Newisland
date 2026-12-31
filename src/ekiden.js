import {Group} from 'three';
import {english as en} from './language.js';
import {teams,races,standings} from './ekiden-clock.js';
import {course,stopName} from './ekiden-course.js';
import {relayCast} from './ekiden-cast.js';
import './ekiden.css';

const words=(zh,english)=>en?english:zh;
const stamp=time=>new Date(time+8*3600000).toISOString().slice(11,19);
const legLabel=i=>en?`Leg ${i}`:`第 ${i} 棒`;
const name=team=>teams[team][Number(en)];
function scorecard(map,race,path,visit){
  const button=document.createElement('button');
  button.type='button';button.id='relay-open';button.className='map-button';
  button.dataset.map3d='';button.setAttribute('aria-haspopup','dialog');
  const title=en?race.en:race.title;
  button.setAttribute('aria-label',words('驛傳賽況與跟拍','Relay standings and follow camera'));
  button.title=title;
  button.innerHTML=`<svg width="22" height="23" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b0311c" d="M5 4Q10 0 15 4T23 4L21 15Q18 17 13 14T4 15Z"/><path fill="none" stroke="#fff5d3" stroke-width="2.5" d="M6 7L20 12"/><path stroke="currentColor" stroke-width="2.8" stroke-linecap="round" d="M5 3L2 22"/></svg><span>${words('驛傳','Relay')}</span>`;
  map.querySelector('.map-hud-left').append(button);
  const sheet=document.createElement('dialog');
  sheet.id='relay-card';sheet.setAttribute('aria-labelledby','relay-title');
  const gates=path.stops.slice(0,race.id===1?-1:undefined);
  sheet.innerHTML=`<div class="relay-lead">
    <small>2027 · 01 / 0${race.id}　${words('限定賽事','ISLAND RELAY')}</small>
    <h2 id="relay-title">${title}</h2>
    <button type="button" data-close aria-label="${words('關閉','Close')}" autofocus>×</button>
    <p>${race.from} – ${race.to}　${words('台灣時間・預計首隊抵達','Taipei · Estimated first finish')}</p></div>
    <div class="relay-body">
    <p>${words('島上六支隊伍依賽程模擬，沿途會繞圈。','Six fictional teams run laps on an island schedule.')}
    <a target="_blank" rel="noopener noreferrer" href="${race.source}">${words('官方賽事資訊（日文）','Official event (Japanese)')} ↗</a></p>
    ${race.id===1?'':`<button type="button" data-gate="island">${words('俯瞰箱根島・山道與蘆之湖','See Hakone Island · Pass and Lake Ashi')}</button>`}
    <h3>${words('跟拍隊伍','Follow a team')} <time></time></h3>
    <div class="relay-teams">${teams.map(([,,tint],i)=>`<button data-team="${i}" type="button"><i aria-hidden="true" style="background:#${tint.toString(16).padStart(6,'0')}"></i><b>${name(i)}</b><span></span><strong aria-hidden="true">›</strong></button>`).join('')}</div>
    <h3>${words('沿途觀賽','Watch from the course')}</h3>
    <div class="relay-gates">${gates.map((id,i)=>`<button data-gate="${i}" type="button">${stopName(id,en)}</button>`).join('')}</div>
    <button type="button" data-home>${words('回到群島全景','Return to overview')}</button></div>`;
  map.append(sheet);
  const rows=Array.from(sheet.querySelectorAll('[data-team] span')),time=sheet.querySelector('time');
  function refresh(now){
    time.textContent=stamp(now);
    for(const {team,leg,finish,progress} of standings(race,now)){
      const text=now<race.start?words('起跑前','At start'):now>=finish?words('完賽 ','Finish ')+stamp(finish):
        legLabel(race.offset+leg+1)+' → '+stopName(path.stops[leg+1],en);
      const row=rows[team];
      if(row.textContent!==text)row.textContent=text;
      row.parentElement.style.setProperty('--progress',(progress/path.roads.length*100).toFixed(2)+'%');
    }
  }
  let timer;
  function open(){
    if(sheet.open||button.hidden)return;
    refresh(Date.now());sheet.showModal();sheet.scrollTop=0;
    timer=setInterval(()=>refresh(Date.now()),1000);
  }
  button.onclick=open;
  sheet.onclose=()=>{clearInterval(timer);button.focus({preventScroll:true});};
  sheet.onkeydown=e=>e.stopPropagation();
  sheet.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    sheet.close();
    if(b.hasAttribute('data-team'))visit(+b.dataset.team);
    if(b.hasAttribute('data-gate'))visit(null,b.dataset.gate==='island'?-1:+b.dataset.gate);
    if(b.hasAttribute('data-home'))visit(null);
  };
  return {open,button,dispose(){
    clearInterval(timer);sheet.onclose=null;if(sheet.open)sheet.close();sheet.remove();button.remove();
  }};
}

export function buildRelay(day,{scene,map,visit},hill,island){
  const race=races[day-1],path=course(race,hill);
  const group=new Group();group.name='ekiden';group.userData.ekiden=true;
  const shore=island?.buildHakone();
  if(shore)group.add(shore);
  const mills=shore?[1,2].map(i=>scene.getObjectByName('offshore-turbine-'+i)).filter(Boolean).map(obj=>[obj,obj.visible]):[];
  const cast=relayCast(group,race,path);
  const card=scorecard(map,race,path,(team,stop)=>{
    // A reduced-motion viewer can request a new still without auto-tracking.
    if(team!==null)cast.frame(Date.now(),0);
    visit(team,stop);
  });
  let lastTime,night,wasVisible;
  function frame(now,seconds,visible,showButton,running,dark){
    if(visible!==wasVisible){
      group.visible=wasVisible=visible;
      for(const [obj,initial] of mills)obj.visible=!visible&&initial;
    }
    if(card.button.hidden===showButton)card.button.hidden=!showButton;
    if(!visible)return;
    if(shore&&night!==dark){night=dark;shore.userData.setNight(dark);}
    if(lastTime===undefined||running&&(now-lastTime>=32||now<lastTime)){
      lastTime=now;
      cast.frame(now,seconds);
    }
  }
  scene.add(group);
  return {group,cast,stops:path.stops,open:card.open,frame,dispose(){
    card.dispose();cast.dispose();group.removeFromParent();shore?.userData.dispose();
    for(const [obj,initial] of mills)obj.visible=initial;
  }};
}

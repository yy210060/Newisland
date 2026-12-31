import {english,t} from './language.js';
import {escapeHtml as esc} from './ui.js';
import {residents} from './citizens.js';
import {placesById} from './places.js';
import {canDesign} from './look-design.js';
import {residentPortrait} from './resident-portraits.js';
import {defaultRoom,roomSize} from './suite-layout.js';
import {furnishingById,palettes} from './furnishings.js';
import {joinRoster,nextNeighbour} from './join-roster.js';
import './join-panel.css';

const say=(zh,en)=>english?en:zh;
const interests={
  reading:say('閱讀','Books'),nature:say('植栽','Plants'),music:say('音樂','Music'),
  games:say('電玩','Gaming'),art:say('美術','Art'),cooking:say('烹飪','Cooking'),
  travel:say('旅行','Travel'),sport:say('運動','Sports')
};
const moments={
  reading:say('在窗邊翻幾頁書，或帶一本到海邊讀。','Read a few pages by the window or take a book to the shore.'),
  nature:say('早晨替窗邊的盆栽澆水，傍晚到海邊散步。','Water the plants in the morning and take a walk at sunset.'),
  music:say('留一個角落給樂器，回家慢慢練習。','Make room for an instrument and practise at home.'),
  games:say('喜歡在書桌前打電玩，也常到遊樂場走走。','Play at the desk and take a break at the amusement park.'),
  art:say('出門帶著速寫本，回家把畫掛上牆。','Sketch on the go and hang a new drawing on the wall.'),
  cooking:say('到市場尋找當季食材，回家和鄰居共享晚餐。','Find ingredients at the market and share supper with a neighbour.'),
  travel:say('出門探索陌生的小路，回家收藏旅行紀念品。','Explore unfamiliar paths and collect souvenirs from trips.'),
  sport:say('喜歡到球場練習，也想找人一起接力。','Practise on the court or find teammates for a relay.')
};
const colours=['#d7e9dc','#f4ddbd','#d7e7ee','#e3def1','#f3dbd3','#e4e9c8'];

// A light floor plan uses the very same item IDs, measurements and coordinates
// as the full room. No WebGL or full furniture models until a room is opened.
function roomPreview(person){
  const room=person.roomDesign??defaultRoom(person);
  const palette=palettes.find(p=>p.id===room.theme);
  const [w,h]=roomSize;
  const shapes=room.items.map(p=>{
    const f=furnishingById.get(p.id);
    if(f.mount==='wall'||f.mount==='ceiling'||p.on!=null)return '';
    const color=p.color??({bed:palette.accent,seat:palette.accent,plant:'#487655',lamp:'#ffebac',object:palette.curtain}[f.category]??palette.wood);
    const shape=f.category==='plant'?'<circle r=".265" fill="#42845c" stroke="#d5e9a2" stroke-width=".08"/>':
      `<rect x="${-f.w/2}" y="${-f.d/2}" width="${f.w}" height="${f.d}" rx=".10" fill="${color}" stroke="#594633" stroke-width=".055"/>
        ${f.category==='bed'?'<rect x="-.62" y="-.98" width="1.24" height=".43" rx=".1" fill="#fff8e0"/>':''}`;
    return `<g transform="translate(${p.x} ${p.z})rotate(${-p.r*90})">${shape}</g>`;
  });
  return `<svg viewBox="${-w/2} ${-h/2} ${w} ${h}" aria-hidden="true" style="background:${room.floor}">
    <path d="M-5 2.8V-2.65H5V2.8" fill="none" stroke="${palette.wood}" stroke-width=".32"/>
    <path d="M-1.1-2.65H1.1" stroke="#aae1ef" stroke-width=".3"/>${shapes.join('')}</svg>
    <span>${say('看房間','Visit room')} · ${english?palette.en:palette.name}</span><b aria-hidden="true">→</b>`;
}

const pageSize=6;
const hobby=p=>interests[p.studioInterest]??t(p.interest);
export function createJoinPanel({present,residentName,button}){
  let filter='',selected;
  function profileCard(person,record){
    const own=record?.mine,id=person.id;
    const address=t(placesById.get(person.home)?.name??'')+' · '+(person.floor+1)+'F · '+person.room;
    const badge=own?say('已認領','Yours'):say('等待認領','Available');
    const description=own?address:moments[person.studioInterest]??t(person.job.name);
    const room=person.homeKey?'visit-suite':'resident-room';
    const actions=own?
      (canDesign(person)?button(say('角色造型室','Character studio'),'style-studio',id,'primary'):'')+
      button(say('自由布置房間','Room studio'),'home-studio',id)+button(say('一起活動','Play together'),'join-play',id):
      button(say('認領居民','Claim resident'),'join-claim',id)+
      (canDesign(person)?button(say('先試造型','Try a look'),'join-try',id,'primary'):button(say('認識角色','Meet resident'),'person',id,'primary'));
    const hasPlan=person.homeKey==='default'||person.roomDesign;
    const visit=hasPlan?roomPreview(person):say('查看我的房間','View my room')+' →';
    return `<div class="join-card">
      <div class="join-summary">
        ${residentPortrait(person,record?.outfit,true)}
        <div><small>${badge}　·　${esc(hobby(person))}</small>
          <h3 id="join-name">${esc(residentName(person))}</h3><p>${esc(description)}</p>
        </div>
      </div>
      <div class="join-actions">${actions}</div>
      <button type="button" class="join-visit" data-community="${room}" data-value="${id}">${visit}</button>
    </div>`;
  }
  function show(profiles,state){
    const roster=joinRoster(residents,profiles,state,filter);
    const {own,available,choices}=roster;
    const title=own?say('我的居民','My resident'):say('加入人權島','Join the island');
    const mount=content=>present(title,`<div id="join-panel" translate="no">${content}</div>`,'joining',true);
    if(state==='loading')return mount('<p role="status">'+say('正在讀取居民…','Loading residents…')+'</p>');
    if(state==='error')return mount('<p role="status">'+say('名冊暫時無法連線。','The roster is unavailable.')+'</p>'+button(say('再試一次','Try again'),'join-retry'));
    if(own){
      mount(profileCard(own,profiles.get(own.id))+`<div class="join-actions join-more">
        ${button(say('跟著走','Follow'),'follow',own.id)}
        ${button(say('生活手記','Journal'),'journal',own.id)}
        ${button(say('島幣帳本','Ledger'),'ledger',own.id)}
        ${button(say('居民資料','Profile'),'person',own.id)}
      </div>`);
      return;
    }
    if(roster.state==='full')return mount('<p>'+say('目前所有居民都已有人認領。','All residents have been claimed.')+'</p>'+button(say('瀏覽名冊','View roster'),'directory','claimed'));
    filter=roster.filter;
    mount(`<div id="join-selection"></div>
      <div class="join-pick">
        <label>${say('興趣','Interest')}
          <select id="join-filter"><option value="">${say('全部','All')}</option>
          ${choices.map(k=>`<option value="${k}">${interests[k]}</option>`).join('')}</select></label>
        <button type="button" id="join-shuffle">${say('隨機遇見一位','Surprise me')}</button>
      </div>
      <div id="join-list" role="group" aria-label="${say('選擇待認領的居民','Choose an available resident')}"></div>
      <div id="join-pages"><button type="button" data-step="-1">${say('上一頁','Prev')}</button>
        <span></span><button type="button" data-step="1">${say('下一頁','Next')}</button></div>
      <p class="join-note">${say('試穿和看房不會建立認領。每個瀏覽器可以認領一位居民。','Try a look or visit a room before deciding. You can claim one resident per browser.')}</p>`);
    const root=document.getElementById('join-panel');
    const get=sel=>root.querySelector(sel);
    const select=get('#join-filter'),shuffle=get('#join-shuffle'),pages=get('#join-pages'),list=get('#join-list');
    let people,offset;
    function choose(index,announce=true){
      selected=people[index].id;
      get('#join-selection').innerHTML=profileCard(people[index]);
      const start=Math.floor(index/pageSize)*pageSize;
      if(start!==offset){
        offset=start;
        list.innerHTML=people.slice(start,start+pageSize).map((person,i)=>
          `<button type="button" data-join-person="${person.id}" data-index="${start+i}" style="--join-bg:${colours[i]}">
            ${residentPortrait(person,null,true)}<b>${esc(residentName(person))}</b><small>${esc(hobby(person))}</small></button>`).join('');
      }
      for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.joinPerson===selected));
      pages.hidden=people.length<=pageSize;
      pages.querySelector('span').textContent=(start+1)+'–'+Math.min(people.length,start+pageSize)+' / '+people.length;
      shuffle.disabled=people.length===1;
      if(announce){
        document.getElementById('dialog-announcement').textContent=residentName(people[index])+' · '+hobby(people[index]);
        if(root.getBoundingClientRect().top<root.closest('dialog').getBoundingClientRect().top){
          get('#join-name').setAttribute('tabindex','-1');
          get('#join-name').focus();
        }
      }
    }
    function applyFilter(announce){
      filter=select.value;
      people=available.filter(p=>!filter||filter===p.studioInterest);
      offset=-1;
      choose(Math.max(0,people.findIndex(p=>p.id===selected)),announce);
    }
    select.value=filter;applyFilter(false);
    select.onchange=()=>{selected=undefined;applyFilter(true);};
    shuffle.onclick=()=>{
      const current=people.findIndex(p=>p.id===selected);
      choose(nextNeighbour(people.length,current));
    };
    pages.onclick=e=>{
      const b=e.target.closest('[data-step]');if(!b)return;
      const next=offset+Number(b.dataset.step)*pageSize;
      choose(next<0?Math.floor((people.length-1)/pageSize)*pageSize:next>=people.length?0:next);
    };
    list.onclick=e=>{
      const b=e.target.closest('[data-join-person]');if(b)choose(Number(b.dataset.index));
    };
  }
  return {show};
}

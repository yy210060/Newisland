import {lookOptions,occasionLook} from './look-design.js';
import {identityKeys,interests,temperaments,occasions,presetStyle} from './studio-data.js';
import {buildLookPreview} from './look-preview.js';
import {studioShell} from './studio-shell.js';

const modes=['daily',...occasions];
const groups=['body','head','clothes','extras','life'];
const profile=[
  {key:'interest',zh:'居家興趣',en:'At home',choices:interests.map((id,i)=>({id,zh:['閱讀','植栽','音樂','電玩','美術','烹飪','旅行','運動'][i],
    en:['Books','Plants','Music','Gaming','Art','Cooking','Travel','Sports'][i]}))},
  {key:'character',zh:'個性',en:'Personality',choices:temperaments.map((id,i)=>({id,zh:['沉靜','好奇','外向','細心'][i],
    en:['Quiet','Curious','Outgoing','Careful'][i]}))}
];
export function styleStudio({person,en,initial,apply,draft}){
  const t=(a,b)=>en?b:a;
  const start=initial??presetStyle(person);
  let preview,mode='daily',tab='body';
  const state=studioShell({kind:'style',en,title:t('角色造型室','Character studio'),subtitle:t('東吳人權島　／　衣櫃','SOOCHOW   /   WARDROBE'),
    saveLabel:draft?t('帶回認領單','Use on form'):t('儲存造型','Save look'),initial:start,
    apply:next=>apply(next,preview?.snapshot?.()),onClose:()=>preview?.dispose()});
  const {tools,tabs,list,get}=state;
  const text=option=>en?option.en:option.zh;
  const look=()=>occasionLook(state.state.daily,mode,state.state);
  const headings=t(['身形','頭部','服裝','配飾','喜好'],['Body','Face','Outfit','Extras','Likes']);
  const occasionLabels={
    daily:t('日常','Daily'),rain:t('雨天','Rain'),cold:t('天冷','Cold'),
    sport:t('運動','Sport'),night:t('睡衣','Sleep'),swim:t('游泳','Swim')
  };
  tools.innerHTML=`<button data-turn="-35" aria-label="${t('向左轉','Turn left')}">↶</button>
    <select aria-label="${t('試動作','Pose')}" data-pose><option value="stand">${t('站立','Stand')}</option>
    <option value="walk">${t('走路','Walk')}</option><option value="sit">${t('坐下','Sit')}</option></select>
    <button data-turn="35" aria-label="${t('向右轉','Turn right')}">↷</button>`;
  tools.querySelectorAll('button').forEach(button=>button.onclick=()=>preview?.turn(+button.dataset.turn));
  get('[data-pose]').onchange=e=>preview?.pose(e.target.value);
  tabs.innerHTML=`<div class="studio-row"><label>${t('穿搭','Outfit')} <select data-mode>${modes.map(m=>`<option value="${m}">${occasionLabels[m]}</option>`).join('')}</select></label>
    <button data-reset>${t('還原這套','Reset outfit')}</button></div>
    <div class="studio-switch">${groups.map((key,i)=>`<button data-tab="${key}">${headings[i]}</button>`).join('')}</div>`;
  function note(){
    state.say(draft?t('預覽不會公開，確認認領後才會套用。','Private preview until you confirm the claim.'):
      t('身形與五官會套用到全部穿搭。','Body and face are shared across outfits.'));
  }
  function update(){
    const current=look();
    for(const btn of list.querySelectorAll('[data-key]')){
      const {key,value}=btn.dataset;
      btn.setAttribute('aria-pressed',String((current[key]??state.state[key])===value));
    }
    preview?.update(current);
  }
  function choose(key,id){
    const next=structuredClone(state.state);
    if(tab==='life')next[key]=id;
    else if(identityKeys.includes(key)){
      next.daily[key]=id;
      for(const m of occasions)if(next[m])next[m][key]=id;
    }else next[mode]={...look(),[key]:id};
    state.set(next);update();
    const entry=[...lookOptions,...profile].find(f=>f.key===key);
    state.say(text(entry)+' · '+text(entry.choices.find(c=>c.id===id)));
  }
  function page(){
    for(const btn of tabs.querySelectorAll('[data-tab]'))btn.setAttribute('aria-pressed',String(btn.dataset.tab===tab));
    const fields=tab==='life'?profile:lookOptions.filter(f=>f.group===tab);
    list.innerHTML=fields.map(f=>`<fieldset><legend>${text(f)}</legend>
      <div class="studio-pills">${f.choices.map(c=>`<button data-key="${f.key}" data-value="${c.id}">${c.color?`<i class="studio-chip" style="--chip:${c.color}"></i>`:''}${text(c)}</button>`).join('')}</div></fieldset>`).join('');
    list.scrollTop=0;
    update();
  }
  list.onclick=e=>{const btn=e.target.closest('[data-key]');if(btn)choose(btn.dataset.key,btn.dataset.value);};
  tabs.onclick=e=>{
    const key=e.target.closest('button')?.dataset.tab;
    if(key){tab=key;page();note();}
  };
  get('[data-mode]').onchange=e=>{
    mode=e.target.value;tab='clothes';page();
    state.say(mode==='daily'?t('日常穿搭','Daily outfit'):t('這套穿搭會在相應場合自動換上。','Worn automatically on this occasion.'));
  };
  get('[data-reset]').onclick=()=>{
    const next=structuredClone(state.state);
    if(mode==='daily'){
      for(const key of Object.keys(next.daily))if(!identityKeys.includes(key))next.daily[key]=start.daily[key];
    }else delete next[mode];
    state.set(next);update();note();
  };
  note();page();
  state.restore=()=>{update();note();};
  void buildLookPreview(state.view,{...person,wardrobe:null},look()).then(model=>{
    if(!state.el.isConnected){model?.dispose();return;}
    if(!model)throw Error();
    preview=model;update();preview.pose(get('[data-pose]').value);
  }).catch(()=>state.say(t('3D 預覽無法載入，仍可用選項編輯。','Preview unavailable. The controls still work.'),true));
  return state;
}

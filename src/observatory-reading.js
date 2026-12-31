import {escapeHtml as esc} from './ui.js';
import {textBlockAttributes} from './text-selection.js';
import {compareRegions,evidence,recordRead,sourceLink} from './observatory-evidence.js';
import {catalog} from './observatory-catalog.js';

const headings={
  context:['背景與觀點','Background and perspectives'],rights:['權利與國際規範','Rights and standards'],
  question:['想一想','Consider this'],action:['延伸行動','Try this'],scene:['展景口述','Scene description']
};
export function storyText(story,en,selectable=false){
  const tr=(zh,english)=>en?english:zh;
  const tag='h4',attr=selectable?' '+textBlockAttributes:'';
  const section=(heading,copy)=>'<'+tag+attr+'>'+heading+'</'+tag+'><p'+attr+'>'+esc(copy)+'</p>';
  const note=story.category==='conflict'
    ?'<p class="profile-note"'+attr+'>'+tr('內容提及武裝衝突與流離失所，可略過本篇。','This story mentions armed conflict and displacement. You may skip this reading.')+'</p>':'';
  const proof=evidence(story,en);
  return note+'<p class="detail-meta"'+attr+'>'+tr('主要資料日期','Primary source date')+' · '+esc(story.date)+'</p>'+
    section(tr('事件紀錄','What happened'),story.lead)+
    Object.entries(headings).map(([key,labels])=>section(tr(...labels),story[key])).join('')+
    '<p'+attr+'>'+tr('建築與人物為教學示意，取材自當地景觀。','This teaching model is inspired by local landmarks.')+'</p>'+
    (proof?'<'+tag+attr+'>'+tr('查證提示','Check the evidence')+'</'+tag+'><p class="geo-proof"'+attr+'>'+esc(proof)+'</p>':'')+
    '<'+tag+attr+'>'+tr('查閱原始資料','Original sources')+'</'+tag+'><ul>'+
    story.sources.map(ref=>'<li>'+sourceLink(ref,en)+'</li>').join('')+'</ul>';
}
export function textExhibits({items,recommended,archives},english){
  const tr=(zh,en)=>english?en:zh;
  function article(s,past){
    const badge=past?tr('歷屆展覽','Archive'):s.id===recommended?tr('本期推薦','Featured'):'';
    return '<details data-exhibit="'+esc(s.key??s.id)+'"><summary>'+esc((badge?badge+' · ':'')+s.name+' · '+s.title)+'</summary>'+
      '<h3 '+textBlockAttributes+'>'+esc(s.name+' · '+s.title)+'</h3>'+storyText(s,english,true)+'</details>';
  }
  return [...items].sort((a,b)=>Number(b.id===recommended)-Number(a.id===recommended)).map(row=>article(row,false)).join('')+
    archives.map(row=>article(row,true)).join('');
}
const watchers=new WeakMap();
export async function refreshExhibits(english){
  const list=document.querySelector('#text-exhibitions');
  if(!list)return;
  const shelf=await catalog(english);
  const markup=textExhibits(shelf,english);
  // Never close an article while a keyboard or screen reader user is reading it.
  if(list.querySelector('[open]')||list.contains(document.activeElement))return;
  watchers.get(list)?.abort();
  const controller=new AbortController();
  watchers.set(list,controller);
  list.innerHTML=markup;
  const {items,archives,recommended}=shelf;
  list.addEventListener('toggle',({target})=>{
    if(!target.open||!target.dataset.exhibit)return;
    const s=[...items,...archives].find(item=>item.key===target.dataset.exhibit);
    if(s)recordRead(target,s);
  },{capture:true,signal:controller.signal});
  if(items.length<2)return;
  const label=english?'Compare regions':'跨區對讀';
  list.insertAdjacentHTML('afterbegin','<details><summary data-compare>'+label+
    '</summary><div class="geo-comparison"></div></details>');
  const details=list.firstElementChild,box=details.querySelector('.geo-comparison');
  details.ontoggle=()=>{
    if(!details.open||box.firstChild)return;
    box.innerHTML='<h3 '+textBlockAttributes+'>'+label+'</h3><div></div>';
    compareRegions(box.lastChild,items,items.find(s=>s.id===recommended),english,true);
  };
}

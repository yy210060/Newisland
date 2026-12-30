import {escapeHtml as esc, externalLink} from './ui.js';
import {textBlockAttributes} from './text-selection.js';
import {catalog} from './observatory-catalog.js';

const headings={
  context:['背景與觀點','Background and perspectives'],rights:['權利與國際規範','Rights and standards'],
  question:['想一想','Consider this'],action:['延伸行動','Try this'],scene:['展景口述','Scene description']
};
export function storyText(story,en,selectable=false){
  const tr=(zh,english)=>en?english:zh;
  const tag=selectable?'h4':'h3',attr=selectable?' '+textBlockAttributes:'';
  const section=(heading,copy)=>'<'+tag+attr+'>'+heading+'</'+tag+'><p'+attr+'>'+esc(copy)+'</p>';
  const note=story.category==='conflict'
    ?'<p class="profile-note"'+attr+'>'+tr('內容提及武裝衝突與流離失所，可略過本篇。','This story mentions armed conflict and displacement. You may skip this reading.')+'</p>':'';
  return note+'<p class="detail-meta"'+attr+'>'+tr('主要資料日期','Primary source date')+' · '+esc(story.date)+'</p>'+
    section(tr('事件紀錄','What happened'),story.lead)+
    Object.entries(headings).map(([key,labels])=>section(tr(...labels),story[key])).join('')+
    '<p'+attr+'>'+tr('建築與人物為教學示意，取材自當地景觀。','This teaching model is inspired by local landmarks.')+'</p>'+
    '<'+tag+attr+'>'+tr('查閱原始資料','Original sources')+'</'+tag+'><ul>'+
    story.sources.map(({label,url})=>'<li>'+externalLink([label,url],'source-link')+'</li>').join('')+'</ul>';
}
export function textExhibits({items,recommended,archives},english){
  const tr=(zh,en)=>english?en:zh;
  function article(s,past){
    const badge=past?tr('歷屆展覽','Archive'):s.id===recommended?tr('本期推薦','Featured'):'';
    return '<details><summary>'+esc((badge?badge+' · ':'')+s.name+' · '+s.title)+'</summary>'+
      '<h3 '+textBlockAttributes+'>'+esc(s.name+' · '+s.title)+'</h3>'+storyText(s,english,true)+'</details>';
  }
  return [...items].sort((a,b)=>Number(b.id===recommended)-Number(a.id===recommended)).map(row=>article(row,false)).join('')+
    archives.map(row=>article(row,true)).join('');
}
export async function refreshExhibits(english){
  const list=document.querySelector('#text-exhibitions');
  if(!list)return;
  const markup=textExhibits(await catalog(english),english);
  // Never close an article while a keyboard or screen reader user is reading it.
  if(!list.querySelector('[open]')&&!list.contains(document.activeElement))list.innerHTML=markup;
}

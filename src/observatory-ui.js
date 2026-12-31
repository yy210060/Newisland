import {globeControls} from './observatory-globe.js';
import {exhibitFor,rememberExhibit} from './observatory-selection.js';
import {catalog} from './observatory-catalog.js';
import {compareRegions,recordRead} from './observatory-evidence.js';
import {storyText} from './observatory-reading.js';
import {escapeHtml as esc} from './ui.js';
import {icon} from './icons.js';
import './observatory.css';

const colors={freedom:'#77caff',conflict:'#ffa45e',gender:'#eba6ff',labor:'#ffdd68',environment:'#69efae'};
const topics={
  freedom:['公民與政治權利','Civil and political rights'],conflict:['戰爭與人道危機','Conflict and humanitarian crises'],
  gender:['性別與平等','Gender and equality'],labor:['勞動與經濟權利','Work and economic rights'],
  environment:['環境與氣候','Environment and climate']
};
export async function openGlobe(root,{english,walking,reduceMotion,enter,region,key}){
  const dialog=root.closest('dialog');
  const tr=(zh,en)=>english?en:zh;
  const shelf=await catalog(english);
  if(!dialog?.open||!root.isConnected)return;
  let current=exhibitFor(shelf,region),globe;
  const {items,recommended,archives}=shelf;
  const label=s=>esc(s.name+' · '+s.title);
  const initial=items.find(s=>s.id===recommended);
  const list=[initial,...items.filter(s=>s!==initial)];
  const hint=tr('拖曳旋轉，雙指或滾輪縮放。也可直接選擇下方地區。','Drag to spin. Pinch or scroll to zoom, or choose a region below.');
  root.className='geo-atlas';
  root.translate=false;
  root.innerHTML=`
    <div class="geo-map">
      <div class="geo-sky">
        <canvas tabindex="0" role="img" aria-label="${tr('可旋轉的地球儀。方向鍵旋轉，加減鍵縮放，Home 回到選取地區。','Interactive globe. Use arrows to rotate, plus and minus to zoom and Home to recenter.')}" aria-describedby="geo-help"></canvas>
        <span class="geo-readout" aria-hidden="true"></span>
        <div class="geo-controls">
          <button type="button" data-geo="out" aria-label="${tr('縮小地球儀','Zoom out')}">−</button>
          <button type="button" data-geo="center" aria-label="${tr('回到選取地區','Recenter on selection')}">${icon('discover',19)}</button>
          <button type="button" data-geo="in" aria-label="${tr('放大地球儀','Zoom in')}">+</button>
        </div>
      </div>
      <p id="geo-help">${hint}</p>
      <div class="geo-list" role="group" aria-label="${tr('選擇國家或地區','Choose a country or region')}">
        ${list.map(s=>`<button type="button" data-region="${s.id}"><i style="--dot:${colors[s.category]}"></i>${esc(s.name)}</button>`).join('')}
      </div>
    </div>
    <div class="geo-copy">
      <div aria-live="polite" aria-atomic="true" class="geo-heading"></div>
      <div class="geo-actions">
        <button type="button" class="button primary" data-visit>${icon('map',18)}${walking?tr('切換展景，繼續漫遊','Switch scene and resume'):tr('前往展覽','Visit exhibition')}</button>
        <button type="button" class="button secondary" data-read>${icon('book',18)}${tr('閱讀事件','Read story')}</button>
        ${items.length>1?'<button type="button" class="button secondary" data-compare>'+tr('跨區對讀','Compare regions')+'</button>':''}
      </div>
      <p class="geo-lead"></p>
      <p class="geo-place"></p>
      <button class="geo-feature" type="button">${tr('本期推薦','Featured')} · ${label(initial)}</button>
      ${archives.length?`<details class="geo-archive"><summary>${tr('歷屆展覽','Past exhibitions')} (${archives.length})</summary>
        ${archives.map((a,i)=>`<button type="button" data-edition="${i}">${esc(a.date)} · ${label(a)}</button>`).join('')}</details>`:''}
      <a class="geo-credit" href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">${tr('海岸線資料','Coastlines')} · Natural Earth ↗</a>
    </div>
    <div class="geo-reader" hidden></div>`;
  const get=selector=>root.querySelector(selector);
  function select(s){
    current=s;
    for(const button of root.querySelectorAll('[data-region]'))button.setAttribute('aria-pressed',String(s.id===button.dataset.region));
    const name=topics[s.category];
    get('.geo-heading').innerHTML=`<div><span class="geo-issue"><i style="--dot:${colors[s.category]}"></i>${tr(...name)}</span>${s===initial?`<b>${tr('本期推薦','Featured')}</b>`:''}</div>
        <h3>${esc(s.name)}<span>${esc(s.title)}</span></h3>
        <p>${tr('主要資料日期','Primary source date')} · <time datetime="${esc(s.date)}">${esc(s.date)}</time></p>`;
    get('.geo-lead').textContent=s.lead;
    get('.geo-place').textContent=tr('展景導覽','In the model')+' · '+s.scene;
    get('.geo-feature').hidden=s===initial;
    globe?.center(s);
  }
  select(current);
  globe=globeControls(get('.geo-sky'),items,current,select,reduceMotion,colors);
  const setup=new AbortController();
  const map=get('.geo-map'),copy=get('.geo-copy'),reader=get('.geo-reader');
  let from;
  function read(s,trigger,compare=false){
    from=trigger;
    reader.innerHTML=`<button type="button" class="button secondary" data-back>← ${tr('回到地球儀','Back to globe')}</button>
      <h3 tabindex="-1">${compare?tr('跨區對讀','Compare regions'):label(s)}</h3>
      ${compare?'<div class="geo-comparison"></div>':storyText(s,english)}
      <button type="button" class="button primary" data-back>← ${tr('回到地球儀','Back to globe')}</button>`;
    if(compare)compareRegions(get('.geo-comparison'),items,s,english);
    else recordRead(reader,s);
    map.hidden=copy.hidden=true;
    reader.hidden=false;
    dialog.scrollTop=0;
    reader.querySelector('h3').focus({preventScroll:true});
  }
  function back(){
    reader.hidden=true;
    reader.replaceChildren();
    map.hidden=copy.hidden=false;
    from?.focus();
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-region'))select(items.find(s=>s.id===button.dataset.region));
    if(button.matches('.geo-feature'))select(initial);
    if(button.hasAttribute('data-visit')){
      rememberExhibit(current.id);
      dialog.close();
      enter(current);
    }
    if(button.hasAttribute('data-compare'))read(current,button,true);
    if(button.hasAttribute('data-read'))read(current,button);
    if(button.hasAttribute('data-edition'))read(archives[Number(button.dataset.edition)],button);
    if(button.hasAttribute('data-back'))back();
  },{signal:setup.signal});
  const target=key&&[...items,...archives].find(s=>s.key===key&&s.id===region);
  if(target)read(target,get('[data-read]'));
  else if(key||region&&current.id!==region){
    copy.insertAdjacentHTML('afterbegin','<p role="status" class="profile-note">'+
      tr('原展覽已無法取得。下方顯示目前展覽。','The requested edition is unavailable. The current exhibition appears below.')+'</p>');
  }
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!reader.hidden){
      e.preventDefault();
      e.stopPropagation();
      back();
    }
  },{signal:setup.signal});
  dialog.addEventListener('cancel',e=>{
    if(!reader.hidden){e.preventDefault();back();}
  },{signal:setup.signal});
  dialog.addEventListener('close',()=>{
    globe.dispose();
    setup.abort();
    root.remove();
  },{once:true});
}

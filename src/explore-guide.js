import { english } from './language.js';
import { icon } from './icons.js';
import { readLocal, storeLocal } from './ui.js';

const preference = 'scu-atlas-explore-guide-v1';

const steps = english ? [
  ['navigation', 'Look around', 'Drag to look around 360°. Pinch or scroll to zoom. Use the compass to face north.'],
  ['camera', 'Take a photo', 'Choose Photo to frame your view. Adjust the light or aspect ratio, then save a PNG.'],
  ['train', 'Walk or ride', 'On small screens, open Explore first. Choose Street walk to move with the pad or WASD. Switch views with V. Select a ride for front, passenger or outside views.'],
  ['keyboard', 'Use the keyboard', 'Focus the map and use the arrow keys to turn. Use + and − to zoom, Home for the overview and Tab to leave the map.']
] : [
  ['navigation', '環視群島', '拖曳畫面可環視 360°。用雙指或滾輪縮放，按指北針讓北方朝上。'],
  ['camera', '拍下眼前的風景', '按「拍照」取景，展開設定可調整光線和照片比例，拍好後會存成 PNG。'],
  ['train', '步行或搭車', '小螢幕先按「探索」，再選「街道漫遊」。用方向盤或 WASD 自由走動，按 V 切換第一、第三人稱。搭車時可選前窗、乘客或車外視角。'],
  ['keyboard', '用鍵盤操作', '焦點在地圖上時，用方向鍵轉動鏡頭，＋和－縮放，Home 回到全景，Tab 離開地圖。']
];

function instructions(){
  return `<div class="explore-instructions">${steps.map(([symbol,title,copy])=>
    `<section>${icon(symbol,22)}<div><h3>${title}</h3><p>${copy}</p></div></section>`).join('')}
    <button class="button primary" type="button" data-action="close-dialog">${english?'Got it':'我知道了'}</button></div>`;
}

export function setupExploreGuide(map,showDialog){
  const title=english?'Map controls':'操作教學';
  const open=map.querySelector('#explore-guide-open');
  let hint;
  function dismiss(){
    storeLocal(preference,true);
    if(!hint)return;
    const focused=hint.contains(map.ownerDocument.activeElement);
    hint.remove();
    hint=null;
    if(focused)map.querySelector('.map-overview').focus({preventScroll:true});
  }
  function show(){
    dismiss();
    showDialog(title,instructions());
  }
  open.textContent=title;
  open.addEventListener('click',show);
  if(readLocal(preference,false)===true)return;

  // Keep the invitation outside the playfield. No automatic dialog,
  // timeout or focus move while someone is reading the home page.
  hint=map.ownerDocument.createElement('div');
  hint.className='explore-welcome';
  hint.role='group';
  hint.setAttribute('aria-label',english?'Using the 3D map':'3D 地圖操作提示');
  hint.innerHTML=`<span>${icon('navigation',18)}${english?'Drag to turn':'拖曳環視'}</span>
    <button type="button" aria-haspopup="dialog">${english?'Help':title}</button>
    <button type="button">${english?'Skip':'略過'}</button>`;
  const [learn,skip]=hint.querySelectorAll('button');
  learn.addEventListener('click',show);
  skip.addEventListener('click',dismiss);
  hint.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();dismiss();}
  });
  map.parentElement.before(hint);
}

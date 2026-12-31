import {residentPortrait} from './resident-portraits.js';
import {residents} from './citizens.js';
import {presetStyle} from './studio-data.js';
import {english} from './language.js';
import './join-entry.css';

// Both buttons are in existing HUD containers, so fullscreen, photo mode
// and the keyboard lock during the opening use their normal lifecycle.
export function installJoinEntries(open){
  const entries=[];
  for(const [key,selector] of [['home','.intro-buttons'],['map','#map .map-footer']]){
    const parent=document.querySelector(selector);
    if(!parent)continue;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.joinEntry=key;
    button.translate=false;
    button.className=key==='home'?'button join-home':'join-map';
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('click',open);
    const people=parent.querySelector('.dock-people');
    if(people){
      // Keep the profile shortcut independent of the phone's fixed columns.
      const dock=document.createElement('div');
      dock.className='join-dock';
      dock.append(button);
      people.after(dock);
    }else parent.append(button);
    entries.push(button);
  }
  const portrait=i=>residentPortrait({...residents[i],design:presetStyle(residents[i]).daily});
  const first=portrait(1),pair=first+portrait(4);
  let lastKey;
  function update(mine,record){
    const key=JSON.stringify([mine?.id,record?.outfit,mine?.design]);
    if(lastKey===key)return;
    lastKey=key;
    const text=mine?(english?'My resident':'我的居民'):(english?'Join the island':'加入人權島');
    const avatar=mine?residentPortrait(mine,record.outfit):null;
    for(const entry of entries){
      const home=entry.dataset.joinEntry==='home';
      entry.title=text;
      entry.setAttribute('aria-label',text);
      entry.innerHTML=`<span class="join-art" aria-hidden="true">${avatar??(home?pair:first)}</span>
        ${home?'<span>'+text+'</span>':mine?'':'<b aria-hidden="true">+</b>'}`;
    }
  }
  update();
  return update;
}

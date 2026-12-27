import { $ } from './ui.js';
import './photo.css';

export function setupPhotoMode(map, with3D, announce) {
  const open=$('#take-photo'), tray=$('#photo-tray'), time=$('#photo-time');
  const sky=$('#photo-weather'), depth=$('#photo-focus'), save=$('#photo-save');
  const message=$('#photo-status');
  let active;
  const finish=(focus=true)=>{
    if(!active)return;
    tray.hidden=true;
    map.classList.remove('taking-photo');
    active.endPhoto();
    active=null;
    if(focus)open.focus({preventScroll:true});
  };
  function adjust(){
    depth.setAttribute('aria-valuetext',depth.valueAsNumber ? '背景柔焦 '+depth.value+' 級' : '全景清晰');
    active?.composePhoto(time.value,sky.value,depth.valueAsNumber);
  }
  open.addEventListener('click',()=>with3D(scene=>{
    if(!scene.beginPhoto()){
      announce('請先離開紀念展區，再開啟取景。');
      return;
    }
    active=scene;
    sky.value=time.value='auto';
    depth.value=0;
    tray.hidden=false;
    map.classList.add('taking-photo');
    if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
    adjust();
    time.focus({preventScroll:true});
    message.textContent='拖曳或用方向鍵取景，滾輪或雙指縮放。景深以畫面中心的地形為焦點。按 Escape 結束取景。';
  }));
  for(const field of [time,sky,depth]) field.addEventListener('input',adjust);
  $('#photo-exit').addEventListener('click',()=>finish());
  save.addEventListener('click',async()=>{
    if(!active||save.disabled)return;
    save.disabled=true;
    const session=active;
    try {
      const blob=await session.takePhoto();
      if(!blob||!active)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='東吳人權島-'+Date.now()+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      message.textContent='照片已匯出為 PNG。';
    }catch{
      message.textContent='無法儲存照片，請重試。';
      announce(message.textContent);
    }finally{save.disabled=false;}
  });
  document.addEventListener('keydown',event=>{
    if(active && event.key==='Escape'){
      event.preventDefault();
      finish();
    }
  },true);
  document.addEventListener('fullscreenchange',()=>{if(active&&!document.fullscreenElement)finish();});
  // Navigation links and page-level controls also work outside fullscreen.
  document.addEventListener('click',event=>{
    if(active&&!map.contains(event.target))finish(false);
  },true);
  window.addEventListener('hashchange',()=>finish(false));
  return finish;
}

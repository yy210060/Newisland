import { $ } from './ui.js';
import { english, t } from './language.js';
import './photo.css';

export function setupPhotoMode(map, with3D, announce) {
  const open=$('#take-photo'), tray=$('#photo-tray'), time=$('#photo-time');
  const sky=$('#photo-weather'), depth=$('#photo-focus'), save=$('#photo-save');
  const shot=$('#photo-shot'), yaw=$('#photo-yaw'), toggle=$('#photo-toggle');
  const settings=$('#photo-settings'), message=$('#photo-status');
  const adjustments=$('#photo-adjustments'), exit=$('#photo-exit');
  let active, previousTime, compact=false, quickLens=false, returnFocus;
  const finish=(focus=true)=>{
    if(!active)return;
    tray.hidden=true;
    map.classList.remove('taking-photo');
    active.endPhoto();
    active=null;
    if(focus){
      returnFocus.focus({preventScroll:true});
      returnFocus.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  };
  function expand(show){
    // Keep the camera selector in reach while the phone shows the whole scene.
    settings.hidden=!show&&!quickLens;
    adjustments.hidden=!show;
    toggle.setAttribute('aria-controls',quickLens?'photo-adjustments':'photo-settings');
    toggle.setAttribute('aria-expanded',String(show));
    toggle.textContent=compact && english ? (show?'Hide':'Adjust') : t(show?'收合設定':'展開設定');
  }
  function adjust(){
    const level=depth.valueAsNumber, angle=yaw.valueAsNumber;
    $('#photo-level').textContent=depth.value;
    $('#photo-angle').textContent=(angle>0?'+':'')+angle+'°';
    depth.setAttribute('aria-valuetext',t(level===7?'移軸攝影':level?'背景柔焦 '+level+' 級':'全景清晰'));
    yaw.setAttribute('aria-valuetext',t(!angle?'正前方':(angle<0?'向左 ':'向右 ')+Math.abs(angle)+' 度'));
    active?.composePhoto(time.value,sky.value,level,shot.value,angle);
  }
  function changeShot(){
    const free=shot.value==='free';
    if(shot.value==='sunset'){
      previousTime??=time.value;
      time.value='dusk';
    }else if(previousTime!==undefined){
      time.value=previousTime;
      previousTime=undefined;
    }
    yaw.value=0;
    $('#photo-yaw-field').hidden=free;
    adjust();
    settings.scrollTop=tray.scrollTop=0;
    if(shot.value==='yanbaru'){
      message.textContent=t('從北丘向南望去，山坡下是潮港街區，遠處是機場跑道與大海。用左右轉頭滑桿調整方向。按 Escape 結束取景。');
      return;
    }
    message.textContent=t(free
      ? '拖曳或用方向鍵取景，滾輪或雙指縮放。景深以畫面中心的地形為焦點。按 Escape 結束取景。'
      : '用左右轉頭滑桿調整方向。按 Escape 結束取景。');
  }
  function begin(scene, initialShot='free', trigger=open){
    if(!scene.beginPhoto()){
      announce(t('請先離開紀念展區，再開啟取景。'));
      return;
    }
    active=scene;
    returnFocus=trigger;
    previousTime=undefined;
    sky.value=time.value='auto';
    depth.value=0;
    shot.value=scene.scenicPhotos===false?'free':initialShot;
    $('#photo-shot-field').hidden=scene.scenicPhotos===false;
    compact=map.clientWidth<=560;
    quickLens=compact && scene.scenicPhotos!==false;
    if(english){
      save.textContent=compact?'Save':'Save photo';
      exit.textContent=compact?'Exit':'Exit photo mode';
      save.setAttribute('aria-label','Save photo');
      exit.setAttribute('aria-label','Exit photo mode');
    }
    expand(!quickLens);
    tray.hidden=false;
    map.classList.add('taking-photo');
    if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
    changeShot();
    (scene.scenicPhotos===false?time:shot).focus({preventScroll:true});
  }
  open.addEventListener('click',()=>with3D(scene=>begin(scene)));
  shot.addEventListener('change',changeShot);
  for(const field of [time,sky,depth,yaw])field.addEventListener('input',adjust);
  toggle.addEventListener('click',()=>{
    expand(adjustments.hidden);
    if(!adjustments.hidden){
      settings.scrollTop=tray.scrollTop=0;
      const target=quickLens && shot.value!=='free'?yaw:quickLens||$('#photo-shot-field').hidden?time:shot;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  });
  $('#photo-exit').addEventListener('click',()=>finish());
  save.addEventListener('click',async()=>{
    if(!active||save.disabled)return;
    save.disabled=true;
    const session=active;
    try {
      const blob=await session.takePhoto();
      if(!blob||active!==session)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=t('東吳人權島-')+Date.now()+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      message.textContent=t('照片已匯出為 PNG。');
    }catch{
      message.textContent=t('無法儲存照片，請重試。');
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
  return {begin,finish};
}

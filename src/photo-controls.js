import { $ } from './ui.js';
import { english, t } from './language.js';
import './photo.css';

export function setupPhotoMode(map, with3D, announce) {
  const open=$('#take-photo'), tray=$('#photo-tray'), time=$('#photo-time');
  const sky=$('#photo-weather'), depth=$('#photo-focus'), save=$('#photo-save');
  const shot=$('#photo-shot'), yaw=$('#photo-yaw'), toggle=$('#photo-toggle');
  const settings=$('#photo-settings'), message=$('#photo-status');
  const adjustments=$('#photo-adjustments'), exit=$('#photo-exit');
  const tour=$('#tour-map'), pause=$('#tour-pause');
  let endWalk,loadingWalk=false;
  let active, previousTime, compact=false, quickLens=false, returnFocus, touring;
  const finish=(focus=true)=>{
    if(!active)return;
    endWalk?.();
    endWalk=null;
    tray.hidden=true;
    map.classList.remove('taking-photo','touring');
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
    save.hidden=touring&&!show;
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
    if(['sunset','cloudbank','sunrise'].includes(shot.value)){
      previousTime??=time.value;
      time.value=shot.value==='sunrise'?'dawn':'dusk';
    }else if(previousTime!==undefined){
      time.value=previousTime;
      previousTime=undefined;
    }
    yaw.value=0;
    $('#photo-yaw-field').hidden=free;
    adjust();
    settings.scrollTop=tray.scrollTop=0;
    if(shot.value==='cable'||shot.value==='forest'){
      message.textContent=t(shot.value==='cable'
        ? '坐在纜車側窗旁，看瀑布和溪谷。纜車在兩端各停四秒。按 Escape 離開。'
        : '從車頭看向前方，列車沿林間鐵路繞行一圈約 58 秒。按 Escape 離開。');
      return;
    }
    if(shot.value==='yanbaru'){
      message.textContent=t('從北丘向南望去，山坡下是潮港街區，遠處是機場跑道與大海。用左右轉頭滑桿調整方向。按 Escape 結束取景。');
      return;
    }
    message.textContent=t(free
      ? '拖曳或用方向鍵取景，滾輪或雙指縮放。景深以畫面中心的地形為焦點。按 Escape 結束取景。'
      : '用左右轉頭滑桿調整方向。按 Escape 結束取景。');
  }
  function begin(scene, initialShot='free', trigger=open, ride=false){
    if(ride && scene.scenicPhotos===false){
      announce(t('請先回到大地圖，再開啟沉浸觀光。'));
      return;
    }
    if(!scene.beginPhoto()){
      announce(t('請先離開紀念展區，再開啟取景。'));
      return;
    }
    active=scene;
    touring=ride;
    pause.hidden=!ride;
    map.classList.toggle('touring',ride);
    tray.setAttribute('aria-label',t(ride?'沉浸觀光':'取景與拍照'));
    returnFocus=trigger;
    previousTime=undefined;
    sky.value=time.value='auto';
    depth.value=0;
    shot.value=scene.scenicPhotos===false?'free':initialShot;
    $('#photo-shot-field').hidden=scene.scenicPhotos===false;
    compact=map.clientWidth<=560;
    quickLens=(ride||compact) && scene.scenicPhotos!==false;
    exit.textContent=t(ride?'離開觀光':'結束取景');
    if(english){
      save.textContent=compact?'Save':'Save photo';
      if(compact)exit.textContent='Exit';
      save.setAttribute('aria-label','Save photo');
      exit.setAttribute('aria-label',ride?'Exit tour':'Exit photo mode');
    }
    expand(!quickLens);
    tray.hidden=false;
    map.classList.add('taking-photo');
    if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
    changeShot();
    (scene.scenicPhotos===false?time:shot).focus({preventScroll:true});
  }
  const walk=$('#walk-map');
  walk.addEventListener('click',()=>with3D(async scene=>{
    if(active||loadingWalk)return;
    if(!scene.scenicPhotos){
      announce(t('請先回到大地圖，再開啟街道漫遊。'));
      return;
    }
    loadingWalk=true;
    walk.setAttribute('aria-busy','true');
    try{
      const {openStreet}=await import('./walk-controls.js');
      if(active||map.dataset.mapStyle==='ink'||!scene.scenicPhotos||!scene.beginPhoto())return;
      active=scene;
      returnFocus=walk;
      map.classList.add('taking-photo');
      endWalk=openStreet(map,scene,()=>{finish();scene.streetOverview();},finish);
    }catch(error){
      if(active===scene)finish();
      console.error(error);
      announce(t('街道漫遊載入失敗，請再試一次。'));
    }finally{
      loadingWalk=false;
      walk.removeAttribute('aria-busy');
    }
  }));
  tour.addEventListener('click',()=>with3D(scene=>begin(scene,'aerial',tour,true)));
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

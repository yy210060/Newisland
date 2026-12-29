import {photoFrame} from './photo-frame.js';
import {bearing,inclination,bindLensLook} from './view-turn.js';
import { $ } from './ui.js';
import { english, t } from './language.js';
import './photo.css';

export function setupPhotoMode(map, with3D, announce) {
  const open=$('#take-photo'), tray=$('#photo-tray'), time=$('#photo-time');
  const sky=$('#photo-weather'), depth=$('#photo-focus'), save=$('#photo-save');
  const format=$('#photo-format'),grid=$('#photo-grid'),frame=$('#capture-frame');
  const zoom=$('#photo-zoom'),walkPhoto=$('#walk-photo');
  const rideView=$('#photo-ride');
  const shot=$('#photo-shot'), yaw=$('#photo-yaw'), toggle=$('#photo-toggle');
  const settings=$('#photo-settings'), message=$('#photo-status');
  const adjustments=$('#photo-adjustments'), exit=$('#photo-exit');
  const tour=$('#tour-map'), pause=$('#tour-pause');
  let endWalk,loadingWalk=false;
  let active, previousTime, compact=false, quickLens=false, returnFocus, touring;
  let azimuth=0,tilt=0;
  function updateFrame(){
    frame.hidden=!active||!!endWalk||(!grid.checked && format.value==='full');
    if(frame.hidden)return;
    const canvas=map.querySelector('#viewport canvas');
    if(!canvas?.width||!canvas.height)return;
    const box=photoFrame(canvas.width,canvas.height,format.value);
    frame.style.width=box.width*100/canvas.width+'%';
    frame.style.height=box.height*100/canvas.height+'%';
    frame.classList.toggle('thirds',grid.checked);
    frame.classList.toggle('cropped',format.value!=='full');
  }
  new ResizeObserver(updateFrame).observe(map);
  format.addEventListener('change',updateFrame);
  grid.addEventListener('change',updateFrame);
  function showZoom(value,low,high){
    const text=Number(value.toFixed(2))+'×';
    if(low!==undefined){
      zoom.min=String(Math.ceil(low*100));
      zoom.max=String(Math.floor(high*100));
      zoom.step=low===1 && high===3?'5':'1';
    }
    zoom.value=String(Math.round(value*100));
    zoom.setAttribute('aria-valuetext',text);
    $('#photo-magnification').textContent=text;
  }
  function magnify(){
    showZoom(active.setPhotoZoom?.(zoom.valueAsNumber/100)??1);
  }
  zoom.addEventListener('input',magnify);
  function showBearing() {
    const angle=Math.round(azimuth);
    if(yaw.valueAsNumber!==angle)yaw.value=angle;
    const text=(angle>0?'+':'')+angle+'°';
    if($('#photo-angle').textContent===text)return;
    $('#photo-angle').textContent=text;
    yaw.setAttribute('aria-valuetext',t(!angle?'正前方':(angle<0?'向左 ':'向右 ')+Math.abs(angle)+' 度'));
  }
  function turn(dx,dy) {
    azimuth=bearing(azimuth+dx);
    tilt=inclination(tilt+dy);
    showBearing();
    active.lookAround(azimuth,tilt,rideView.value);
  }
  function reset(){
    if(shot.value==='free'){active.resetLens();zoom.value=100;magnify();}
    else turn(-azimuth,-tilt);
  }
  const clearDrag=bindLensLook(map,()=>active && !endWalk && shot.value!=='free',turn,reset);
  $('#photo-home').addEventListener('click',reset);
  const finish=(focus=true)=>{
    clearDrag();
    if(!active)return;
    endWalk?.();
    endWalk=null;
    tray.hidden=true;
    map.classList.remove('taking-photo','touring');
    active.endPhoto();
    active=null;
    frame.hidden=true;
    if(focus){
      if(!returnFocus?.getClientRects().length) returnFocus=$('#explore-map').offsetWidth?$('#explore-map'):open;
      returnFocus.focus({preventScroll:true});
      returnFocus.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  };
  function expand(show){
    // Keep the camera selector in reach while the phone shows the whole scene.
    settings.hidden=false;
    adjustments.hidden=!show;
    save.hidden=false;
    toggle.setAttribute('aria-controls','photo-adjustments');
    toggle.setAttribute('aria-expanded',String(show));
    toggle.textContent=compact && english ? (show?'Hide':'Adjust') : t(show?'收合設定':'展開設定');
  }
  function adjust(){
    const level=depth.valueAsNumber;
    $('#photo-level').textContent=depth.value;
    showBearing();
    depth.setAttribute('aria-valuetext',t(level===7?'移軸攝影':level?'背景柔焦 '+level+' 級':'全景清晰'));
    active?.composePhoto(time.value,sky.value,level,shot.value,azimuth,tilt,rideView.value);
  }
  function changeShot(){
    const free=shot.value==='free';
    $('#photo-ride-field').hidden=!['train','forest','cable','bus'].includes(shot.value);
    if(['sunset','cloudbank','sunrise'].includes(shot.value)){
      previousTime??=time.value;
      time.value=shot.value==='sunrise'?'dawn':'dusk';
    }else if(previousTime!==undefined){
      time.value=previousTime;
      previousTime=undefined;
    }
    clearDrag();
    azimuth=tilt=0;
    yaw.value=0;
    $('#photo-yaw-field').hidden=free;
    adjust();
    showZoom(1,1,3);
    magnify();
    updateFrame();
    settings.scrollTop=tray.scrollTop=0;
    if(shot.value==='cable'||shot.value==='forest'){
      message.textContent=t(shot.value==='cable'
        ? '沿途可以看見瀑布和溪谷。纜車在兩端各停四秒。按 Escape 離開。'
        : '列車沿林間鐵路繞行一圈約 58 秒。按 Escape 離開。');
      return;
    }
    if(shot.value==='yanbaru'){
      message.textContent=t('從北丘向南望去，山坡下是潮港街區，遠處是機場跑道與大海。拖曳環視 360°，點指北針回正。按 Escape 結束取景。');
      return;
    }
    message.textContent=t(free
      ? '拖曳或用方向鍵取景，滾輪或雙指縮放。景深以畫面中心的地形為焦點。按 Escape 結束取景。'
      : '拖曳環視 360°，點指北針回正。按 Escape 結束取景。');
  }
  function begin(scene, initialShot='free', trigger=open, ride=false){
    if(ride && scene.scenicPhotos===false){
      announce(t('請先回到大地圖，再開啟沉浸觀光。'));
      return;
    }
    if(!scene.beginPhoto(showZoom)){
      announce(t('請先離開紀念展區，再開啟取景。'));
      return;
    }
    active=scene;
    touring=ride;
    pause.hidden=false;
    map.classList.toggle('touring',ride);
    tray.setAttribute('aria-label',t(ride?'沉浸觀光':'取景與拍照'));
    returnFocus=trigger;
    previousTime=undefined;
    format.value='full';
    grid.checked=false;
    rideView.value='driver';
    sky.value=time.value='auto';
    depth.value=0;
    shot.value=scene.scenicPhotos===false?'free':initialShot;
    $('#photo-shot-field').hidden=scene.scenicPhotos===false;
    compact=map.clientWidth<=560;
    quickLens=(ride||compact) && scene.scenicPhotos!==false;
    exit.textContent=compact&&!english?'離開':t(ride?'離開觀光':'結束取景');
    save.textContent=compact&&!english?'拍攝':t('儲存照片');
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
  const startWalk=(routeId,trigger=walk)=>with3D(async scene=>{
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
      returnFocus=trigger;
      map.classList.add('taking-photo');
      endWalk=openStreet(map,scene,()=>{finish();scene.streetOverview();},finish,routeId);
    }catch(error){
      if(active===scene)finish();
      console.error(error);
      announce(t('街道漫遊載入失敗，請再試一次。'));
    }finally{
      loadingWalk=false;
      walk.removeAttribute('aria-busy');
    }
  });
  walk.addEventListener('click',()=>startWalk());
  tour.addEventListener('click',()=>with3D(scene=>begin(scene,'aerial',tour,true)));
  open.addEventListener('click',()=>with3D(scene=>begin(scene)));
  shot.addEventListener('change',changeShot);
  rideView.addEventListener('change',reset);
  yaw.addEventListener('input',()=>turn(yaw.valueAsNumber-azimuth,0));
  for(const field of [time,sky,depth])field.addEventListener('input',adjust);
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
  async function capture(event){
    const shutter=event.currentTarget;
    if(!active||shutter.disabled)return;
    shutter.disabled=true;
    const session=active;
    try {
      const blob=await session.takePhoto(endWalk?'full':format.value);
      if(active!==session)return;
      if(!blob)throw Error('Photo capture failed');
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=t('東吳人權島-')+Date.now()+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      message.textContent=t('照片已匯出為 PNG。');
      if(endWalk)announce(message.textContent);
    }catch{
      message.textContent=t('無法儲存照片，請重試。');
      announce(message.textContent);
    }finally{shutter.disabled=false;}
  }
  save.addEventListener('click',capture);
  walkPhoto.addEventListener('click',capture);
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
  return {begin,finish,walk:startWalk};
}

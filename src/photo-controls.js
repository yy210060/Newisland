import {fieldTrip} from './field-trip.js';
import {keepPrint,remember} from './field-records.js';
import {photoFrame} from './photo-frame.js';
import {bearing,inclination,bindLensLook} from './view-turn.js';
import { $ } from './ui.js';
import { english, t } from './language.js';
import './photo.css';
import './flight-controls.css';

export function setupPhotoMode(map, with3D, announce, readTopic) {
  const dialog=$('#dialog');
  const open=$('#take-photo'), tray=$('#photo-tray'), time=$('#photo-time');
  const season=$('#photo-season'),sky=$('#photo-weather'), depth=$('#photo-focus'), save=$('#photo-save');
  const output=$('#photo-output'),border=$('#photo-border');
  const lowMemory=navigator.deviceMemory && navigator.deviceMemory<8;
  if(lowMemory||matchMedia('(pointer: coarse), (max-width: 760px)').matches)output.querySelector('[value="uhd"]').remove();
  const format=$('#photo-format'),grid=$('#photo-grid'),frame=$('#capture-frame');
  const zoom=$('#photo-zoom'),walkPhoto=$('#walk-photo');
  const rideView=$('#photo-ride');
  const shot=$('#photo-shot'), yaw=$('#photo-yaw'), toggle=$('#photo-toggle');
  const settings=$('#photo-settings'), message=$('#photo-status');
  const adjustments=$('#photo-adjustments'), exit=$('#photo-exit');
  const tour=$('#tour-map'), pause=$('#tour-pause');
  let endWalk,loadingWalk=false,player;
  const reel=$('#showcase-map'),panel=$('#showcase-controls'),play=$('#showcase-play');
  const previous=$('#showcase-prev'),next=$('#showcase-next');
  let active, previousTime, compact=false, quickLens=false, returnFocus;
  let azimuth=0,tilt=0;
  function updateFrame(){
    frame.hidden=!active||!tripPanel.hidden||!!player||!!endWalk||(!grid.checked && format.value==='full');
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
    if(shot.value==='flight'){active.resetFlight();return;}
    if(shot.value==='free'){active.resetLens();zoom.value=100;magnify();}
    else turn(-azimuth,-tilt);
  }
  const clearDrag=bindLensLook(map,()=>active && tripPanel.hidden && !player && !endWalk && !['free','flight'].includes(shot.value),turn,reset);
  $('#photo-home').addEventListener('click',reset);
  const finish=(focus=true)=>{
    clearDrag();
    if(!active)return;
    player=null;
    tripPanel.hidden=true;
    panel.hidden=true;
    panel.style.removeProperty('--fade');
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
    active?.composePhoto(time.value,sky.value,level,shot.value,azimuth,tilt,rideView.value,season.value);
  }
  function changeShot(){
    const free=shot.value==='free';
    if(['yanbaru','qixing','shamao','hehuan','tashan','lookout'].includes(shot.value))remember('stops',shot.value);
    if(shot.value==='sunset')remember('stops','beach');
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
    $('#photo-yaw-field').hidden=free||shot.value==='flight';
    adjust();
    showZoom(1,1,3);
    magnify();
    updateFrame();
    settings.scrollTop=tray.scrollTop=0;
    if(shot.value==='flight'){
      map.querySelector('#viewport canvas')?.focus({preventScroll:true});
      message.textContent=t('拖曳環視，WASD 移動，Q 下降，E 上升。按 Home 回正。');
      return;
    }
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
  function begin(scene, initialShot='free', trigger=open, ride=false, stop=null){
    if(ride && scene.scenicPhotos===false){
      announce(t('請先回到大地圖，再開啟沉浸觀光。'));
      return;
    }
    if(!scene.beginPhoto(showZoom)){
      announce(t('請先離開紀念展區，再開啟取景。'));
      return;
    }
    active=scene;
    pause.hidden=false;
    map.classList.toggle('touring',ride);
    tray.setAttribute('aria-label',t(ride?'沉浸觀光':'取景與拍照'));
    returnFocus=trigger;
    previousTime=undefined;
    format.value='full';
    grid.checked=false;
    rideView.value=stop?.shot==='bus'?'passenger':'driver';
    season.value='auto';
    sky.value=stop?'clear':'auto';
    time.value=stop?.time??'auto';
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
  // The guided trail borrows the same camera, never the animated showcase
  // timer. Only an explicit choice advances the reading position.
  const tripPanel=$('#field-trip-tray'),stops=$('#trip-stop'),reading=$('#trip-reading');
  const back=$('#trip-prev'),forward=$('#trip-next'),fold=$('#trip-fold');
  const details=document.createElement('optgroup');
  details.label=t('街景近拍');
  fieldTrip.forEach(({shot:mode,title},i)=>{
    stops.add(new Option((i+1)+' / '+fieldTrip.length+' · '+t(title),mode));
    if(mode.startsWith('close-'))details.append(new Option(t(title),mode));
  });
  shot.append(details);
  function reveal(show){
    reading.hidden=!show;
    fold.setAttribute('aria-expanded',String(show));
    fold.setAttribute('aria-label',t(show?'收合導讀':'展開導讀'));
  }
  function visit(index){
    if(tripPanel.hidden||!fieldTrip[index])return;
    const stop=fieldTrip[index];
    stops.selectedIndex=index;
    back.setAttribute('aria-disabled',String(index===0));
    forward.setAttribute('aria-disabled',String(index===fieldTrip.length-1));
    $('#trip-heading').textContent=t(stop.title);
    $('#trip-prompt').textContent=t(stop.note);
    active.composePhoto(stop.time,'clear',0,stop.shot,0,0,stop.shot==='bus'?'passenger':'driver');
    reading.scrollTop=0;
  }
  function trip(scene,trigger,topic){
    if(active)return;
    if(!scene.scenicPhotos||!scene.beginPhoto()){
      announce(t('請先回到大地圖，再開啟沉浸觀光。'));
      return;
    }
    active=scene;
    returnFocus=trigger;
    map.classList.add('taking-photo');
    tripPanel.hidden=false;
    reveal(true);
    visit(Math.max(0,fieldTrip.findIndex(stop=>stop.shot==='close-'+topic)));
    if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
    stops.focus({preventScroll:true});
  }
  stops.addEventListener('change',()=>visit(stops.selectedIndex));
  back.addEventListener('click',()=>visit(stops.selectedIndex-1));
  forward.addEventListener('click',()=>visit(stops.selectedIndex+1));
  fold.addEventListener('click',()=>reveal(reading.hidden));
  tripPanel.addEventListener('keydown',event=>{
    if(event.target===stops||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
    event.preventDefault();
    visit(stops.selectedIndex+(event.key==='ArrowRight'?1:-1));
  });
  $('#trip-exit').addEventListener('click',()=>finish());
  $('#trip-read').addEventListener('click',()=>{
    finish(false);
    readTopic(fieldTrip[stops.selectedIndex].topic);
  });
  $('#trip-lens').addEventListener('click',()=>{
    const stop=fieldTrip[stops.selectedIndex],scene=active;
    finish(false);
    begin(scene,stop.shot,returnFocus,false,stop);
  });
  const walk=$('#walk-map');
  const sports=document.createElement('button');
  sports.id='sports-map';
  sports.type='button';
  sports.className='map-button';
  sports.setAttribute('aria-haspopup','dialog');
  sports.dataset.sports='menu';
  sports.innerHTML=`<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="#fff5d7" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m12 7 5 4-2 5H9l-2-5z" fill="#db7855"/><path d="M12 7V2m5 9 4-2M7 11 3 9m6 7-3 4m9-4 3 4"/></svg><span>${english?'Activities':'島上活動'}</span>`;
  walk.after(sports);
  function startActivity(id='menu',trigger=sports){
    if(active||loadingWalk)return;
    if(dialog.open)dialog.close();
    with3D(async scene=>{
      if(active||loadingWalk)return;
      if(!scene.scenicPhotos){
        announce(english?'Return to the map to play.':'請先回到大地圖，再開啟島上活動。');
        return;
      }
      loadingWalk=true;
      sports.setAttribute('aria-busy','true');
      const controls=$('#walk-tray'),label=controls.getAttribute('aria-label');
      try{
        const {prepareDirect}=await import('./play/direct.js');
        const launch=await prepareDirect(id);
        if(active||map.dataset.mapStyle==='ink'||!scene.scenicPhotos||!scene.beginPhoto())return;
        active=scene;
        returnFocus=trigger;
        map.classList.add('taking-photo');
        map.scrollIntoView({block:'nearest',behavior:'instant'});
        controls.hidden=false;
        controls.setAttribute('aria-label',english?'Island activities':'島上活動');
        let unload;
        endWalk=()=>{
          unload?.();controls.hidden=true;controls.setAttribute('aria-label',label);
        };
        unload=launch({map,tray:controls,scene,english,leave:()=>finish(),
          fish:site=>{finish(false);startActivity(site,trigger);}});
      }catch(error){
        if(active===scene)finish();
        console.error(error);
        announce(english?'Activity unavailable. Please retry.':'活動載入失敗，請再試一次。');
      }finally{
        loadingWalk=false;
        sports.removeAttribute('aria-busy');
      }
    });
  }
  document.addEventListener('island-sports',e=>startActivity(e.detail));
  document.addEventListener('click',event=>{
    const entry=event.target.closest('[data-sports]');
    if(entry)startActivity(entry.dataset.sports,dialog.contains(entry)?sports:entry);
  });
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
      routeId ??= scene.walkEntry;
      if(active||map.dataset.mapStyle==='ink'||!scene.scenicPhotos||!scene.beginPhoto())return;
      active=scene;
      returnFocus=trigger;
      map.classList.add('taking-photo');
      endWalk=openStreet(map,scene,()=>scene.streetOverview(finish),finish,routeId);
    }catch(error){
      if(active===scene)finish();
      console.error(error);
      announce(t('街道漫遊載入失敗，請再試一次。'));
    }finally{
      loadingWalk=false;
      walk.removeAttribute('aria-busy');
    }
  });
  reel.addEventListener('click',()=>with3D(scene=>{
    if(active)return;
    if(!scene.scenicPhotos || !scene.beginPhoto()){
      announce(t('請先回到大地圖，再開啟沉浸觀光。'));
      return;
    }
    active=scene;
    returnFocus=reel;
    map.classList.add('taking-photo');
    panel.hidden=false;
    player=scene.startShowcase((shot,index,total)=>{
      $('#showcase-title').textContent=(index+1)+' / '+total+'　'+(english?shot.en:shot.title);
      previous.setAttribute('aria-disabled',String(index===0));
      next.setAttribute('aria-disabled',String(index===total-1));
    },(paused,ended)=>{
      play.textContent=t(ended?'重播':paused?'播放':'暫停導覽');
    },fade=>panel.style.setProperty('--fade',fade.toFixed(3)));
    if(!map.classList.contains('is-full-map'))map.scrollIntoView({block:'nearest',behavior:'instant'});
    play.focus({preventScroll:true});
  }));
  const seek=button=>{
    if(button.getAttribute('aria-disabled')!=='true')player?.seek(button===previous?-1:1);
  };
  for(const button of [previous,next])button.addEventListener('click',()=>seek(button));
  play.addEventListener('click',()=>player?.pause(!player.paused));
  $('#showcase-exit').addEventListener('click',()=>finish());
  panel.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    seek(event.key==='ArrowLeft'?previous:next);
  });
  walk.addEventListener('click',()=>startWalk());
  tour.addEventListener('click',()=>with3D(scene=>begin(scene,'aerial',tour,true)));
  open.addEventListener('click',()=>with3D(scene=>begin(scene)));
  shot.addEventListener('change',changeShot);
  rideView.addEventListener('change',reset);
  yaw.addEventListener('input',()=>turn(yaw.valueAsNumber-azimuth,0));
  for(const field of [time,sky,season,depth])field.addEventListener('input',adjust);
  toggle.addEventListener('click',()=>{
    expand(adjustments.hidden);
    if(!adjustments.hidden){
      settings.scrollTop=tray.scrollTop=0;
      const target=quickLens && !$('#photo-yaw-field').hidden?yaw:quickLens||$('#photo-shot-field').hidden?time:shot;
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
      const where=endWalk?$('#walk-route').selectedOptions[0]?.textContent:shot.selectedOptions[0]?.textContent;
      const blob=await session.takePhoto(endWalk?'full':format.value,output.value,
        !endWalk && border.checked ? t('東吳人權島')+'   /   '+shot.selectedOptions[0].textContent : '');
      if(active!==session)return;
      if(!blob)throw Error('Photo capture failed');
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=t('東吳人權島-')+Date.now()+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      message.textContent=t('照片已匯出為 PNG。');
      if(endWalk)announce(message.textContent);
      void keepPrint(blob,where).catch(()=>announce(t('照片已下載，瀏覽器無法儲存手冊預覽。')));
    }catch{
      message.textContent=t('無法儲存照片，請重試。');
      announce(message.textContent);
    }finally{shutter.disabled=false;}
  }
  save.addEventListener('click',capture);
  walkPhoto.addEventListener('click',capture);
  document.addEventListener('keydown',event=>{
    if(active && event.key==='Escape' && !dialog.open && !map.querySelector('.walk-activity[open]')){
      event.preventDefault();
      finish();
    }
  },true);
  document.addEventListener('fullscreenchange',()=>{if(active&&!document.fullscreenElement)finish();});
  // Navigation links and page-level controls also work outside fullscreen.
  document.addEventListener('click',event=>{
    // Fullscreen moves the same facility dialog inside the map. In windowed
    // mode it lives under body, but reading it is still part of the walk.
    if(active&&!map.contains(event.target)&&!(endWalk&&dialog.contains(event.target)))finish(false);
  },true);
  window.addEventListener('hashchange',()=>finish(false));
  return {begin,finish,walk:startWalk,trip};
}

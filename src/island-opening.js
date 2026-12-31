import {english,t} from './language.js';

const steps = [
  '正在繪製群島…', '準備海面與天空', '搭建山城與校舍',
  '鋪設道路與橋梁', '準備列車與居民', '點亮城市燈火', '繪製第一幅全景'
];

export function coverMap(map,locked){
  for(const item of map.querySelectorAll(':scope > :is(.map-header,.map-footer,.lens-dock,#viewport)'))item.inert=locked;
}

export function openIslands(){
  const panel=document.getElementById('island-opening');
  const status=document.getElementById('world-status');
  const meter=panel.querySelector('progress');
  const toggle=panel.querySelector('button');
  const textLink=panel.querySelector('a');
  if(english)textLink.href='/text.html?lang=en';
  const map=panel.parentElement;
  panel.hidden=status.hidden=false;
  panel.classList.remove('failed');
  coverMap(map,true);
  meter.max=steps.length;
  toggle.onclick=()=>{
    const stopped=panel.classList.toggle('stopped');
    toggle.textContent=t(stopped?'繼續列車動畫':'暫停列車動畫');
  };
  function stage(number){
    performance.mark('islands:stage-'+number);
    status.textContent=t(steps[number]);
    meter.value=number;
    // Give the browser a chance to paint a real milestone and process input.
    // A hidden document can suspend rAF; don't wait on it to finish building.
    // The import and terrain job already yield at the first two steps.
    if(number>=3 && !document.hidden)return new Promise(resolve=>{
      if(globalThis.scheduler?.yield)globalThis.scheduler.yield().then(resolve);
      else setTimeout(resolve,0);
    });
  }
  stage(0);
  function finish(failed=false){
    if(failed){panel.classList.add('failed');return;}
    coverMap(map,false);
    performance.mark('islands:drawn');
    map.classList.add('opening-done');
    meter.value=steps.length;
    if(document.activeElement===status)map.querySelector('.map-overview')?.focus({preventScroll:true});
    else if(panel.contains(document.activeElement))map.querySelector('canvas')?.focus({preventScroll:true});
    status.hidden=true;
    panel.hidden=true;
  }
  return {stage,finish};
}

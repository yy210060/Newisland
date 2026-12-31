import {blank} from './motion.js';

const keys={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',
  ArrowUp:'up',ArrowDown:'down',Space:'a',KeyE:'b',KeyJ:'jump',ShiftLeft:'fast',ShiftRight:'fast'};
const held=new Set(['a','b','jump']);

// Track individual contacts rather than a single global touch. A finger
// steering and another holding a brake or serving can lift in either order.
export function device(root,input,signal,view,pause){
  const fingers=new Map(),down=new Map(),circle=root.querySelector('.play-pad');
  let stick=null,drag=null,switchTimer;
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal});
  // A direction press may begin and end between simulation ticks. Keep its
  // edge separately from the current direction, including a second contact.
  function tap(side){
    input.taps=Math.min(3,(input.taps||0)+1);input.tapSide=side;
  }
  function press(id,name){
    if(!down.has(id)){
      if(held.has(name))input[name]=true;
      if(name!=='jump'&&name!=='fast')tap(name==='left'?-1:name==='right'?1:0);
    }
    down.set(id,name);
    update();
  }
  function update(){
    const names=new Set(down.values());
    input.x=+names.has('right')-names.has('left')+(stick?.x??0);
    input.z=+names.has('up')-names.has('down')+(stick?.z??0);
    const length=Math.max(1,Math.hypot(input.x,input.z));
    input.x/=length;input.z/=length;
    input.heldA=names.has('a');input.heldB=names.has('b');input.fast=names.has('fast');
    if(circle)circle.style.setProperty('--shift','translate('+input.x*66+'%,'+(-input.z*66)+'%)');
    for(const b of root.querySelectorAll('[data-press]'))b.classList.toggle('pressed',names.has(b.dataset.press));
  }
  function release(){
    clearTimeout(switchTimer);down.clear();fingers.clear();stick=drag=null;Object.assign(input,blank());update();
  }
  function move(e){
    if(stick?.id===e.pointerId){
      stick.x=(e.clientX-stick.cx)/stick.r;
      stick.z=(stick.cy-e.clientY)/stick.r;
      // A return to neutral or a deliberate change of side arms a new
      // stroke. The dead band filters finger jitter near the centre.
      const strength=Math.max(Math.abs(stick.x),Math.abs(stick.z));
      if(strength<.20)stick.side=null;
      if(strength>.46){
        const side=Math.abs(stick.x)>.42?Math.sign(stick.x):0;
        if(stick.side==null || side && side===-stick.side){
          stick.side=side;
          tap(side);
        }
      }
      update();
    }
    if(drag?.id===e.pointerId){
      input.lookX+=(e.clientX-drag.x)*.008;input.lookY-=(e.clientY-drag.y)*.008;
      drag.x=e.clientX;drag.y=e.clientY;
    }
  }
  on(root,'pointerdown',e=>{
    if(e.button!==0)return;
    const el=e.target.closest('[data-press],.play-pad,.play-pan');
    if(!el)return;
    e.preventDefault();el.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,el);
    if(el.closest('.play-pad')&&!stick){
      const b=circle.getBoundingClientRect();
      stick={cx:b.left+b.width/2,cy:b.top+b.height/2,r:b.width*.31,id:e.pointerId};
      move(e);
    }else if(el.dataset.press)press(e.pointerId,el.dataset.press);
    else if(el.classList.contains('play-pan'))drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  on(root,'pointermove',move);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(root,type,e=>{
    if(!fingers.delete(e.pointerId))return;
    if(stick?.id===e.pointerId)stick=null;
    if(drag?.id===e.pointerId)drag=null;
    down.delete(e.pointerId);update();
  });
  on(root,'click',e=>{
    const key=e.target.closest('[data-press]')?.dataset.press;
    if(!key||e.detail!==0)return;
    clearTimeout(switchTimer);
    down.delete('switch');
    press('switch',key);
    switchTimer=setTimeout(()=>{if(!signal.aborted){down.delete('switch');update();}},220);
  });
  on(root,'keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==='Space'&&e.target.closest('button'))return;
    const k=keys[e.code];
    if(!k&&e.code!=='KeyV'&&e.code!=='KeyP')return;
    e.preventDefault();
    if(e.repeat)return;
    if(k)press(e.code,k);
    else if(e.code==='KeyV')view();else pause();
  });
  on(window,'keyup',e=>{if(down.delete(e.code))update();});
  on(window,'blur',release);
  on(document,'visibilitychange',release);
  signal.addEventListener('abort',release,{once:true});
}

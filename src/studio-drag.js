import {furnitureModel,disposeFurniture} from './furniture-models.js';
import {furnishingById,palettes} from './furnishings.js';
import {placementBounds,roomY,roomError,movePlacement,snapPlacement} from './suite-layout.js';
import {unpackFurniture} from './studio-storage.js';

const inside=(rect,e)=>e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;

// Pointer capture keeps one continuous gesture across the two panels. The
// editor history is touched only after a valid release, never by a preview.
export function studioDrag(ui,{canvas,cast,pick,getRoot,redraw,outline,reset,onSelect,onDrop,onStore,bundleFor,feedback}){
  const {el,signal,get,t}=ui,panel=get('.studio-panel');
  const marker=document.createElement('span');
  marker.className='studio-drag-tag';marker.hidden=true;marker.setAttribute('aria-hidden','true');
  el.append(marker);
  let drag,latest,suppress;
  function begin(e){
    if(!e.isPrimary||e.button!==0||drag||ui.save.disabled||!get('.studio-confirm').hidden)return;
    suppress=null;
    const card=e.target.closest('[data-add],[data-unpack]');
    if(!card&&e.target!==canvas)return;
    const room=ui.state;
    let i,base=room;
    if(card){
      const bundle=bundleFor(card.dataset);
      if(!bundle)return;
      base=unpackFurniture(room,bundle);
      i=room.items.length;
    }else{
      cast(e);
      i=pick();
    }
    const plane=i>=0&&base?roomY(base,i):0;
    const capture=card??canvas;
    capture.setPointerCapture(e.pointerId);
    drag={card,capture,id:e.pointerId,x:e.clientX,y:e.clientY,plane,i,base,
      meshes:[],point:cast(e,plane),source:card?.dataset.unpack};
  }
  function paint(room){
    const {i,card,meshes}=drag;
    for(const [n,p] of room.items.entries()){
      if(n!==i&&p.on!==i)continue;
      if(card&&!meshes[n]){
        const palette={...palettes.find(o=>o.id===room.theme),curtain:room.curtain};
        meshes[n]=furnitureModel(p.id,palette,p.color);
        getRoot().add(meshes[n]);
      }
      const model=card?meshes[n]:getRoot().userData.items[n];
      model.visible=true;
      model.position.set(p.x,roomY(room,n),p.z);
      model.rotation.y=p.r*Math.PI/2;
    }
    return card?meshes[i]:getRoot().userData.items[i];
  }
  // A tabletop is above the floor. Hit its apparent location even when
  // looking obliquely across the room, so the item lands beneath the pointer.
  function destination(e){
    const {i,base,card,plane,point}=drag;
    const p=base.items[i],f=furnishingById.get(p.id);
    const dx=card?0:p.x-point.x,dz=card?0:p.z-point.z;
    if(f.tabletop){
      for(const [n,other] of base.items.entries()){
        if(n===i)continue;
        const surface=furnishingById.get(other.id).surface;
        if(!surface)continue;
        const at=cast(e,surface),{w,d}=placementBounds(other);
        if(Math.abs(at.x+dx-other.x)<=w/2&&Math.abs(at.z+dz-other.z)<=d/2){
          const placed=snapPlacement(base,i,at.x+dx,at.z+dz);
          if(placed.on===n)return placed;
        }
      }
    }
    const at=cast(e,f.tabletop?0:plane);
    return snapPlacement(base,i,at.x+dx,at.z+dz);
  }
  function sample(e){
    const {card,i,base}=drag;
    const inView=inside(canvas.getBoundingClientRect(),e);
    const store=!card&&inside(panel.getBoundingClientRect(),e);
    const mode=store?'store':!inView?'cancel':!base?'limit':'place';
    if(!drag.mode)el.dataset.roomDrag=card?'add':'move';
    if(drag.mode!==mode)el.dataset.drop=mode;
    drag.mode=mode;
    if(mode==='place'){
      drag.next=movePlacement(base,i,destination(e));
      drag.error=roomError(drag.next);
      outline(paint(drag.next),drag.error?'#bb2818':'#006958');
    }else{
      if(!card)paint(base);
      for(const mesh of drag.meshes)if(mesh)mesh.visible=false;
      outline(null);
    }
    const state=mode==='place'?(drag.error??mode):mode;
    // Keep one short cursor caption within the dialog, including at its edges.
    if(state!==drag.status){
      drag.status=state;
      marker.textContent=feedback(state,!card&&base.items.some(p=>p.on===i));
      marker.hidden=false;
      marker.classList.toggle('warn',!!drag.error&&mode==='place'||mode==='limit');
    }
    const rect=el.getBoundingClientRect();
    const x=Math.max(4,Math.min(rect.width-marker.offsetWidth-6,e.clientX-rect.left+13));
    const y=Math.max(4,e.clientY-rect.top-marker.offsetHeight-20);
    marker.style.transform='translate('+x+'px,'+y+'px)';
  }
  function moving(e){
    if(!drag||drag.id!==e.pointerId||drag.i<0)return false;
    if(!drag.started&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return false;
    drag.started=true;
    return true;
  }
  function move(e){
    if(!moving(e))return;
    latest=e;redraw();
  }
  function preview(){
    if(latest){sample(latest);latest=null;}
  }
  function clear(){
    const prior=drag;
    if(!prior)return;
    latest=null;
    if(prior.started){
      suppress=prior.card;
      if(!prior.card)paint(prior.base);
      for(const mesh of prior.meshes)if(mesh)disposeFurniture(mesh);
      marker.hidden=true;
      delete el.dataset.roomDrag;delete el.dataset.drop;
    }
    drag=null;
    if(prior.capture.hasPointerCapture(prior.id))prior.capture.releasePointerCapture(prior.id);
    if(prior.started)reset();
    return prior;
  }
  function cancel(){
    const prior=clear();
    if(prior?.started)ui.say(t('已取消拖曳，配置未變更。','Drag cancelled. Layout unchanged.'));
    return !!prior;
  }
  function end(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(moving(e))sample(e);
    const {started,mode,i,next,card,source}=clear();
    if(!started){
      if(!card)onSelect(i,cast(e));
    }else if(mode==='store')onStore(i);
    else if(mode==='place')onDrop(next,i,card?source==null?'catalog':Number(source):null);
    else if(mode==='cancel')ui.say(t('已取消拖曳，配置未變更。','Drag cancelled. Layout unchanged.'));
  }
  el.addEventListener('pointerdown',begin,{signal});
  el.addEventListener('pointermove',move,{signal});
  el.addEventListener('pointerup',end,{signal});
  for(const type of ['lostpointercapture','pointercancel'])el.addEventListener(type,e=>{
    if(drag?.id===e.pointerId)cancel();
  },{signal});
  el.addEventListener('click',e=>{
    if(suppress&&e.detail&&suppress.contains(e.target)){
      e.stopImmediatePropagation();e.preventDefault();suppress=null;
    }
  },{capture:true,signal});
  window.addEventListener('blur',cancel,{signal});
  ui.cancelGesture=cancel;
  signal.addEventListener('abort',clear,{once:true});
  return {cancel,preview,get active(){return !!drag;}};
}

// Store degrees in a small range. Going from +179 to -179 is a two-degree
// turn, not an animation back through 0.
export function bearing(degrees) {
  const d=degrees%360;
  return (d>180 ? d-360 : d< -180 ? d+360 : d)||0;
}
export function inclination(degrees) {
  return Math.max(-65,Math.min(65,degrees));
}

// Free photography still belongs to OrbitControls. An authored eye point
// accepts a single drag, with no tap selection or momentum after release.
export function bindLensLook(map,enabled,turn,reset) {
  let drag=null;
  const end=()=>{ drag=null; };
  const viewport=map.querySelector('#viewport');
  viewport.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !enabled() || !e.target.matches('canvas'))return;
    if(!e.isPrimary){end();return;}
    e.target.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,unit:115/Math.min(720,Math.max(280,viewport.clientWidth))};
  });
  viewport.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId||!enabled())return;
    const dx=drag.x-e.clientX,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;
    turn(dx*drag.unit,dy*drag.unit*.8);
  });
  for(const name of ['pointercancel','lostpointercapture','pointerup'])viewport.addEventListener(name,e=>{
    if(drag?.id===e.pointerId)end();
  });
  window.addEventListener('blur',end);
  document.addEventListener('visibilitychange',end);
  const steps={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,4],ArrowDown:[0,-4]};
  map.addEventListener('keydown',e=>{
    if(!enabled() || e.ctrlKey || e.altKey || e.metaKey || !e.target.matches('canvas,button'))return;
    if(e.key==='Home')reset();
    else if(Object.hasOwn(steps,e.key))turn(...steps[e.key]);
    else return;
    e.preventDefault();
  });
  return end;
}

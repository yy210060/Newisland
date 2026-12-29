import {Scene,OrthographicCamera,HemisphereLight,DirectionalLight,WebGLRenderer} from 'three';
import {createFishModel} from './fish-model.js';

// One small, on-demand render surface for the whole book. No animation
// loop, readback or additional draw calls on the archipelago scene.
export function fishPreview(canvas){
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
  const scene=new Scene(),camera=new OrthographicCamera(-1.8,1.8,1.18,-1.18,.1,20);
  camera.position.z=6;
  const key=new DirectionalLight('#fff4dc',2.1);
  key.position.set(-2,5,4);
  const rim=new DirectionalLight('#b7f2ff',1.65);
  rim.position.set(2,3,-3);
  scene.add(new HemisphereLight('#f2faff','#bcdede',1.62),key,rim);
  let model,drag,frame;
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!model||!w||!h)return;
    const ratio=w/h;
    const half=Math.max(1.12,1.66/ratio);
    camera.left=-half*ratio;camera.right=half*ratio;
    camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    renderer.render(scene,camera);
  }
  function request(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(draw);
  }
  function remove(){
    if(!model)return;
    model.removeFromParent();
    const owned=new Set();
    model.traverse(o=>{
      if(o.geometry)owned.add(o.geometry);
      if(o.material)owned.add(o.material);
    });
    for(const item of owned)item.dispose();
    model=null;
  }
  function set(id){
    remove();
    model=createFishModel(id);
    scene.add(model);
    turn(0);
  }
  function turn(by,pitch=0){
    if(!model)return;
    if(by===0&&pitch===0)model.rotation.set(.04,.16,0,'XYZ');
    else{
      model.rotation.y+=by;
      model.rotation.x=Math.min(1.45,Math.max(-1.45,model.rotation.x+pitch));
    }
    request();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    drag=e;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.pointerId)return;
    const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;
    if(dx||dy)turn(dx*.018,dy*.016);
    drag=e;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  const resize=new ResizeObserver(request);
  resize.observe(canvas);
  return {set,turn,dispose(){
    resize.disconnect();
    cancelAnimationFrame(frame);
    canvas.onpointermove=canvas.onpointerdown=canvas.onlostpointercapture=null;
    remove();
    renderer.dispose();
    renderer.forceContextLoss();
  }};
}

import {ACESFilmicToneMapping, CircleGeometry, DirectionalLight, HemisphereLight,
  Mesh, MeshBasicMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer} from 'three';
import {loadCloseModel} from './close-models.js';
import {buildCozyPerson,disposeCozyPerson,poseCozyPerson} from './cozy-people.js';
import {cozyLook} from './cozy-looks.js';
import {residentAppearance} from './resident-appearance.js';
import {mountWheelchair,wheelchairModel} from './wheelchair-art.js';
import {canDesign,lookHeight,occasionLook,occasions,validateLook} from './look-design.js';

// A private mannequin. Changing a draft never edits the citizen, the scene
// rig or a shared GLB. Animation is demand-driven except for the walk sample.
export async function buildLookPreview(container,person,design){
  if(!canDesign(person)||!validateLook(design))return null;
  const [template,chair]=await Promise.all([loadCloseModel('cozy-wardrobe'),
    person.usesWheelchair?loadCloseModel(wheelchairModel):null]);
  if(!template||!container.isConnected)return null;
  const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.toneMapping=ACESFilmicToneMapping;
  const canvas=renderer.domElement;
  Object.assign(canvas.style,{display:'block',width:'100%',height:'100%',touchAction:'pan-y',cursor:'grab'});
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',document.documentElement.lang.startsWith('en')?
    '3D resident preview. Drag or use left and right arrows to turn.':'居民立體預覽。拖曳或用左右方向鍵旋轉。');
  const camera=new OrthographicCamera(-1,1,1,-1,.01,16);
  const scene=new Scene(),key=new DirectionalLight('#fff2d5',2.11),rim=new DirectionalLight('#b7e0ff',1.87);
  key.position.set(-3.5,5.5,5);rim.position.set(3,2.5,-4);
  const shadow=new Mesh(new CircleGeometry(.325,38),new MeshBasicMaterial({color:'#164948',transparent:true,opacity:.18}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.001;
  scene.add(key,rim,new HemisphereLight('#f5faff','#cab6ab',2.02),shadow);
  const here=new Vector3(),gait={angle:-.27,phase:0,motion:0,gesture:{},chairDistance:0};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const still=()=>motion.matches||document.body.classList.contains('reduce-motion');
  let mode='stand',draft=design,rig,appearance,frame,then=0,disposed=false,drag,scale=1;
  function render(){
    if(!rig||disposed)return;
    const walking=mode==='walk',sitting=mode==='sit';
    gait.motion=walking?1:0;
    gait.sit=sitting?1:0;
    gait.gesture.pitch=sitting?.065:0;
    poseCozyPerson(rig,here,gait,scale,appearance.shirt,rig.chair?'chair':sitting?'seat':'walk');
    renderer.render(scene,camera);
  }
  function step(now){
    frame=null;
    if(disposed||!container.isConnected||mode!=='walk'||still()||document.hidden)return;
    if(now-then>=1000/30){
      const dt=Math.min(.08,(now-then)/1000);
      then=now;
      gait.phase+=dt*6.4;
      gait.chairDistance+=dt*.8;
      render();
    }
    frame=requestAnimationFrame(step);
  }
  function refresh(){
    if(disposed)return;
    if(frame)cancelAnimationFrame(frame);
    frame=null;
    if(mode==='walk'&&!still()&&!document.hidden)frame=requestAnimationFrame(step);
    render();
  }
  function update(value){
    if(disposed||!validateLook(value))return;
    draft=value;
    const current={...person,design:occasionLook(draft,mode,person.wardrobe)};
    const next=residentAppearance(current);
    const replacement=buildCozyPerson(template,current,cozyLook(current,next.index),next);
    if(!replacement)return;
    if(chair)mountWheelchair(replacement,chair);
    if(rig)disposeCozyPerson(rig);
    rig=replacement;
    appearance=next;
    scale=lookHeight(current);
    scene.add(rig.model);
    refresh();
  }
  function turn(degrees){
    gait.angle+=degrees*Math.PI/180;
    render();
  }
  function pose(value){
    if(disposed||!['stand','walk','sit',...occasions].includes(value))return;
    const rebuild=occasions.includes(mode)||occasions.includes(value);
    mode=value;
    gait.phase=mode==='walk'?.95:0;
    if(rebuild)update(draft);
    else refresh();
  }
  function size(){
    if(disposed)return;
    const w=container.clientWidth||240,h=container.clientHeight||285;
    const ratio=w/h,density=Math.min(devicePixelRatio||1,2,640/Math.max(w,h));
    renderer.setSize(Math.max(1,Math.round(w*density)),Math.max(1,Math.round(h*density)),false);
    const half=Math.max(.739,.49/ratio);
    Object.assign(camera,{left:-half*ratio,right:half*ratio,top:half,bottom:-half});
    camera.position.set(0,1.29,5.35);camera.lookAt(0,.615,0);
    camera.updateProjectionMatrix();
    render();
  }
  const observer=new ResizeObserver(size),abort=new AbortController();
  const events={signal:abort.signal};
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);drag=e.clientX;
  },events);
  canvas.addEventListener('pointermove',e=>{
    if(drag==null||!canvas.hasPointerCapture(e.pointerId))return;
    turn((e.clientX-drag)*230/Math.max(100,canvas.clientWidth));
    drag=e.clientX;
  },events);
  canvas.addEventListener('lostpointercapture',()=>{drag=null;},events);
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    turn(e.key==='ArrowLeft'?-18:18);
  },events);
  document.addEventListener('visibilitychange',refresh,events);
  motion.addEventListener('change',refresh,events);
  container.append(canvas);
  size();observer.observe(container);
  function dispose(){
    if(disposed)return;
    disposed=true;observer.disconnect();abort.abort();
    if(frame)cancelAnimationFrame(frame);
    if(rig)disposeCozyPerson(rig);
    shadow.geometry.dispose();shadow.material.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }
  try{update(design);}catch(e){dispose();throw e;}
  return {update,turn,pose,dispose,snapshot(){
    if(disposed||!rig)return null;
    render();
    const out=document.createElement('canvas');
    out.width=180;out.height=206;
    const ctx=out.getContext('2d'),s=Math.min(206/canvas.height,180/canvas.width);
    ctx.drawImage(canvas,(180-canvas.width*s)/2,(206-canvas.height*s)/2,canvas.width*s,canvas.height*s);
    return out.toDataURL('image/webp',.91);
  }};
}

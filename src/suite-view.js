import {ACESFilmicToneMapping, Box3,Box3Helper,Color,DirectionalLight,HemisphereLight,MathUtils,OrthographicCamera,
  Plane,Raycaster,Scene,Vector2,Vector3,WebGLRenderer} from 'three';
import {buildSuite} from './suite-scene.js';
import {turnRoom} from './clear-sight.js';
import {roomY} from './suite-layout.js';
import {studioDrag} from './studio-drag.js';
import {furnishingById} from './furnishings.js';

// A single demand-rendered stage serves layout, lighting previews and visits.
// Validate the latest preview just before rendering. Only drops enter history.
export function suiteView(ui,{editing,night,onSelect,onDrop,onStore,bundleFor,feedback}){
  const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.toneMapping=ACESFilmicToneMapping;
  const {view,signal,t}=ui,canvas=renderer.domElement;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',t('房間立體模型，下方或右側也有各件家具的操作選單。','3D room. Furniture controls are also available in the list.'));
  view.append(canvas);
  const scene=new Scene(),camera=new OrthographicCamera(-6,6,4,-4,.01,120);
  const sun=new DirectionalLight(0xffefd7,2),fill=new HemisphereLight(0xfffffe,0xdfb59d,2);
  sun.position.set(3,8,4);
  const bounds=new Box3(),highlight=new Box3Helper(bounds,0xff8029);
  highlight.material.depthTest=false;highlight.material.transparent=true;highlight.renderOrder=30;
  highlight.visible=false;
  scene.add(sun,fill,highlight);
  let root,layout,index=-1,frame=0,azimuth=.28,top=false,zoom=1,drag,curtain=!night,disposed=false;
  const target=new Vector3(0,1,0);
  function redraw(){
    if(disposed||frame)return;
    frame=requestAnimationFrame(()=>{
      drag?.preview();
      frame=0;
      if(!document.hidden&&view.isConnected)renderer.render(scene,camera);
    });
  }
  function fit(){
    const w=view.clientWidth||300,h=view.clientHeight||230;
    const density=Math.min(devicePixelRatio||1,2,1450/Math.max(w,h));
    renderer.setSize(Math.round(w*density),Math.round(h*density),false);
    const aspect=w/h;
    const angle=top?0:azimuth,tilt=top?1.568:.645;
    camera.position.set(20*Math.sin(angle)*Math.cos(tilt),20*Math.sin(tilt),20*Math.cos(angle)*Math.cos(tilt));
    target.set(0,top?0:1.12,0);
    if(zoom>1&&layout?.items[index]){
      const item=layout.items[index],f=furnishingById.get(item.id);
      target.set(item.x,top?0:roomY(layout,index)+f.h/2,item.z);
    }
    camera.position.add(target);camera.lookAt(target);
    const x=Math.abs(Math.cos(angle)),z=Math.abs(Math.sin(angle));
    const span=Math.max((5.4*x+3*z)/aspect,(5.35*z+3*x)*Math.sin(tilt)+1.92*Math.cos(tilt)) / zoom;
    Object.assign(camera,{left:-span*aspect,right:span*aspect,top:span,bottom:-span});
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(root)turnRoom(root.userData.cutWalls,Math.sin(angle),Math.cos(angle));
    redraw();
  }
  function outline(mesh,color='#ff8029'){
    highlight.visible=!!mesh&&editing;
    highlight.material.color.set(color);
    if(highlight.visible){mesh.updateWorldMatrix(true,true);bounds.setFromObject(mesh).expandByScalar(.028);}
    redraw();
  }
  function mark(i){
    index=i;
    outline(root?.userData.items[i]);
    if(zoom>1&&!drag?.active)fit();
  }
  function light(){
    root.userData.setNight(night?1:0);
    root.userData.setCurtain(curtain);
    sun.intensity=night?.28:2.25;fill.intensity=night?.63:2.12;
    fill.color.set(night?0xa2baef:0xfffcf0);
    view.parentElement.classList.toggle('studio-dark',night);
    redraw();
  }
  function show(room,i){
    drag?.cancel();
    root?.userData.dispose();
    layout=room;root=buildSuite(room);
    scene.add(root);index=i;light();fit();mark(i);
  }
  const ray=new Raycaster(),pointer=new Vector2(),plane=new Plane(new Vector3(0,1,0),0);
  function cast(e,y=0){
    const box=canvas.getBoundingClientRect();
    pointer.set((e.clientX-box.left)*2/box.width-1,1-(e.clientY-box.top)*2/box.height);
    ray.setFromCamera(pointer,camera);
    plane.constant=-y;
    return ray.ray.intersectPlane(plane,new Vector3());
  }
  function pick(){
    for(const hit of ray.intersectObjects(root.userData.items,true)){
      let object=hit.object,item;
      while(object?.visible){
        if(object.userData.itemIndex!=null)item=object.userData.itemIndex;
        if(object===root&&item!=null)return item;
        object=object.parent;
      }
    }
    return -1;
  }
  if(editing)drag=studioDrag(ui,{
    canvas,cast,pick,getRoot:()=>root,redraw,outline,reset:()=>mark(index),onSelect,onDrop,onStore,bundleFor,feedback
  });
  else canvas.addEventListener('click',e=>{
    if(root){const point=cast(e);onSelect(pick(),point);}
  },{signal});
  const observer=new ResizeObserver(fit);observer.observe(view);
  document.addEventListener('visibilitychange',redraw,{signal});
  signal.addEventListener('abort',()=>{
    disposed=true;cancelAnimationFrame(frame);observer.disconnect();root?.userData.dispose();
    highlight.geometry.dispose();highlight.material.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();
  },{once:true});
  return {show,mark,redraw,scene,get root(){return root;},get night(){return night;},
    setActive(i,val){root.userData.setActive(i,val);redraw();},
    curtains(){curtain=!curtain;root.userData.setCurtain(curtain);redraw();return curtain;},
    lighting(){night=!night;curtain=!night;light();return night;},
    plan(){top=!top;fit();return top;},
    rotate(d){top=false;azimuth=MathUtils.clamp(azimuth+d,-1.15,1.15);fit();},
    zoom(){zoom=zoom===1?1.86:1;fit();return zoom>1;}
  };
}

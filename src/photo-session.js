import {PerspectiveCamera, Vector3, BoxGeometry, Mesh, MeshBasicMaterial, Color, Float32BufferAttribute} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {passengerCabin} from './passenger-cabin.js';
import {passengerView,chaseView,tunnelSection} from './ride-camera.js';
import {scenes,showcaseShot} from './showcase-camera.js';
import {cameraShot} from './cinema-camera.js';
import {expressView} from './express-view.js';

// A slim gasket and dashboard anchored to the unturned driving sightline.
// They live inside the render (including PNG), never as a page overlay.
function windowTrim(mode){
  const bus=mode==='bus', cable=mode==='cable', forest=mode==='forest';
  const parts=[];
  const slab=(x,y,w,h,tint,z=0)=>{
    const g=new BoxGeometry(w,h,.003);
    g.translate(x,y,z);
    const rgb=new Color(tint),array=[];
    for(let i=0;i<g.attributes.position.count;i++)array.push(rgb.r,rgb.g,rgb.b);
    g.setAttribute('color',new Float32BufferAttribute(array,3));
    parts.push(g);
  };
  const ink='#16252b',dash=cable?'#ae3927':forest?'#69432f':bus?'#294646':'#293844';
  const trim=cable?'#ffcf7b':forest?'#e6b369':bus?'#dda454':'#79aabb';
  if(cable||forest){
    // Narrow enamel or timber posts with brass corner rivets.
    for (const side of [-1,1]){
      slab(side*.955,0,.041,2.1,dash);
      slab(side*.935,0,.006,2.1,trim,.004);
      for(const y of [-.86,.91])slab(side*.955,y,.012,.015,trim,.006);
    }
    slab(0,.96,2.05,.046,dash);
    slab(0,.936,2.05,.005,trim,.004);
  }
  slab(0,-.969,2.05,.114,dash);
  slab(0,-.907,2.05,.026,ink);
  slab(0,-.921,2.05,.008,trim,.004);
  slab(0,.987,2.05,.048,ink);
  for(const side of [-1,1]){
    slab(side*.988,0,.052,2.1,ink);
    slab(side*.979,0,.006,2.1,'#546160',.004);
    slab(side*.9,-.945,.26,.058,ink,.006);
    for(let i=0;i<8;i++)slab(side*(.80+i*.019),-.942,.008,.033,dash,.01);
  }
  const frame=new Mesh(mergeGeometries(parts),new MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}));
  frame.frustumCulled=false;
  frame.name=(mode==='train'?'rail':mode)+'-windscreen';
  return frame;
}

// This camera never takes ownership of the map controls, zoom or selection.
export function photoSession(scene,transit,rides={}){
  const view=new PerspectiveCamera(54,1,.09,950),focus=new Vector3();
  const frames=new Map();
  let tunnel,express;
  let mode='free',started=0,vehicle,frame,yaw=0,pitch=0,rideView='driver';
  function turn(angle,tilt=0,ride=rideView){
    yaw=angle;
    pitch=tilt;
    rideView=ride;
    if(mode==='showcase'||!vehicle||ride==='chase'){frame=null;return;}
    const cabin=ride==='passenger' && this?.street?.onBoard && this.street.cabin;
    const key=mode+'-'+ride+(cabin?'-walk':'');
    if(!frames.has(key))frames.set(key,cabin?cabin.build():ride==='passenger'?passengerCabin(mode):windowTrim(mode));
    frame=frames.get(key);
  }
  function set(shot,angle,seconds,tilt=0,ride='driver'){
    if(mode!==shot){
      mode=shot;
      express=null;
      started=seconds;
      vehicle=mode==='bus'?transit.bay.vehicle:(mode==='train'||mode==='showcase')?transit.group.getObjectByName('coastal-rail-car-0'):
        mode==='cable'?rides.cable:mode==='forest'?rides.forest:null;
    }
    turn.call(this,angle,tilt,ride);
  }
  function aim(seconds,aspect,sky){
    const personal=this.street?.expressSeconds;
    let anchor=vehicle;
    if(vehicle && (mode==='train'||mode==='bus') && Number.isFinite(personal)){
      express??=expressView(mode,vehicle,transit);
      anchor=express.seek(personal);
    }else{
      express=null;
      if(vehicle && mode==='bus')vehicle.userData.forward=transit.bay.state?.forward??true;
    }
    if(mode==='showcase')showcaseShot(this.showcase.index,this.showcase.progress,aspect,vehicle,view,focus,sky);
    else if(mode==='flight')this.flight.aim(view,focus,aspect);
    else if(mode==='walk')this.street.aim(view,focus,aspect);
    else if(vehicle && rideView==='chase')chaseView(mode,anchor,view,focus,aspect,yaw,pitch);
    else if(vehicle && rideView==='passenger'){
      const cabin=this.street?.onBoard && this.street.cabin;
      if(cabin)cabin.aim(anchor,view,focus,aspect,yaw,pitch,frame);
      else passengerView(mode,anchor,view,focus,aspect,yaw,pitch);
      anchor.matrixWorld.decompose(frame.position,frame.quaternion,frame.scale);
    }else{
      // Attach the dashboard to the cab once per frame, before applying the
      // visitor's independent head turn. It leaves the view when looking back.
      if(vehicle){
        cameraShot(mode,seconds-started,aspect,anchor,view,focus,0,sky);
        const dist=.18, h=dist*Math.tan(view.fov*Math.PI/360)/view.zoom;
        frame.scale.set(view.aspect*h,h,1);
        frame.quaternion.copy(view.quaternion);
        frame.position.set(0,0,-dist).applyQuaternion(view.quaternion).add(view.position);
      }
      if(!vehicle||yaw||pitch)cameraShot(mode,seconds-started,aspect,anchor,view,focus,yaw,sky,pitch);
    }
    view.updateMatrixWorld();
    this.street?.updateMap?.(mode,anchor,view);
  }
  function paint(draw){
    if(express && Number.isFinite(this.street?.expressSeconds)){
      const renderRide=()=>render.call(this,draw);
      return express.paint(mode==='train' && transit.paintPlatformAt
        ? ()=>transit.paintPlatformAt(this.street.expressSeconds,renderRide)
        : renderRide);
    }
    return render.call(this,draw);
  }
  function render(draw){
    if(vehicle && transit.infrastructure && (mode==='train' && rideView==='chase' || mode==='showcase' && this.showcase.index===1)){
      if(tunnel===undefined){
        const arch=transit.infrastructure.getObjectByName('coastal-rail-tunnel');
        tunnel=arch?tunnelSection(arch):null;
      }
      if(tunnel)return tunnel.paint(view,focus,vehicle,draw);
    }
    if(!frame)return draw();
    const visible=vehicle.visible;
    vehicle.visible=false;
    scene.add(frame);
    try {return draw();}
    finally {scene.remove(frame);vehicle.visible=visible;}
  }
  function dispose(){
    this.flight?.dispose();
    for(const item of frames.values())item.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(mesh.isInstancedMesh)mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    tunnel?.dispose();
    tunnel=undefined;
    frames.clear();
    express=null;
    frame=null;
  }
  return {view,focus,set,turn,aim,paint,dispose,
    get walking(){return mode==='walk'?this.street:null;},
    get active(){return mode!=='free';},
    get highland(){return mode==='sunrise'||mode==='cloudbank';},
    get scale(){return mode==='showcase'?scenes[this.showcase.index].scale:mode==='aerial'?1.8:3.9;}
  };
}

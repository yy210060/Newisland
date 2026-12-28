import {PerspectiveCamera, Vector3, BoxGeometry, Mesh, MeshBasicMaterial, Color, Float32BufferAttribute} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {cameraShot} from './cinema-camera.js';

// A slim gasket and dashboard fixed to the passenger's side of the lens.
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
  let mode='free',started=0,vehicle,frame,yaw=0;
  function set(shot,angle,seconds){
    yaw=angle;
    if(mode===shot)return;
    mode=shot;
    started=seconds;
    vehicle=mode==='bus'?transit.bay.vehicle:mode==='train'?transit.group.getObjectByName('coastal-rail-car-0'):
      mode==='cable'?rides.cable:mode==='forest'?rides.forest:null;
    frame=null;
    if(vehicle){
      if(!frames.has(mode))frames.set(mode,windowTrim(mode));
      frame=frames.get(mode);
    }
  }
  function aim(seconds,aspect,sky){
    if(mode==='bus')vehicle.userData.forward=transit.bay.state?.forward??true;
    if(mode==='walk')this.street.aim(view,focus,aspect);
    else cameraShot(mode,seconds-started,aspect,vehicle,view,focus,yaw,sky);
    view.updateMatrixWorld();
  }
  function paint(draw){
    if(!vehicle)return draw();
    const visible=vehicle.visible;
    const dist=.34;
    const h=dist*Math.tan(view.fov*Math.PI/360)/view.zoom;
    frame.scale.set(view.aspect*h,h,1);
    frame.quaternion.copy(view.quaternion);
    frame.position.set(0,0,-dist).applyQuaternion(view.quaternion).add(view.position);
    vehicle.visible=false;
    scene.add(frame);
    try {return draw();}
    finally {scene.remove(frame);vehicle.visible=visible;}
  }
  return {view,focus,set,aim,paint,
    get walking(){return mode==='walk'?this.street:null;},
    get active(){return mode!=='free';},
    get highland(){return mode==='sunrise'||mode==='cloudbank';},
    get scale(){return mode==='aerial'?1.8:3.9;},
    dispose(){for(const mesh of frames.values()){mesh.geometry.dispose();mesh.material.dispose();}frames.clear();}
  };
}

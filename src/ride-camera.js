import {Box3,MathUtils,Raycaster,Vector3,Vector4} from 'three';
import {cars} from './passenger-cabin.js';

const up=new Vector3(0,1,0),direction=new Vector3(),local=new Vector3();
const rad=Math.PI/180;

// The lens sits in the aisle at a side window. Turning never moves this
// point, even when the shuttle changes its driving end at a stop.
export function passengerView(mode,vehicle,view,focus,aspect,yaw,pitch){
  const cable=mode==='cable',bus=mode==='bus';
  vehicle.updateWorldMatrix(true,false);
  const frame=vehicle.matrixWorld;
  const eye=view.position.set(0,cars[mode].eye,bus?.35:0).applyMatrix4(frame);
  direction.set(cable?0:1,0,cable?1:.16).transformDirection(frame);
  const tilt=MathUtils.clamp(Math.asin(direction.y)+(pitch-(cable?10:4))*rad,-1.44,1.44);
  direction.setY(0).normalize().applyAxisAngle(up,-yaw*rad).multiplyScalar(Math.cos(tilt));
  direction.y=Math.sin(tilt);
  focus.copy(eye).addScaledVector(direction,3);
  updateLens(view,focus,aspect,.024,72+14*(1-MathUtils.smoothstep(aspect,.52,1.6)));
}

// Support radii enclose the roof equipment, side glazing and couplings.
// The near plane follows the visible face of the vehicle, so intervening
// canopies and tunnel walls cut away before obscuring it. No scene raycast.
const hull={
  bus:[.65,.68,1.76,.64],
  train:[.46,.57,1.26,.54],
  forest:[.53,.66,1.34,.60],
  cable:[.56,.75,.42,-.69]
};
export function chaseView(mode,vehicle,view,focus,aspect,yaw,pitch){
  const [x,y,z,center]=hull[mode];
  vehicle.updateWorldMatrix(true,false);
  const m=vehicle.matrixWorld;
  focus.set(0,center,0).applyMatrix4(m);
  const cable=mode==='cable', reverse=mode==='bus' && !vehicle.userData.forward;
  const swing=(yaw+(cable?-150:mode==='bus'?38:142))*rad;
  // Lift above the trailing coach when looking down the length of the train.
  const train=mode==='train'||mode==='forest';
  const rear=train?MathUtils.smoothstep(Math.cos(swing),.72,.99):0;
  const pitchRad=MathUtils.clamp(25-pitch,6,77)*rad;
  const elevation=Math.max(pitchRad,rad*(6+31*rear));
  direction.set(0,0,reverse?1:-1).transformDirection(m);
  direction.setY(0).normalize().applyAxisAngle(up,-swing).multiplyScalar(Math.cos(elevation));
  direction.y=Math.sin(elevation);
  local.copy(direction).applyQuaternion(vehicle.getWorldQuaternion(view.quaternion).invert());
  // A camera behind the leading car can also see its trailing coaches.
  // Keep the complete rake inside the frustum when orbiting from behind.
  const tail=train ? (mode==='forest'?2.69:5.28)*Math.max(0,-local.z) : 0;
  const support=Math.abs(local.x)*x+Math.abs(local.y)*y+Math.abs(local.z)*z+tail;
  const angle=48+17*(1-MathUtils.smoothstep(aspect,.58,1.65));
  const distance=Math.hypot(x,y,z)*1.29 / Math.sin(Math.atan(Math.min(1,aspect)*Math.tan(.5*angle*rad)));
  view.position.copy(focus).addScaledVector(direction,distance);
  updateLens(view,focus,aspect,Math.max(.06,distance-support-.12),angle);
}

function updateLens(view,focus,aspect,near,fov){
  if(view.aspect!==aspect||view.near!==near||view.fov!==fov){
    view.aspect=aspect;
    view.near=near;
    view.fov=fov;
    view.updateProjectionMatrix();
  }
  view.up.copy(up);
  view.lookAt(focus);
}
// When an exterior orbit goes behind the tunnel wall, reveal a longitudinal
// section just for that shot. Only the three tunnel bands are tested. Never
// clip the coupled cars or remove the opposite wall, track or station roof.
export function tunnelSection(tunnel){
  const bounds=new Box3().setFromObject(tunnel);
  const cast=new Raycaster(),axis=new Vector3(),normal=new Vector3(),section={value:new Vector4()};
  const bands=tunnel.children.map(mesh=>{
    const original=mesh.material,cut=original.clone();
    cut.onBeforeCompile=shader=>{
      shader.uniforms.tunnelPlane=section;
      shader.fragmentShader='uniform vec4 tunnelPlane;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif(dot(-vViewPosition,tunnelPlane.xyz)>tunnelPlane.w)discard;'
      );
    };
    return {mesh,original,cut};
  });
  return {
    paint(view,focus,vehicle,draw){
      const distance=view.position.distanceTo(focus);
      if(bounds.distanceToPoint(focus)>distance)return draw();
      axis.set(0,0,1).transformDirection(vehicle.matrixWorld);
      cast.near=view.near;
      const blocked=offset=>{
        direction.copy(focus).addScaledVector(axis,offset).sub(view.position);
        cast.far=direction.length();
        cast.set(view.position,direction.normalize());
        return cast.intersectObject(tunnel).length>0;
      };
      if(!blocked(0)&&!blocked(.98)&&!blocked(-.98))return draw();
      normal.copy(view.position).sub(focus);
      normal.addScaledVector(axis,-axis.dot(normal)).transformDirection(view.matrixWorldInverse);
      section.value.set(normal.x,normal.y,normal.z,.71-distance*normal.z);
      for(const {mesh,cut} of bands)mesh.material=cut;
      try{return draw();}
      finally{for(const {mesh,original} of bands)mesh.material=original;}
    },
    dispose(){for(const {cut} of bands)cut.dispose();}
  };
}

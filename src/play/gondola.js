import {Group,MathUtils,Vector3} from 'three';
import {groundById,ranges} from '../islands.js';
import {stops} from '../west-bay.js';
import {art,batch} from './art.js';

// The world motor may be stationary in reduced-motion mode, or continue
// running while this outing is paused. Borrow its render resources but pose
// the rotor on the outing clock, never changing the resident simulation.
function boarding(ctx,board,center) {
  const {transit,group}=ctx;
  const source=transit.moving.get('wheel');
  if(!source||!group)return;
  const wheel=source.clone();
  const imported=wheel.getObjectByName('rotor');
  const rotor=imported??wheel.children[0]?.children.find(part=>part.isGroup&&part.children.length>8);
  if(!rotor)return;
  const cabins=imported?rotor.children.filter(part=>/^cabin_\d+$/.test(part.name)).sort((a,b)=>a.name.localeCompare(b.name)):
    rotor.children.filter(n=>n.isGroup);
  if(!cabins.length)return;
  const initial=rotor.rotation.z,original=source.visible;
  if(!imported)rotor.parent.visible=true;
  const selected=cabins[board.index%cabins.length];
  // Only the occupied cabin opens for the cutaway. The other 41 imported
  // gondolas remain the actual supplied model, including their mounts.
  selected.visible=false;
  const body=new Group(),k=art(body);
  body.name='occupied-gondola';
  k.box(0,-.056,0,.218,.043,.331,'#164652');
  k.box(0,-.036,0,.222,.011,.333,'#edaa3f');
  for(const side of [-1,1]){
    k.box(0,.001,side*.088,.184,.017,.084,'#b8523c');
    k.box(0,.016,side*.131,.183,.057,.012,'#c25b3e');
    for(const z of [-.145,.145])k.bar([side*.094,-.046,z],[side*.094,.152,z],.007,'#fff1cc');
    k.bar([side*.094,.031,-.14],[side*.094,.031,.14],.008,'#fff1cc');
  }
  k.box(0,.148,0,.214,.021,.329,'#23858b');
  k.box(0,.162,0,.09,.019,.19,'#f3bc4c');
  batch(body);
  wheel.name='outing-wheel';
  source.visible=false;wheel.visible=true;
  group.add(wheel,body);
  return {
    turn(elapsed){
      rotor.rotation.z=initial+elapsed*2*Math.PI/board.lap;
      for(const cabin of cabins)cabin.rotation.z=-rotor.rotation.z;
      selected.getWorldPosition(center);
      center.y-=.16;
      body.position.copy(center);
    },
    dispose(){
      wheel.removeFromParent();
      wheel.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
      source.visible=original;
    }
  };
}

export function rideWheel(ctx) {
  const {transit,en}=ctx;
  const campus=groundById.get('soochow'), mountain=ranges.find(r=>r.profile==='tashan');
  const views=[[campus,5,'東吳人權學程','Soochow'],[mountain,9,'阿里山','Alishan'],[stops[1],3,'西灣轉運中心','West Bay']];
  const board=transit.wheelDoor(transit.seconds);
  const center=new Vector3(),target=new Vector3();
  const ride=boarding(ctx,board,center);
  let yaw=0,pitch=0,seat=1,look=-1,elapsed=0,next=4,finished=false;
  function step(dt,input={}) {
    if(finished)return;
    elapsed+=dt;
    if(ride)ride.turn(elapsed);
    else center.copy(transit.wheelCar(board.index));
    const autoView=ctx.auto&&!ctx.reduced&&elapsed>=next;
    if(input.a||autoView) {
      if(autoView)next+=6;
      look=(look+1)%views.length;
      yaw=pitch=0;
    }
    if(input.b){seat*=-1;look=-1;yaw=pitch=0;}
    yaw+=(input.lookX||0)+(input.x||0)*dt*1.5;
    pitch=MathUtils.clamp(pitch+(input.lookY||0)+(input.z||0)*dt,-1.08,.75);
    for(let i=0;i<2;i++) {
      const side=i?-seat:seat;
      ctx.actor(i,center.x,center.y-.055,center.z-side*.078,side===1?0:Math.PI,'sit',1,.157);
    }
    const name=look<0?(en?'Drag to look around':'拖曳環視'):views[look][en?3:2];
    const phase=Math.min(100,Math.round(elapsed/board.lap*100));
    ctx.status(name+' · '+phase+'%');
    if(elapsed>=board.lap) {
      finished=true;
      ctx.finish(en?'One full turn above the bay':'海風摩天輪環遊一圈',1);
    }
  }
  function aim(view,focus,aspect,first) {
    let angle=seat===1?0:Math.PI,tilt=-.12;
    if(look>=0) {
      const [site,y]=views[look];
      target.set(site.x,y,site.z).sub(center);
      angle=Math.atan2(target.x,target.z);tilt=Math.atan2(target.y,Math.hypot(target.x,target.z));
    }
    angle+=yaw;tilt=MathUtils.clamp(tilt+pitch,-1.4,1.4);
    const dir=target.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt));
    const reach=aspect<.8?1.24:1.04;
    if(first){
      view.position.copy(center).addScaledVector(dir,.20);view.position.y+=.10;
      focus.copy(view.position).addScaledVector(dir,6);
    }else{
      view.position.copy(center).addScaledVector(dir,-reach);view.position.y+=.16;
      focus.copy(center).addScaledVector(dir,look<0?.02:.48);
    }
    view.fov=first?68:aspect<.8?63:54;
  }
  step(0);
  return {step,aim,dispose:ride?.dispose};
}

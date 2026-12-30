import {Group,MathUtils,Vector3} from 'three';
import {rideWheel} from './gondola.js';
import {drivingRoute} from './driving-routes.js';
import {driveControl} from './drive-control.js';
import {vehicles} from './vehicles.js';
import {art,batch} from './art.js';

// cockpit eye height, distance ahead of pivot, orbit radius, orbit height
const views={
  rail:[.84,1.24,4.7,2.16],forest:[.85,1.26,3.33,2.84],
  bus:[.89,1.68,4.3,2.01],bus2:[.441,.84,2.56,2.45],
  bike:[.94,.12,2.21,1.34],scooter:[.95,.12,2.33,1.74],
  duck:[1.087,.61,3.58,2.15],boat:[1,.67,3.96,1.84],flight:[.472,1.67,5.69,2.01]
};
function dashboard(ctx,id){
  const panel=new Group(),k=art(panel);
  panel.name='driver-instruments';
  const paint=id==='forest'?'#843c2a':id==='duck'?'#ffa726':'#254956';
  k.box(0,0,0,.33,.077,.057,paint);
  k.box(0,.04,0,.322,.006,.048,'#95a6a4');
  k.box(0,.005,-.031,.266,.053,.006,'#152d37');
  for(let i=-5;i<=5;i++){
    const a=i*.227;
    k.box(.048*Math.sin(a),-.022+.045*Math.cos(a),-.036,.003,.009,.002,
      i<-3?'#ff9075':'#fff0c0').rotation.z=-a;
  }
  for(const side of [-1,1])for(let j=0;j<3;j++)
    k.box(side*(.062+j*.024),.009,-.036,.015,.008,.002,j===0?'#edb368':'#67dbc3');
  batch(panel);
  const speed=art(panel).box(0,0,-.039,.004,.046,.002,'#ff6139');
  ctx.group.add(panel);panel.visible=false;
  return (view,first,yaw,pitch,ratio)=>{
    panel.visible=first;
    if(!first)return;
    const angle=(ratio-.5)*-2.32;
    speed.position.set(.022*Math.sin(angle),-.022+.022*Math.cos(angle),-.039);
    speed.rotation.z=-angle;
    panel.rotation.set(-pitch,yaw,0,'YXZ');
    panel.position.set(0,-.31*Math.tan(view.fov*Math.PI/360),.315).applyQuaternion(panel.quaternion).add(view.position);
  };
}
export function createGame(ctx){
  if(ctx.id==='wheel')return rideWheel(ctx);
  const {id}=ctx,route=drivingRoute(id,ctx.en),control=driveControl(route,ctx);
  const car=vehicles(ctx,route),instruments=dashboard(ctx,id);
  const {root}=car,{s}=control;
  const dir=new Vector3(),offset=new Vector3();
  const [eye,nose,reach,rise]=views[id];
  let yaw=0,pitch=0,follow=0,ready=false;
  function step(dt,input={}){
    control.step(dt,input);
    car.update(s);
    const turn=(input.lookX||0)+(!route.lane?(input.x||0)*dt*1.1:0);
    yaw+=turn;
    pitch=MathUtils.clamp(pitch+(input.lookY||0),-.58,.72);
    const facing=root.rotation.y;
    const arc=Math.atan2(Math.sin(facing-follow),Math.cos(facing-follow));
    follow=ready?follow+arc*(1-Math.exp(-dt*9)):facing;
    ready=true;
  }
  function aim(view,focus,aspect,first){
    const portrait=aspect<.82;
    const pos=root.position;
    // The train enters a real masonry bore. Keep the camera at platform
    // height inside the arch until the last coach has cleared the portal.
    const terminal=s.d-route.stops.at(-2)?.at;
    const tunnel=id==='rail'&&terminal>2&&terminal<34;
    const heading=follow+yaw;
    const slope=MathUtils.clamp(-root.rotation.x,-.57,.57);
    view.fov=first?(portrait?86:71):(portrait?72:54);
    if(first){
      const tilt=MathUtils.clamp(slope+pitch-.083,-1.15,1.15);
      const x=s.cycle||s.flying?0:id==='bus2'?-.126:-.201;
      view.position.set(x,eye,nose).applyQuaternion(root.quaternion).add(pos);
      dir.set(Math.sin(heading)*Math.cos(tilt),Math.sin(tilt),Math.cos(heading)*Math.cos(tilt));
      focus.copy(view.position).addScaledVector(dir,4);
      instruments(view,true,heading,tilt,s.v/route.speed);
    }else{
      instruments(view,false);
      const side=tunnel?.22:id==='forest'?-.36:id==='bus2'?-.13:s.cycle?.12:s.flying?.26:.49;
      // The first scooter bay backs onto the shopping centre. Start tight
      // and extend the boom only after the rider clears the shop front.
      const backing=id==='scooter'?MathUtils.smoothstep(s.d,0,3.5):1;
      const radius=tunnel?3.15:MathUtils.lerp(.87,reach*(portrait?1.18:1),backing);
      const h=tunnel?1.75:MathUtils.lerp(1.34,Math.max(.81,rise+pitch*reach*.64+(portrait?.36:0)),backing);
      offset.set(-Math.sin(heading+side)*radius,h,-Math.cos(heading+side)*radius);
      view.position.copy(pos).add(offset);
      focus.copy(pos);
      focus.y+=eye*.74+Math.sin(slope)*.57;
      if(!tunnel)focus.addScaledVector(dir.set(Math.sin(heading),0,Math.cos(heading)),s.cycle?.62:.43);
    }
  }
  step(0);
  return {step,aim,dispose:car.dispose};
}

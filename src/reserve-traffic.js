import * as T from 'three';
import {groundById} from './islands.js';
import {scooterReserve} from './scooter-reserve.js';
import {makeMotorcycle} from './motorcycle.js';

// M1 uses the housing and shopping strips. The hospital keeps its own
// ambulance lane. One local courier serves each remaining district.
const districts=[
  ['learning-island','#388998','#ffe59d'],
  ['leisure-island','#d67341','#fbedd3'],
  ['airport-island','#395974','#f4ac40']
];
const surface=1.658;
const radius=.455;
const bend=Math.PI*radius;
const asphalt=new T.MeshStandardMaterial({roughness:.81,vertexColors:true});
function laneSurface(span,width) {
  // A rounded turnaround, an inset hairline and dashed centre stripe
  // share a single vertex buffer. No kerbs or posts on the walking plane.
  const vertices=[],colors=[];
  function vertex(x,z,y,c) {
    vertices.push(x,y,z);
    colors.push(c.r,c.g,c.b);
  }
  function strip(inner,outer,y,color) {
    const c=new T.Color(color), slices=14;
    const arc=(a,r,s)=>vertex(r*Math.cos(a),s*span/2+r*Math.sin(a),y,c);
    const angles=[];
    for(const s of [1,-1])for(let k=0;k<=slices;k++)
      angles.push([Math.PI*(k/slices+(s===1?0:1)),s]);
    angles.forEach(([a,s],i)=>{
      const [b,t]=angles[(i+1)%angles.length];
      arc(a,inner,s);arc(b,outer,t);arc(a,outer,s);
      if(inner || s!==t) {arc(a,inner,s);arc(b,inner,t);arc(b,outer,t);}
    });
  }
  strip(0,width/2,0,'#788687');
  strip(width/2-.10,width/2-.06,.007,'#fbe5bd');
  const amber=new T.Color('#ffcd73');
  for(let z=.13-span/2;z<span/2-.32;z+=.68)
    for(const [x,d] of [[-.022,0],[-.022,.32],[.022,.32],[-.022,0],[.022,.32],[.022,0]])
      vertex(x,z+d,.007,amber);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const lane=new T.Mesh(geometry,asphalt);
  lane.receiveShadow=true;
  return lane;
}

function courier(id,paint,jacket,phase) {
  const island=groundById.get(id);
  const {line:[[x,z],[u,v]],width,local}=scooterReserve(id);
  const yaw=Math.atan2(u-x,v-z),span=Math.hypot(u-x,v-z)-width;
  const half=span+bend;
  const lane=laneSurface(span,width);
  lane.name='local-courier-'+id;
  lane.position.set(island.x+local[0],surface,island.z+local[1]);
  lane.rotation.y=yaw;
  const bound=new T.Sphere(lane.position.clone(),span/2+1.4);
  let bike,speed=0,distance=half*phase,previous,hold=0;
  const at=new T.Vector3();
  function pose() {
    const s=distance%half, turn=Math.max(0,s-span)/radius;
    const sign=distance<half?1:-1;
    bike.position.set(-sign*radius*Math.cos(turn),.003,
      sign*(Math.min(s,span)-span/2+radius*Math.sin(turn)));
    bike.rotation.y=turn+(sign===1?0:Math.PI);
    bike.userData.steer(turn?1/radius:0);
  }
  function clearance(people,sin,cos) {
    let gap=Infinity;
    if(!people)return gap;
    for(const p of people) {
      if(p.y<surface-.21 || p.y>surface+.6)continue;
      const dx=p.x-at.x,dz=p.z-at.z;
      if(Math.abs(dx)>2.3 || Math.abs(dz)>2.3)continue;
      const ahead=dx*sin+dz*cos;
      if(ahead>0 && Math.abs(dx*cos-dz*sin)<.61)gap=Math.min(gap,ahead);
    }
    return gap;
  }
  function update(seconds,view,people,staff,reduced,night) {
    lane.visible=!view || view.intersectsSphere(bound);
    if(!lane.visible){ previous=undefined;return; }
    // Keep the general map cheap. Geometry is built only for a close view.
    if(!bike) {
      bike=makeMotorcycle('scooter',paint,jacket,false,false,true);
      bike.name='district-courier';
      lane.add(bike);
      pose();
    }
    const dt=T.MathUtils.clamp(seconds-(previous??seconds),0,.2);
    previous=seconds;
    const angle=yaw+bike.rotation.y;
    const sin=Math.sin(angle),cos=Math.cos(angle);
    at.copy(bike.position).applyQuaternion(lane.quaternion).add(lane.position);
    const gap=Math.min(clearance(people,sin,cos),clearance(staff,sin,cos));
    const left=span-distance%half;
    const target=gap<.99?0:(.39+.68*T.MathUtils.smoothstep(left,0,1.4))*T.MathUtils.smoothstep(gap,.86,2.05);
    const braking=target<.55 || hold>0;
    const turn=left<.85 && !reduced && Math.cos(seconds*7.5)>0;
    bike.userData.signal(turn?1:0,braking || reduced);
    if(reduced){speed=0;return;}
    hold=Math.max(0,hold-dt);
    speed=T.MathUtils.clamp(hold?0:target,speed-1.8*dt,speed+.75*dt);
    let travel=Math.min(speed*dt,Math.max(0,gap-.81));
    if(left>0 && left<=travel) {
      travel=left;
      speed=0;
      hold=night?4.25:2.75;
    }
    distance=(distance+travel)%(2*half);
    bike.userData.roll(travel);
    pose();
  }
  return {lane,update};
}
export function reserveTraffic(){
  const group=new T.Group();
  const routes=districts.map(([id,paint,jacket],i)=>courier(id,paint,jacket,.16+i*.64));
  group.name='local-scooter-routes';
  group.add(...routes.map(route=>route.lane));
  function update(seconds,enabled,view,people,staff,reduced,night) {
    group.visible=Boolean(enabled);
    if(group.visible)for(const route of routes)route.update(seconds,view,people,staff,reduced,night);
  }
  group.visible=false;
  return {group,update};
}

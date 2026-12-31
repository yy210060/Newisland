import {BoxGeometry,Color,DynamicDrawUsage,Group,InstancedMesh,MeshStandardMaterial,Object3D,SphereGeometry,Vector3} from 'three';
import {teams,legAt} from './ekiden-clock.js';

const white=0xfff9db, navy=0x162d49, gold=0xffcb36, skins=[0xffcc9d,0x955838,0xd08b5e,0x754829];
const clamp=n=>Math.min(1,Math.max(0,n));
const {sin,cos,PI}=Math;
// Local +Z faces the direction of travel. One buffer per primitive type.
// The whole cast is separate from the roster, ledger, and resident picker.
function batch(group,round,capacity,dynamic=true){
  const mesh=new InstancedMesh(round?new SphereGeometry(1,10,7):new BoxGeometry(2,2,2),
    new MeshStandardMaterial({roughness:.78}),capacity);
  const item=new Object3D(),root=new Object3D(),color=new Color();
  mesh.frustumCulled=false;mesh.count=0;
  if(dynamic)mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  group.add(mesh);
  function start(x,y,z,yaw,scale=1){
    root.position.set(x,y,z);root.rotation.y=yaw;root.scale.setScalar(scale);root.updateMatrix();
  }
  function add(x,y,z,w,h,d,tint,angle=0,roll=0){
    item.position.set(x,y,z);item.rotation.set(angle,0,roll);item.scale.set(w,h,d);
    item.updateMatrix();item.matrix.premultiply(root.matrix);
    const i=mesh.count++;
    mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,color.set(tint));
  }
  function end(){
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.boundingSphere=null;
  }
  return {mesh,start,add,end};
}

export function relayCast(parent,race,course){
  const group=new Group();group.name='relay-cast';parent.add(group);
  const figures=batch(group,true,1056),fabric=batch(group,false,280),gate=batch(group,false,200,false);
  const ball=figures.add,flat=fabric.add;
  const markers=course.roads.map(path=>[path[0],path.find(p=>p.distanceTo(path[0])>.1)]);
  if(race.id!==1)markers.push([course.roads.at(-1).at(-1),course.roads.at(-1).at(-2)]);
  const crowd=[];
  for(const [i,[p,q]] of markers.entries()){
    const yaw=Math.atan2(q.x-p.x,q.z-p.z),x=cos(yaw),z=-sin(yaw);
    const campus=course.stops[i]==='campus',hill=course.stops[i]==='hakone';
    gate.start(p.x,p.y+.02,p.z,yaw);
    if(!hill){
      for(const side of [-1,1]){
        const u=side*(campus?1.68:1.17);
        gate.add(u,.087,0,.18,.087,.2,navy);
        gate.add(u,1.46,0,.046,1.39,.046,white);
        gate.add(u,2.14,0,.075,.59,.068,0xc63d2f);
        gate.add(u+side*.24,2.48,0,.2,.29,.024,0xc63d2f,0,side*.1);
        gate.add(u+side*.24,2.48,-.028,.12,.075,.012,white);
      }
      if(campus){
        gate.add(0,2.89,0,1.79,.21,.11,navy);
        for(let j=-4;j<=4;j++)gate.add(j*.32,2.91,0,.075,.14,.125,j===0?gold:white,0,-.45);
      }
    }
    for(const side of [-1,1]){
      const r=side*(hill?1.23:campus?2.2:1.51);
      crowd.push({x:hill?p.x+1.12:p.x+x*r,y:p.y,z:p.z+z*r,angle:yaw-side*PI/2,seed:i*2+(side>0?1:0)});
    }
  }
  gate.end();
  const points=teams.map(()=>new Vector3()),extra=new Vector3();
  const support=new Vector3(),rear=new Vector3();
  const targets=teams.map(()=>new Vector3());
  const endpoints=markers.map(([p])=>p.clone().add(new Vector3(0,.85,0)));
  let clock=0;
  function runner(index,seed,x,y,z,yaw,motion,carry,reach=0,cheer=false){
    const jersey=teams[index][2],skin=skins[seed%4],hair=seed%3===2?0x613427:0x222336;
    const size=cheer?1.16:1.45;
    figures.start(x,y+.018,z,yaw,size);fabric.start(x,y+.018,z,yaw,size);
    const cycle=clock*(11.9+index*.12)+seed*1.8;
    const bob=.044*motion*Math.abs(sin(cycle)),hip=.525+bob,head=hip+.542;
    const lean=motion*.067;
    ball(0,.006,0,.24,.008,.225,0x596356);
    ball(0,hip+.187,lean,.178,.242,.129,jersey,.16*motion);
    ball(0,hip,.005,.179,.117,.132,navy);
    ball(0,head,lean*1.8,.186,.203,.188,skin);
    ball(0,head+.09,lean*1.8-.038,.193,.145,.196,hair);
    ball(0,head+.082,lean*1.8,.2,.035,.199,white);
    ball(-.085,head+.07,lean*1.8-.2,.096,.023,.037,white,0,cos(cycle)*.25);
    flat(0,hip+.17,lean+.125,.084,.057,.008,white,.09*motion);
    for(let n=0;n<=index%3;n++)flat((n-index%3/2)*.033,hip+.167,lean+.136,.01,.026,.006,navy);
    if(carry){
      // A cloth sash crosses the chest and back. During the exchange it
      // lifts off the shoulder and passes through the two outstretched hands.
      const w=1-Math.abs(reach);
      if(w>.08)for(const side of [-1,1])flat(0,hip+.209,lean+side*.136,.033,.252*w,.013,gold,.1*motion,-.64);
      flat(-.16,hip+.04,lean-.123,.04,.091,.015,gold,.37+motion*.36,Math.sin(cycle)*.24);
    }
    for(const sign of [-1,1]){
      const k=sign*sin(cycle),thigh=motion*(.15+.87*k),calf=thigh-motion*(.23+1.08*Math.max(0,-sign*cos(cycle)));
      let u=hip,v=0;
      function bone(dx,angle,len,r,tint){
        const dy=-cos(angle)*len,dz=sin(angle)*len;
        ball(dx,u+dy*.5,v+dz*.5,r,.5*len+r*.44,r,tint,-angle);
        u+=dy;v+=dz;
      }
      bone(.09*sign,thigh,.234,.078,navy);
      bone(.09*sign,calf,.218,.057,skin);
      ball(.09*sign,u,v,.059,.067,.061,white);
      ball(.09*sign,u-.031,v+.039,.076,.047,.122,white);
      ball(.09*sign,u-.057,v+.042,.076,.023,.128,jersey);
      const swing=cheer?2.44+.38*sin(clock*4+seed):-.24-motion*.82*k;
      const extend=(sign*reach>0)?Math.abs(reach):0;
      const upper=swing*(1-extend)+1.49*reach*extend;
      u=hip+.314;v=lean;
      bone(sign*.19,upper,.172,.067,jersey);
      bone(sign*.2,upper+(1-extend)*(motion?1.4:.2),.155,.049,skin);
      ball(sign*.2,u,v,.056,.056,.056,skin);
      ball(sign*.071,head+.014,lean*1.8+.174,.017,.027,.013,navy);
      if(cheer&&sign===1){
        flat(.21,u+.12,v,.01,.16,.01,white);
        flat(.21,u+.25,v+.095,.014,.068,.105,jersey,.18*sin(clock*4+seed));
      }
    }
  }
  function supportCart(p,yaw){
    fabric.start(p.x,p.y,p.z,yaw);figures.start(p.x,p.y,p.z,yaw);
    flat(0,.29,0,.29,.15,.51,white);
    flat(0,.46,-.16,.267,.158,.25,0x305562);
    flat(0,.638,-.16,.297,.025,.29,0xe43f2a);
    flat(0,.35,0,.3,.05,.52,0xe43f2a);
    for(const s of [-1,1]){
      for(const u of [-1,1])ball(.284*s,.153,.32*u,.072,.142,.142,navy);
      flat(.185*s,.29,.524,.068,.054,.014,gold);
    }
  }
  function frame(now,seconds){
    clock=seconds;
    figures.mesh.count=fabric.mesh.count=0;
    for(const c of crowd)runner(c.seed%teams.length,c.seed,c.x,c.y,c.z,c.angle,0,false,0,true);
    for(const [team,splits] of race.splits.entries()){
      const point=points[team],leg=legAt(splits,now),start=splits[leg],end=splits[leg+1];
      const running=now>=start&&now<end;
      let yaw=course.position(team,now,point);
      const age=(now-start)/1000,left=(end-now)/1000;
      const exchange=running&&(leg>0&&age<1.7||leg<course.roads.length-1&&left<1.7);
      const dir=left<age?1:-1;
      const approach=exchange?clamp(1-Math.min(age,left)/1.7):0;
      if(!running&&now>=end)yaw+=PI;
      runner(team,team*3+leg,point.x,point.y,point.z,yaw,running?1:0,true,dir*approach);
      targets[team].copy(point);targets[team].y+=.85;
      if(exchange){
        const offset=dir*(.62+1.3*(1-approach));
        extra.copy(point);extra.x+=sin(yaw)*offset+dir*.4*cos(yaw);extra.z+=cos(yaw)*offset-dir*.4*sin(yaw);
        runner(team,team*3+leg+dir,extra.x,extra.y,extra.z,yaw,1,false,-dir*approach);
        fabric.start(point.x,point.y+.018,point.z,yaw,1.45);
        flat(.19*dir,.77,dir*.255,.037,.068,.24*approach+.04,gold,-.14);
      }
      if(team===0&&running&&age>4&&left>4){
        const angle=course.position(0,now,support,-2.3);
        course.position(0,now,rear,-3);
        if(rear.distanceTo(point)>2.2&&points.every((p,i)=>!i||p.distanceTo(support)>1))supportCart(support,angle);
      }
    }
    figures.end();fabric.end();
  }
  return {frame,targets,endpoints,group,dispose(){
    for(const batch of [gate,figures,fabric]){
      const obj=batch.mesh;obj.geometry.dispose();obj.material.dispose();obj.dispose();
    }
    group.removeFromParent();
  }};
}

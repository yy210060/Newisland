import * as T from 'three';
import {art} from './art.js';

const clamp=T.MathUtils.clamp, tau=Math.PI*2, dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const person=(x,z,side)=>({x,z,side,yaw:side===1?Math.PI:0,pose:'idle',hold:0,jump:0,speed:0});
function move(p,x,z,speed,dt){
  const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz),step=Math.min(len,dt*speed);
  if(len>.015){p.x+=dx*step/len;p.z+=dz*step/len;p.yaw=Math.atan2(dx,dz);}
  p.speed=len>.015?step/Math.max(dt,.001):0;
}
function drive(p,input,v,dt){
  const x=input.x||0,z=input.z||0;
  move(p,p.x+x,p.z+z,v*Math.min(1,Math.hypot(x,z)),dt);
}
function act(p,pose,hold=.38){p.pose=pose;p.hold=hold;}
function leap(p){if(p.jump<=0)p.jump=.62;}
function jumpHeight(p){return Math.max(0,5.4*p.jump*(.62-p.jump));}
function update(p,dt){
  p.jump=Math.max(0,p.jump-dt);p.hold-=dt;
}
function separate(team,w,d,net=false){
  for(let i=0;i<team.length;i++){
    const a=team[i];
    for(let j=i+1;j<team.length;j++){
      const b=team[j],range=dist(a,b);
      if(range>=.57)continue;
      const amount=(.57-range)*.5;
      const x=amount*(range?(a.x-b.x)/range:1),z=amount*(range?(a.z-b.z)/range:0);
      a.x+=x;a.z+=z;b.x-=x;b.z-=z;
    }
    a.x=clamp(a.x,-w,w);a.z=net?a.side*clamp(a.z*a.side,.39,d):clamp(a.z,-d,d);
  }
}

function kit(ctx,count,ox,oz){
  const {group,id}=ctx, a=art(group),track=id==='track',shuttle=id==='badminton';
  const say=(zh,en)=>ctx.en?en:zh;
  const r=shuttle?.082:id==='basketball'?.16:.147;
  const ball=new T.Group();ball.name='sports-ball';group.add(ball);
  const m=art(ball);
  if(!track){
    m.ball(0,0,0,r,id==='basketball'?'#ff8330':id==='volleyball'?'#f9c623':'#fff5de');
    if(shuttle){
      const skirt=new T.Mesh(new T.CylinderGeometry(.112,.037,.19,9),new T.MeshStandardMaterial({color:'#faf6df'}));
      skirt.position.y=.135;ball.add(skirt);m.cyl(0,.042,0,.079,.038,'#187c76');
    }else if(id==='football'){
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/2, y=i<4?.077:-.077;
        const d=angle+(y<0?.79:0);
        m.ball(.107*Math.sin(d),y,.107*Math.cos(d),.037,'#173e59');
      }
    }else for(let i=0;i<3;i++){
      const seam=new T.Mesh(new T.TorusGeometry(r,.009,4,24),new T.MeshBasicMaterial({color:id==='basketball'?'#643817':'#134ca2'}));
      seam.rotation.set(i===1?1.57:0,i===2?1.57:0,0);ball.add(seam);
    }
  }
  const ring=new T.InstancedMesh(new T.RingGeometry(.231,.282,20).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false}),count);
  ring.name='team-rings';ring.frustumCulled=false;group.add(ring);
  const at=new T.Matrix4(),color=new T.Color();
  const shadow=a.cyl(0,.017,0,.178,.008,'#384d49');shadow.visible=!track;
  const rackets=[];
  if(shuttle)for(let i=0;i<count;i++){
    const frame=new T.Group();group.add(frame);
    const g=art(frame);
    g.cyl(0,.16,0,.019,.32,'#e5583e');
    frame.add(new T.Mesh(new T.TorusGeometry(.167,.018,5,16),new T.MeshStandardMaterial({color:'#f5c64c'})));
    frame.children[1].position.y=.475;
    const strings=new T.Mesh(new T.CircleGeometry(.16,18),new T.MeshBasicMaterial({color:'#cceeff',side:T.DoubleSide,transparent:true,opacity:.45}));
    strings.position.y=.475;frame.add(strings);rackets.push(frame);
  }
  let note='',ttl=0,done=false,last='';
  function announce(zh,en,t=1.25){note=say(zh,en);ttl=t;}
  function status(dt,text){
    ttl-=dt;const s=ttl>0?note:text;
    if(s!==last){ctx.status(s);last=s;}
  }
  function finish(text,n){if(done)return;done=true;ctx.finish(text,n);}
  const shirts=[{outfit:4},{outfit:1},{outfit:0}];
  function actors(team,active=0){
    ring.count=team.length;
    for(let i=0;i<team.length;i++){
      const p=team[i],x=ox+p.x,z=oz+p.z,y=jumpHeight(p);
      const pose=p.hold>0?p.pose:p.jump>0?'jump':p.speed>2.3?'run':p.speed>.14?'walk':'idle';
      const shirt=track?(count===6?i%3:Math.floor(i/4)):p.side>0?0:1;
      ctx.actor(i,x,y,z,p.yaw,pose,1,i===0&&!ctx.auto?undefined:shirts[shirt]);
      at.makeTranslation(x,.025,z);ring.setMatrixAt(i,at);
      ring.setColorAt(i,color.set(i===active?'#ffe749':['#48ebff','#ff5948','#6bef86'][shirt]));
      const racket=rackets[i];
      if(racket){
        racket.position.set(x+.26*Math.cos(p.yaw),y+.74,z-.26*Math.sin(p.yaw));
        racket.rotation.set(p.hold>0?.44+Math.cos(p.hold*10)*.86:.28,p.yaw,-.4,'YXZ');
      }
    }
    ring.instanceMatrix.needsUpdate=true;
    if(ring.instanceColor)ring.instanceColor.needsUpdate=true;
  }
  function show(p,dt){
    ball.position.set(ox+p.x,Math.max(r,p.y),oz+p.z);
    if(shuttle)ball.rotation.z=Math.atan2(-p.vx,p.vy);
    else{ball.rotation.x+=p.vz*dt/r;ball.rotation.z-=p.vx*dt/r;}
    shadow.position.set(ox+p.x,.015,oz+p.z);
    shadow.scale.x=shadow.scale.z=.176/(1+p.y*.19);
  }
  function aim(view,focus,aspect,x=0,z=0,w=4.4,d=6,safeDepth=0){
    // In portrait the score and touch pad take roughly a fifth of the
    // height each. Leave the two baselines clear in the overview only.
    const portrait=ctx.auto?0:1-T.MathUtils.smoothstep(aspect,.74,1.12);
    const vertical=Math.max(d,w/Math.max(.33,aspect),safeDepth*portrait);
    if(safeDepth&&id!=='football')z+=.28*portrait;
    view.fov=45;
    focus.set(ox+x,.25,oz+z);
    view.position.copy(focus).add(new T.Vector3(0,2.12,1.30).multiplyScalar(vertical));
  }
  return {say,announce,status,finish,actors,show,aim,r,stopped:()=>done};
}

export {person,move,drive,act,leap,jumpHeight,update,separate,kit,clamp,tau,dist};

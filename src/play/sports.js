import * as T from 'three';
import {art} from './art.js';
import {pitchX,goalZ,goalHalf,goalBar,trackPoint,courtX,courts,rimHeight,rimEnd,nets} from './park.js';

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
  function aim(view,focus,aspect,x=0,z=0,w=4.4,d=6){
    const vertical=Math.max(d,w/Math.max(.33,aspect));
    view.fov=45;
    focus.set(ox+x,.25,oz+z);
    view.position.copy(focus).add(new T.Vector3(0,2.12,1.30).multiplyScalar(vertical));
  }
  return {say,announce,status,finish,actors,show,aim,r,stopped:()=>done};
}

// Hits displace only the backing panel. Its front posts and the bottom
// anchors stay fixed while the mesh gives, oscillates and returns to rest.
function rebound(ctx){
  let mesh,points,key,life=0;
  function clear(){
    if(mesh){mesh.geometry.attributes.position.copyArray(points);mesh.geometry.attributes.position.needsUpdate=true;}
    mesh=null;
  }
  return {
    strike(side){
      clear();if(ctx.reduced)return;
      mesh=ctx.group.parent?.getObjectByName('goal-net-'+side);
      if(!mesh)return;
      points=mesh.geometry.attributes.position.array.slice();key=side;life=.62;
    },
    tick(dt){
      if(!mesh)return;
      life-=dt;if(life<=0){clear();return;}
      const pos=mesh.geometry.attributes.position;
      const strength=Math.sin((.62-life)*15)*life*key*.68;
      for(let i=0;i<pos.count;i++){
        const w=1-Math.abs(points[i*3]-pitchX)/goalHalf;
        const tension=Math.sin(Math.PI*(points[i*3+1]-.02)/goalBar);
        pos.setZ(i,points[i*3+2]+strength*w*tension);
      }
      pos.needsUpdate=true;
    },clear
  };
}

function scrimmage(ctx){
  const basket=ctx.id==='basketball',practice=ctx.mode==='practice',auto=ctx.auto;
  const w=basket?3.1:4.3,d=basket?4.4:goalZ,n=basket?2:4;
  const k=kit(ctx,n*2,basket?courtX:pitchX,basket?courts.basketball:0);
  const net=rebound(ctx),team=[];
  const ball={x:0,y:k.r,z:0,vx:0,vy:0,vz:0};
  const points=[0,0];
  let clock=180,owner,age=0,cooldown=0,freeze=0,next=1,flight=0,shot=null,passes=0,serial=0,sprint=0;
  function reset(side){
    team.length=0;
    for(const s of practice?[1]:[1,-1]){
      team.push(person(0,s*(s===side?.45:d*.32),s));
      team.push(person(-s*w*.62,s*d*.23,s));
      if(!basket)team.push(person(s*w*.56,s*d*.45,s),person(0,s*(d-.49),s));
    }
    owner=side===1||practice?0:n;age=0;shot=null;flight=0;cooldown=.48;
    const p=team[owner];
    Object.assign(ball,{x:p.x,y:k.r,z:p.z,vx:0,vy:0,vz:0});
  }
  reset(1);
  const isKeeper=i=>!basket&&i%n===n-1;
  function collect(i){
    owner=i;age=0;cooldown=.41;shot=null;flight=0;
    if(isKeeper(i))act(team[i],'reach');
  }
  function target(i,input){
    const p=team[i];
    let choice,top=-Infinity;
    for(let j=0;j<team.length;j++){
      const q=team[j];
      if(j===i||q.side!==p.side||isKeeper(j))continue;
      const len=dist(q,p)||1;
      const aim=((q.x-p.x)*(input.x||0)+(q.z-p.z)*(input.z||0))/len;
      const score=aim*3-(q.z-p.z)*p.side*.29+(j===0&&!auto?1:0)-len*.07;
      if(score>top){top=score;choice=q;}
    }
    return choice;
  }
  function release(i,x,z,shoot,jump=false){
    const p=team[i],len=Math.hypot(x-ball.x,z-ball.z);
    const t=shoot?(basket?.79+len*.045:Math.max(.22,len/12)):Math.max(.19,len/8.9);
    const tight=team.some(q=>q.side!==p.side&&dist(p,q)<.84);
    const side=p.side;
    if(shoot){
      serial++;
      const drift=Math.sin(serial*5.37+clock*.76);
      if(basket){
        x+=drift*(.177+Math.max(0,len-2.27)*.18+(tight?.38:0))*(jump?.7:1);
        ball.y=1.11+jumpHeight(p);
      }else x+=drift*(tight?.34:.12);
    }
    p.yaw=Math.atan2(x-ball.x,z-ball.z);
    act(p,basket?'throw':'kick');
    ball.vx=(x-ball.x)/t;ball.vz=(z-ball.z)/t;
    ball.vy=shoot?(basket?(rimHeight-ball.y)/t+4.9*t:1.55+Math.min(1.64,len*.22)):(basket?1.8:.46);
    if(shoot)shot={side,value:basket?(len>2.77?3:2):1};
    else {shot=null;passes++;}
    owner=-1;flight=0;cooldown=.17;
  }
  function score(side,value){
    points[side===1?0:1]+=value;next=-side;freeze=1.28;
    if(!basket)net.strike(-side);
    for(const q of team)if(q.side===side)act(q,'cheer',freeze);
    const message=basket?k.say('命中！','Basket!'):k.say('進球！','Goal!');
    k.announce(message+'  '+points.join(' : '),message+'  '+points.join(' : '));
  }
  function loose(dt){
    const b=ball;
    const oldY=b.y;
    flight+=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;
    b.y+=b.vy*dt-4.9*dt*dt;b.vy-=9.8*dt;
    if(b.y<k.r){
      b.y=k.r;b.vy=Math.abs(b.vy)*(basket?.59:.4);
      const drag=Math.exp(-dt*(basket?2.5:1.34));
      b.vx*=drag;b.vz*=drag;
    }
    if(basket&&shot&&oldY>rimHeight&&b.y<=rimHeight){
      const range=Math.hypot(b.x,b.z+shot.side*rimEnd);
      if(range<.233){score(shot.side,shot.value);return;}
      if(range<.49){b.vx+=Math.sign(b.x||1)*1.2;b.vz=shot.side*2.24;b.vy=2.47;}
      shot=null;
    }
    if(!basket&&Math.abs(b.z)>=d){
      if(Math.abs(b.x)<goalHalf-k.r*.54&&b.y<goalBar-k.r*.55){
        const side=Math.sign(-b.z);
        score(side,1);return;
      }
      if(Math.abs(Math.abs(b.x)-goalHalf)<.21||Math.abs(b.y-goalBar)<.15)b.vx*=.67;
    }
    if(Math.abs(b.x)>w-.12){b.x=clamp(b.x,-w+.12,w-.12);b.vx*=-.72;}
    if(Math.abs(b.z)>d){b.z=clamp(b.z,-d+.09,d-.09);b.vz*=-.60;shot=null;}
    if(cooldown>0||b.y>1.4||basket&&shot&&b.vy>0)return;
    for(let i=0;i<team.length;i++){
      const p=team[i],keeper=isKeeper(i);
      if(dist(p,b)>(keeper?.61:.44)||b.y>(keeper?1.30:basket?.98:.50))continue;
      if(keeper&&shot)k.announce('守門員撲救','Saved!');
      collect(i);break;
    }
  }
  function play(dt,input){
    age+=dt;cooldown-=dt;
    const nearest={};
    for(let i=0;i<team.length;i++){
      const p=team[i];
      update(p,dt);
      if(!isKeeper(i)&&(i!==0||auto)&&(nearest[p.side]==null||dist(p,ball)<dist(team[nearest[p.side]],ball)))nearest[p.side]=i;
    }
    for(let i=0;i<team.length;i++){
      const p=team[i],s=p.side,index=i%n,owns=owner===i;
      const ally=team[owner]?.side===s;
      if(!i&&!auto){
        if(!basket&&input.jump)sprint=.72;
        sprint-=dt;
        drive(p,input,(input.fast||sprint>0)?4.68:3.45,dt);
        if(input.jump&&basket)leap(p);
      }else if(isKeeper(i)){
        if(owns){
          const q=target(i,{});
          if(age>.65)release(i,q.x,q.z,false);
          p.speed=0;
        }else{
          const intercept=ball.vz*s>1&&Math.abs(ball.z-d*s)<3.3;
          const x=ball.x+(intercept?ball.vx*.14:0);
          move(p,clamp(x*(intercept?1:.64),-1.29,1.29),s*(d-.48),intercept?3.44:2.65,dt);
          p.yaw=Math.atan2(ball.x-p.x,ball.z-p.z);
          if(intercept)act(p,'reach',.22);
        }
        continue;
      }else if(owns){
        const close=d+s*p.z;
        const open=team.every(q=>q.side===s||dist(q,p)>1.04);
        const x=.6*Math.sin(clock*1.35+i);
        move(p,x,-s*(d-1.18),basket?2.18:2.62,dt);
        if(age>.55&&close<(basket?3.24:4.05)&&!practice){
          if(basket)leap(p);
          release(i,basket?0:1.37*Math.sin(serial*16.13+clock*1.8),-s*(basket?rimEnd:d+.29),true,true);
        }else if(age>.64&&(!open||age>1.22&&passes%3!==2||practice)){
          const q=target(i,{});if(q)release(i,q.x,q.z,false);
        }
      }else if((!ally||owner<0)&&nearest[s]===i){
        move(p,ball.x+ball.vx*.092,ball.z+ball.vz*.092,2.84,dt);
      }else{
        const flank=index===1?-1:index===2?1:0;
        const support=ally||owner<0;
        const x=clamp((support?.65:.48)*w*flank*s+.19*ball.x,-w+.43,w-.43);
        const z=support?ball.z-s*(index===2?-2:1.7):s*d*.31+ball.z*.3;
        move(p,x,clamp(z,-d+1.18,d-1.18),2.42,dt);
      }
      if(owner>=0&&!owns&&team[owner].side!==s&&cooldown<=0&&!isKeeper(owner)&&dist(p,team[owner])<.88){
        const attempt=i===0&&!auto?(basket?input.b:input.a):age>.48&&Math.sin(clock*4.8+i*5.41)>.61;
        if(attempt){collect(i);act(p,basket?'reach':'kick');k.announce('成功截球','Intercepted');}
      }
    }
    separate(team,w-.24,d-.31);
    if(owner>=0){
      const p=team[owner];
      ball.x=clamp(p.x+.32*Math.sin(p.yaw),-w+.18,w-.18);
      ball.z=clamp(p.z+.32*Math.cos(p.yaw),-d+.15,d-.15);
      ball.y=basket?.17+.51*Math.abs(Math.sin(age*7.9))+jumpHeight(p):k.r;
      ball.vx=0;ball.vz=p.speed*Math.cos(p.yaw);
      if(!auto&&owner===0){
        if(basket?input.a:input.b){
          const aim=Math.abs(input.x||0)>.08?input.x*1.21:clamp(-p.x*.38,-1.18,1.18);
          release(0,basket?0:aim,-(basket?rimEnd:d+.29),true,p.jump>0);
        }else if(basket?input.b:input.a){
          const q=target(0,input);if(q)release(0,q.x,q.z,false);
        }
      }
    }else loose(dt);
  }
  return {
    step(dt,input={}){
      if(k.stopped())return;
      clock=Math.max(0,clock-dt);net.tick(dt);
      if(freeze>0){
        freeze-=dt;
        ball.z=clamp(ball.z+ball.vz*dt,-d-.55,d+.55);
        ball.y=Math.max(k.r,ball.y-2.46*dt);ball.vz*=Math.exp(-dt*6.5);
        if(freeze<=0)reset(next);
      }else play(dt,input);
      k.actors(team);k.show(ball,dt);
      const sec=Math.ceil(clock),timer=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
      const scoreline=points.join(' : ');
      const hint=owner===0&&!auto?k.say('持球，攻向上方','Attack ↑'):owner<0?k.say('追球','Loose ball'):k.say('藍隊攻向上方','Blue attacks ↑');
      k.status(dt,timer+'   '+scoreline+'   '+hint);
      if(!clock){net.clear();k.finish(k.say('終場 ','Full time ')+scoreline,points[0]);}
    },
    aim(view,focus,aspect,first){
      if(first){
        const p=team[0];
        k.aim(view,focus,aspect,p.x*.57,.45+p.z*.63,basket?2.45:3.36,basket?4.25:6.76);
        return;
      }
      // The stacked portrait scoreboard covers more of the far goal.
      // Pull back slightly to keep both goal mouths inside the live area.
      const portrait=1-T.MathUtils.smoothstep(aspect,.66,1.18);
      const follow=basket?.28:.82+.23*portrait+(ctx.reduced?0:clamp(ball.z*.04,-.34,.34));
      k.aim(view,focus,aspect,0,follow,basket?4.24:6.15,basket?6.55:11.82+1.54*portrait);
    },
    dispose:net.clear
  };
}

export function createGame(ctx){
  if(ctx.id==='football'||ctx.id==='basketball')return scrimmage(ctx);
  if(ctx.id==='track')return race(ctx);
  return rally(ctx);
}

function race(ctx){
  const relay=ctx.mode!=='practice',legs=relay?4:1,lanes=relay?[2,0,4]:[2,0,4,1,3,5];
  const k=kit(ctx,legs*lanes.length,0,0),a=art(ctx.group),team=[];
  const squads=lanes.map((lane,i)=>{
    for(let j=0;j<legs;j++)team.push(person(0,0,i? -1:1));
    return {lane,runner:0,m:0,pace:0,armed:false,end:0,penalty:0,
      baton:relay?a.cyl(0,0,0,.034,.33,['#fcc837','#00aadd','#f34d39'][i]):null};
  });
  let elapsed=-3,started=ctx.auto,gas=1,boost=0;
  const own=squads[0];
  function advance(s,i,dt,input){
    const human=!ctx.auto&&!i;
    if(elapsed>0&&!s.end&&(!human||started)){
      const push=human&&(input.fast||input.heldB||boost>0)&&gas>.025;
      if(human)gas=clamp(gas+dt*(push?-.16:.084),0,1);
      s.penalty=Math.max(0,s.penalty-dt);
      const target=human?(push?8.05:6.03)+Math.min(1,Math.abs(input.z||0))*.45:
        6.41+.36*Math.sin(elapsed*.72+i*2.2)+.19*Math.cos(i*3);
      s.pace=T.MathUtils.damp(s.pace,s.penalty?0:target,4,dt);
      s.m+=dt*s.pace;
      if(human&&input.a&&s.m>87&&s.runner<legs-1)s.armed=true;
      if(s.m>=100){
        if(s.runner===legs-1){s.m=100;s.end=elapsed;s.pace=0;}
        else{
          if(human){
            s.penalty=s.armed?0:1.3;
            k.announce(s.armed?'交棒成功':'交棒稍慢',s.armed?'Clean exchange':'Late exchange');
            gas=1;
          }
          s.runner++;s.m-=100;s.armed=false;
        }
      }
    }
    for(let j=0;j<legs;j++){
      const p=team[legs*i+j],active=j===s.runner;
      update(p,dt);
      const ready=j===s.runner+1&&s.m>93;
      const metres=active?s.m:ready?0:(j-s.runner)*1.42;
      const passing=active&&j>0&&s.m<3;
      const lane=active?(passing?.94*(1-s.m/3):0):1;
      const target=trackPoint(s.lane+lane,metres);
      if(!active&&elapsed>0)move(p,target.x,target.z,ready?4.1:2.24,dt);
      else {p.x=target.x;p.z=target.z;p.speed=active?s.pace:0;}
      p.yaw=target.yaw;
      if(s.end)act(p,'cheer');
      else if(ready||active&&s.m>=96&&j<legs-1)act(p,'reach',.22);
      else if(active&&elapsed<0)act(p,'crouch',.15);
      if(active&&s.baton){
        s.baton.position.set(p.x+.19*Math.cos(p.yaw),.76+.09*Math.sin(s.m*2.4),p.z-.19*Math.sin(p.yaw));
        s.baton.rotation.z=.51*Math.sin(s.m*1.31);
      }
    }
  }
  return {
    step(dt,input={}){
      if(k.stopped())return;
      elapsed+=dt;
      if(!started&&elapsed>=-.28&&(input.a||input.heldA||input.z<-.3))started=true;
      if(input.b)boost=.9;boost-=dt;
      if(input.jump&&started)leap(team[own.runner]);
      squads.forEach((s,i)=>advance(s,i,dt,input));
      k.actors(team,own.runner);
      const rank=1+squads.filter(s=>s!==own&&(s.end&&(!own.end||s.end<own.end)||!s.end&&s.runner*100+s.m>own.runner*100+own.m)).length;
      let info=elapsed<0?k.say('預備 ','Ready ')+Math.ceil(-elapsed):!started?k.say('按起跑鍵出發','Press Start to run'):
        k.say('第 '+rank+' 名  ','#'+rank+'  ')+(relay?(own.runner+1)+'/4 · ':'')+Math.floor(own.m)+' m · '+elapsed.toFixed(1)+' s · '+Math.round(gas*100)+'%';
      if(own.m>87&&own.runner<legs-1&&!own.armed&&!ctx.auto)info=k.say('現在按交棒！','Pass the baton now!');
      k.status(dt,info);
      if(own.end)k.finish(k.say('第 '+rank+' 名  ','#'+rank+'  ')+own.end.toFixed(2)+' s',lanes.length+1-rank);
    },
    aim(view,focus,aspect,first){
      const p=team[own.runner];
      // Steady north-up tracking keeps lane changes and exchanges visible.
      if(ctx.reduced&&!first)k.aim(view,focus,aspect,pitchX,1.3,10,18.8);
      else k.aim(view,focus,aspect,p.x,p.z,first?2.11:3.32,first?3.68:5.46);
    }
  };
}

// Doubles volleyball supports a short set to the other player. Badminton
// is singles: the shuttle loses horizontal speed as it descends.
function rally(ctx){
  const volley=ctx.id==='volleyball',n=volley?2:1,practice=ctx.mode==='practice';
  const z0=courts[ctx.id],height=nets[ctx.id],k=kit(ctx,2*n,courtX,z0);
  const team=[],scores=[0,0];
  const b={x:0,z:0,y:.92,vx:0,vz:0,vy:0};
  const marker=new T.Mesh(new T.RingGeometry(.284,.336,20).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fff2a7'}));
  ctx.group.add(marker);
  let server=1,serve=0,delay=0,last=1,hits=0,clock=180,contact=0,travel=0,aimX=0,aimZ=0,receiver=0,setting=false,strong=false;
  function reset(){
    team.length=0;
    for(const s of [1,-1]){
      team.push(person(volley?-1.35*s:0,3.41*s,s));
      if(volley)team.push(person(1.27*s,1.97*s,s));
    }
    marker.visible=false;serve=.91;hits=0;contact=0;
  }
  reset();
  function point(side,why){
    scores[side>0?0:1]++;delay=1.08;
    server=practice?1:side;
    marker.visible=false;
    const result=why+'  '+scores.join(' : ');
    k.announce(result,result,1);
    for(const p of team)if(p.side===side)act(p,'cheer',delay);
    b.vx=b.vy=b.vz=0;
  }
  function hit(index,smash,serving,input){
    const p=team[index],human=!ctx.auto&&index===0;
    hits++;last=p.side;travel=0;contact=0;
    setting=volley&&!serving&&!smash&&index===0&&human;
    const jumping=p.jump>0;
    // A low, standing smash risks the tape. A jump raises the point
    // of contact and lets a player direct a much flatter attack.
    b.y=serving?1.17:clamp(b.y,.46,1.45+jumpHeight(p));
    const time=serving?1.31:setting?1.22:smash?(jumping?.84:.72):1.43;
    if(setting){
      receiver=1;
      aimX=clamp(team[1].x,-2.18,2.18);aimZ=1.24;
    }else{
      const oscillate=hits*1.57+clock*1.4;
      const difficulty=practice?.57:1;
      aimX=human?clamp((input.x||0)*2.75-p.x*.25,-2.92,2.92):
        Math.sin(oscillate)*difficulty*(smash?2.86:2.4);
      aimZ=-last*(human?clamp(2.62-(input.z||0)*1.28,1.17,4.17):
        2.55+Math.cos(oscillate*1.77)*difficulty*1.36);
      receiver=last>0?n:0;
      if(volley){
        const a=team[receiver],q=team[receiver+1],end={x:aimX,z:aimZ};
        if(dist(a,end)>dist(q,end))receiver++;
      }
    }
    b.duration=time;b.vx=(aimX-b.x)/time;b.vz=(aimZ-b.z)/time;
    b.vy=(k.r-b.y)/time+4.9*time;
    marker.position.set(courtX+aimX,.017,z0+aimZ);marker.visible=true;
    p.yaw=Math.atan2(b.vx,b.vz);act(p,serving?'serve':setting?'reach':'hit');
  }
  function step(dt,input={}){
    if(k.stopped())return;
    clock=Math.max(0,clock-dt);
    if(input.a||input.b){contact=.29;strong=!!input.b;}
    for(const p of team)update(p,dt);
    const index=server>0?0:n;
    if(delay>0){delay-=dt;if(delay<=0)reset();}
    else{
      for(let i=0;i<team.length;i++){
        const p=team[i],s=p.side;
        if(!i&&!ctx.auto){
          drive(p,input,input.fast?4.98:3.79,dt);
          if(input.jump)leap(p);
        }else if(!serve&&receiver===i&&travel>.15){
          const fatigue=clamp(hits*.116,0,1.78);
          const speed=(practice?2.68:3.42)+.27*Math.cos(clock+i)-fatigue;
          move(p,aimX,aimZ,speed,dt);
          if(b.vy<0&&b.y<2.22&&dist(p,b)<1.22&&hits%3===2)leap(p);
        }else{
          const x=volley?(i%n?.99:-.99)*s:0;
          move(p,x,(serve&&index===i?3.4:i%n?1.74:2.64)*s,1.87,dt);
        }
        p.yaw=Math.atan2(b.x-p.x,b.z-p.z);
      }
      separate(team,2.95,4.19,true);
      if(serve){
        const p=team[index],user=index===0&&!ctx.auto;
        b.x=p.x;b.z=p.z-p.side*.28;b.y=.92+jumpHeight(p);
        p.yaw=p.side===1?Math.PI:0;
        if(user?input.a||input.b:(serve-=dt)<=0){serve=0;hit(index,false,true,input);}
      }else{
        const oldZ=b.z;travel+=dt;
        if(!volley){
          // Advance the shuttle by a decelerating fraction of the flight.
          const drag=1+.32*Math.cos(Math.PI*(travel-.5*dt)/b.duration);
          b.x+=b.vx*dt*drag;b.z+=b.vz*dt*drag;
        }else{b.x+=b.vx*dt;b.z+=b.vz*dt;}
        b.y+=b.vy*dt-4.9*dt*dt;b.vy-=9.8*dt;
        if(oldZ*b.z<=0&&b.y<height+k.r*.6)point(-last,k.say('觸網','Net'));
        else if(b.y<=k.r){
          const out=Math.abs(b.x)>3.1||Math.abs(b.z)>4.4;
          point(out||Math.sign(b.z)===last?-last:last,out?k.say('出界','Out'):k.say('落地','Point'));
        }else if(travel>.25&&b.vy<0){
          for(let i=0;i<team.length;i++){
            const p=team[i],human=!ctx.auto&&!i;
            if((setting?i!==1:last===p.side)||p.side*b.z<0||dist(p,b)>(volley?.94:1.03))continue;
            if(b.y>1.43+jumpHeight(p)||b.y<.28)continue;
            if(human?contact>0:receiver===i){
              hit(i,human?strong:p.jump>0,false,input);
              break;
            }
          }
        }
      }
    }
    contact-=dt;k.show(b,dt);k.actors(team);
    const hint=serve?(server>0?k.say('按發球開始','Serve now'):k.say('對手發球','Receive serve')):
      receiver===0?k.say('站到黃圈，球下落時擊球','Reach the ring and hit on descent'):k.say('準備接球','Get ready');
    k.status(dt,scores.join(' : ')+'   '+hint);
    if(clock<=0||Math.max(...scores)>=7&&(Math.abs(scores[0]-scores[1])>1||Math.max(...scores)>=11)){
      k.finish(k.say('終場 ','Final ')+scores.join(' : '),scores[0]);
    }
  }
  return {step,aim(view,focus,aspect,first){k.aim(view,focus,aspect,first?team[0].x*.55:0,first?1.34:.17,first?2.78:4.14,first?4.6:6.18);}};
}

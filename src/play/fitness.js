import * as T from 'three';
import {art,batch} from './art.js';

const {clamp,damp}=T.MathUtils;
const ink='#1d4655',teal='#14807f',gold='#ffbf49',cream='#f5e9c9',coral='#ed5737',timber='#a9653c';
function garden(ctx,length,halfWidth){
  const root=new T.Group();root.name='river-garden';ctx.group.add(root);
  const a=art(root),mid=6-length/2;
  a.box(0,-.77,mid,halfWidth*2+6,1.37,length+4,'#bd976d');
  a.box(0,-.14,mid,halfWidth*2+6.1,.21,length+4.07,'#81ac65');
  a.box(0,-.53,mid,110,.09,length+90,'#5ab2be');
  for(const side of [-1,1]){
    for(let i=0;i<=length/3;i++){
      const x=(halfWidth+1.22+.31*Math.sin(i))*side,z=4-i*3;
      a.cyl(x,.49,z,.13,1.08,'#946241',7);
      for(const j of [-1,0,1]){
        const tree=a.ball(x+j*.37,(j===0?1.72:1.29)+.19*Math.sin(i),z,.7,j===0?'#4d8d60':i%4?'#72a054':'#e39d42');
        tree.scale.y*=1.35;
      }
      a.cyl((halfWidth+2.59)*side,.38,z,.062,.84,ink,8);
    }
    for(const y of [.42,.77])a.box(side*(halfWidth+2.59),y,mid,.068,.08,length+2,ink);
    for(let i=0;i<9;i++){
      const v=a.ball(side*(halfWidth+13+i%2*7),-1,mid+(i-4)*8,5,i%2?'#6a9e92':'#89a997');
      v.scale.set(7.7,2+(i%4),6);
    }
  }
  for(let i=0;i<8;i++){
    const hill=a.ball(-20+i*5.7,-1,mid-length/2-16-2*Math.sin(i),1,i%2?'#6a9e92':'#89a997');
    hill.scale.set(7,3.4+Math.sin(i*2.26)*1.72,5.26);
  }
  for(let j=0;j<15;j++){
    const x=5*Math.sin(j*8),z=mid-length/2-3-j*.38;
    a.box(x,-.477,z,.89+.62*Math.sin(j),.022,.063,'#accecd');
  }
  return {a,bake(){
    batch(root);
    // The silhouettes are small at play distance. Use a lighter shared
    // sphere for every tree and distant ridge in this batch.
    for(const mesh of root.children)if(mesh.geometry?.type==='SphereGeometry'){
      mesh.geometry.dispose();mesh.geometry=new T.SphereGeometry(1,10,7);
    }
  }};
}

function controls(ctx){
  let ended=false,msg='',timeout=0,previous;
  const say=(zh,en)=>ctx.en?en:zh;
  function note(zh,en,d=.84){msg=say(zh,en);timeout=d;}
  function display(dt,base){
    timeout-=dt;
    const text=timeout>0?msg:base;
    if(previous!==text){ctx.status(text);previous=text;}
  }
  function finish(summary,n){if(ended)return;ended=true;ctx.finish(summary,n);}
  function camera(view,focus,aspect,width,depth,x,y,z,tilt=.72){
    view.fov=46;
    const distance=2.43*Math.max(depth,width/Math.max(.36,aspect));
    focus.set(x,y,z);view.position.set(x,y+distance*Math.sin(tilt),z+distance*Math.cos(tilt));
  }
  return {say,note,display,finish,camera,ended:()=>ended};
}

function skateboard(parent,index){
  const root=new T.Group();parent.add(root);
  root.name='skateboard-'+index;
  const a=art(root),color=index?teal:coral;
  a.box(0,.106,0,.37,.058,.75,color);
  a.box(0,.144,0,.35,.022,.73,ink);
  for(const s of [-1,1]){
    a.box(0,.136,s*.424,.36,.051,.151,color).rotation.x=-s*.35;
    a.bar([-.18,.07,s*.26],[.18,.07,s*.26],.024,ink);
    for(const x of [-.16,.16])a.cyl(x,.056,s*.26,.056,.058,gold,10).rotation.z=Math.PI/2;
  }
  return batch(root);
}

function skate(ctx){
  const k=controls(ctx),{a,bake}=garden(ctx,73,4.82);
  a.box(0,-.052,-30,9.6,.104,71,'#71878e');
  for(let i=0;i<29;i++){
    for(const s of [-1,1]){
      a.box(s*4.64,.072,4-i*2.4,.23,.144,2.34,i%2?cream:coral);
      a.box(s*3.81,.008,4-i*2.4,.04,.016,1.21,cream);
    }
  }
  const sequence=ctx.mode==='practice'?['jump','rail','gate','jump']:['gate','jump','rail','gate','jump','gate','rail','jump'];
  const course=sequence.map((type,i)=>({type,at:6+i*7.35,x:[-1.24,.4,1.32,-1.66,.55,1.43,-1.25,.4][i]}));
  const end=course.at(-1).at+5.94;
  for(const {at,x,type} of course){
    const z=3-at;
    for(const s of [-1,1]){
      a.box(x+.18*s,.007,z+2.27,.084,.014,.51,gold,s*.75);
      if(type==='gate'){
        a.cyl(x+s*1.04,.58,z,.068,1.16,teal,8);
        a.ball(x+s*1.04,1.18,z,.11,gold);
        a.box(x+s*1.04,.128,z,.32,.25,.32,cream);
      }else if(type==='rail'){
        a.cyl(x,.228,z-1+s*.9,.039,.456,ink,8);
      }
    }
    if(type==='rail'){
      a.box(x,.462,z-1,.104,.096,2.36,gold);
      a.box(x,.023,z-1,.43,.046,2.44,teal);
    }
    if(type==='jump'){
      a.box(x,.14,z,2.73,.28,.47,coral);
      for(let j=-3;j<=3;j++)a.box(x+j*.39,.18,z+.24,.15,.088,.018,cream);
    }
  }
  for(let j=0;j<2;j++)for(let i=-8;i<8;i++)a.box(i*.56+.28,.009,3-end-.56*j,.56,.018,.56,(i+j)%2?ink:cream);
  bake();
  const people=[0,1].map(i=>{
    // Adaptive riders use their own wheels on the course (WCMX).
    const chair=!ctx.auto&&!i?ctx.profile?.chair:ctx.roster?.[i]?.usesWheelchair;
    return {board:chair?null:skateboard(ctx.group,i),x:i?-.76:0,s:i?-2:0,v:0,h:0,vy:0,drive:0,grind:false,
      next:0,points:0,stun:0,boost:0,arm:0,energy:1,chain:0,best:0,rest:false};
  });
  let clock=0;
  function ride(p,i,dt,input){
    if(i&&p.s>=end+1){
      ctx.actor(i,p.x,p.board?.16:0,3-p.s,0,'cheer');
      return;
    }
    const auto=i||ctx.auto;
    const ob=course[p.next],remaining=ob?ob.at-p.s:Infinity;
    const onRail=ob?.type==='rail'&&remaining<.18&&remaining> -2.22;
    if(!auto&&input.a)p.boost=1.24;
    if(!auto&&input.b)p.arm=1.2;
    p.boost-=dt;p.arm-=dt;p.stun-=dt;
    // A push costs stamina only when the wheels are on the pavement.
    // Coasting between obstacles or slowing into a narrow line restores it.
    const brake=!auto&&input.z<-.4;
    const pushing=!auto&&!brake&&!p.rest&&(input.z>.4||input.heldA||p.boost>0);
    if(p.h===0)p.energy=clamp(p.energy+dt*(pushing?-.21:brake?.32:.125),0,1);
    if(!p.energy)p.rest=true;
    else if(p.energy>.34)p.rest=false;
    const acceleration=auto?3.43:brake?1.33:pushing?5.13:3.52;
    p.v=damp(p.v,p.stun>0?.94:acceleration,3.64,dt);
    const leader=people[0];
    const pass=i && Math.abs(p.s-leader.s)<1.47 && Math.abs(p.x-leader.x)<.83;
    const aim=pass?(p.x<leader.x?-1:1):auto?clamp(((ob?.x??0)-p.x)*2.28,-1,1):input.x||0;
    p.drive=damp(p.drive,aim,10,dt);
    if(!p.grind)p.x=clamp(p.x+p.drive*dt*3.77,-3.89,3.89);
    const jump=auto?ob&&ob.type!=='gate'&&remaining>.78&&remaining<1.37:input.jump;
    if(jump&&p.h<=.001&&p.stun<=0){
      p.vy=4.1;
      if(!auto)p.energy=Math.max(0,p.energy-.055);
    }
    if(onRail&&Math.abs(p.x-ob.x)<.53&&p.h>.32&&(auto||input.heldB||p.arm>0||p.grind)){
      p.h=.512;p.vy=0;p.x=ob.x;p.grind=true;
    }else{
      p.h=Math.max(0,p.h+p.vy*dt-5.6*dt*dt);
      p.vy=p.h>0?p.vy-11.2*dt:0;
    }
    p.s+=dt*p.v;
    if(ob&&p.s>ob.at+(ob.type==='rail'?2.22:0)){
      const dx=Math.abs(p.x-ob.x);
      const success=ob.type==='gate'?dx<.91:ob.type==='rail'?p.grind:dx<=1.4&&p.h>.28;
      if(success){
        p.points+=ob.type==='rail'?2:1;
        p.chain++;
        p.best=Math.max(p.chain,p.best);
        p.energy=Math.min(1,p.energy+.06*Math.min(3,p.chain));
      }else{
        p.chain=0;
        if(ob.type==='jump'&&dx<1.51||ob.type==='rail'&&dx<.24)p.stun=.68;
      }
      if(!i){
        if(success&&p.chain>=2&&ob.type!=='rail')k.note(p.chain+' 連段・回體力',p.chain+' streak · recharge');
        else if(success)k.note(ob.type==='rail'?'磨杆 +2':'通過 +1',ob.type==='rail'?'Grind +2':'Clear +1');
        else k.note('調整下一次路線','Missed. Line up the next trick.');
      }
      p.grind=false;p.next++;
    }
    const x=p.x,z=3-p.s;
    if(p.board){
      p.board.position.set(x,p.h,z);
      p.board.rotation.set(p.h>0?p.vy*.055:0,-p.drive*.38,p.drive*.126);
      ctx.actor(i,x,p.h+.16,z,Math.PI*.53-p.drive*.38,p.h>0||p.stun>0?'crouch':'idle');
    }else ctx.actor(i,x,p.h,z,Math.PI-p.drive*.38,p.h>0?'reach':'run');
  }
  return {
    step(dt,input={}){
      if(k.ended())return;
      clock+=dt;
      people.forEach((p,i)=>ride(p,i,dt,input));
      const p=people[0],ob=course[p.next],type=ob?.type;
      const distance=ob?Math.max(0,ob.at-p.s):0;
      const ready=type!=='gate'&&distance>0&&distance<=Math.max(.58,p.v*.50)&&p.h<=0;
      const hint=p.grind?k.say('磨杆中','Grinding'):ready?k.say('現在起跳','Jump now'):
        type==='rail'?k.say('起跳後按磨杆','Jump, then grind'):type==='gate'?k.say('穿越雙柱','Through gate'):
        type==='jump'?k.say('跳過橘色路障','Jump the block'):k.say('衝線','Finish');
      const line=ob&&Math.abs(ob.x-p.x)>.42?(ob.x<p.x?'← ':'→ '):'';
      ctx.meter?.(p.energy,k.say('體力','Stamina'));
      k.display(dt,line+hint+' · '+Math.ceil(ob?distance:end-p.s)+' m · '+p.points+k.say(' 分',' pts'));
      if(p.s>=end)k.finish(k.say('完賽 ','Finish ')+clock.toFixed(1)+' s · '+p.points+k.say(' 分 · 最佳連段 ',' pts · Best streak ')+p.best,p.points);
    },
    aim(view,focus,aspect,first){
      const p=people[0];
      k.camera(view,focus,aspect,first?2.23:3.98,first?2.86:4.26,p.x*(first?.91:.55),.39,1.06-p.s,first?.39:.54);
    }
  };
}

function yoga(ctx){
  const k=controls(ctx),{a,bake}=garden(ctx,14,5.86);
  for(let i=0;i<27;i++)a.box(0,-.034,5-i*.422,11.48,.089,.416,i%3?'#d5a679':'#cc9568');
  for(const s of [-1,1]){
    for(const z of [-3.1,2.42]){
      a.box(s*4.19,1.64,z,.175,3.28,.175,timber);
      a.box(s*4.19,.16,z,.36,.32,.36,ink);
      a.cyl(s*3.66,2.71,z,.164,.47,gold,12);
      a.cyl(s*3.66,3.09,z,.024,.54,timber);
    }
    a.box(s*4.19,3.28,-.3,.23,.221,6.7,timber);
    for(let i=0;i<5;i++){
      a.cyl(s*5.07,.35,-2.7+i*1.12,.31,.66,teal);
      a.ball(s*5.07,.9,-2.7+i*1.12,.44,i%2?'#7d9b4e':'#76a972');
    }
  }
  for(let j=0;j<10;j++)a.box(-4.1+j*.91,3.46,-2.91,.145,.177,1.16,cream);
  a.box(0,3.245,-3.1,9.23,.188,.18,timber);
  for(const [x,z] of [[0,1.17],[-2.32,-.21],[2.32,-.21]]){
    a.box(x,.048,z,1.25,.047,2.19,x?teal:coral);
    for(const s of [-1,1])a.box(x,.076,z+s*.923,1.21,.01,.032,gold);
    a.cyl(x+.9,.222,z-.83,.097,.438,cream);
    a.cyl(x+.9,.473,z-.83,.063,.071,ink);
  }
  bake();
  const circle=(r,w,tint)=>{
    const m=new T.Mesh(new T.TorusGeometry(r,w,7,56),new T.MeshStandardMaterial({color:tint}));
    ctx.group.add(m);m.position.set(0,1.54,-2.99);return m;
  };
  circle(1.19,.035,cream);
  const guide=circle(1,.078,gold);
  const cycles=ctx.mode==='practice'?2:5;
  let time=0,prev=-1,success=false,total=0,aligned=0,latched=false,turn=0;
  return {
    step(dt,input={}){
      if(k.ended())return;
      time+=dt;
      const phase=Math.min(2*cycles-1,Math.floor(time/4)),inhale=phase%2===0;
      const target=[0,-1,1,0,0][phase>>1],side=ctx.auto?target:Math.abs(input.x)>.30?Math.sign(input.x):0;
      if(phase!==prev){prev=phase;success=false;aligned=0;latched=false;}
      if(input.a||input.b)latched=inhale?input.a:input.b;
      turn=ctx.reduced?side:damp(turn,side,7.2,dt);
      const t=time*.25-phase;
      const level=inhale?t:1-t;
      guide.scale.setScalar(ctx.reduced?1:.37+.74*T.MathUtils.smootherstep(level,0,1));
      guide.material.color.set(success?teal:gold);
      // A single switch press can select the phase. The player still needs
      // to follow the demonstrators' posture for one continuous second.
      const synced=ctx.auto?t>.13:latched||(inhale?input.heldA:input.heldB);
      const matching=synced&&target===side;
      if(!success){
        aligned=matching?Math.min(1,aligned+dt):0;
        if(aligned>=1){success=true;total++;k.note('動作同步','In sync',.64);}
      }
      ctx.meter?.(aligned,k.say('同步','In sync'));
      const pose=inhale?'stretch':'reach';
      ctx.actor(0,0,.072,1.17,turn*.72,matching?pose:'idle');
      for(const i of [1,2])ctx.actor(i,(i===1?-1:1)*2.32,.072,-.21,target*.72,pose);
      const cue=target===0?k.say('面向前方','Centre'):target<0?k.say('向左','Left'):k.say('向右','Right');
      const breath=inhale?k.say('吸氣','Inhale'):k.say('吐氣','Exhale');
      k.display(dt,(1+(phase>>1))+'/'+cycles+' · '+cue+'  '+breath+'  '+Math.max(1,Math.ceil((1-t)*4)));
      if(time>=cycles*8)k.finish(k.say('同步 ','In sync ')+total+'/'+(2*cycles),total);
    },aim(view,focus,aspect,first){k.camera(view,focus,aspect,first?1.63:3.48,first?1.88:2.25,0,1.11,-.44,.22);}
  };
}

function frisbee(ctx){
  const k=controls(ctx),{a,bake}=garden(ctx,15,4.67);
  for(let i=0;i<15;i++)a.box(0,-.055,5-i,9.21,.11,1,i%2?'#78a957':'#81ae5f');
  for(const side of [-1,1]){
    a.box(0,.01,side*4.62,8.97,.016,.044,cream);
    a.box(4.46*side,.01,0,.044,.016,9.24,cream);
    for(const z of [-4.55,4.55])a.cyl(4.2*side,.124,z,.12,.25,coral,8);
  }
  bake();
  const disc=new T.Group(),d=art(disc);ctx.group.add(disc);
  disc.name='flying-disc';d.cyl(0,0,0,.221,.048,coral,28);d.cyl(0,.028,0,.175,.022,cream,28);
  d.box(.078,.043,0,.104,.012,.075,teal);
  const marker=new T.Mesh(new T.RingGeometry(.27,.357,22).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:gold}));
  ctx.group.add(marker);
  const players=[{x:0,z:3.43},{x:0,z:-3.43}];
  const practice=ctx.mode==='practice';
  let held=0,from=0,air=0,duration=0,x0=0,x1=0,y1=0,clock=60,wait=0,pose=0,leap=0,catchTime=0,total=0,turn=0;
  const wind=clamp(ctx.weather?.wind||0,-1.3,1.3);
  let streak=0,best=0,drop=0;
  return {
    step(dt,input={}){
      if(k.ended())return;
      clock=Math.max(0,clock-dt);wait+=dt;
      const p=players[0],q=players[1],oldX=p.x,oldQ=q.x;
      if(input.jump&&leap===0&&held!==-2)leap=.62;
      if(input.b)catchTime=.41;
      catchTime=Math.max(0,catchTime-dt);pose=Math.max(0,pose-dt);
      const speed=input.fast?5.12:3.74;
      const chase=(x,t,v)=>x+clamp(t-x,-dt*v,dt*v);
      if(ctx.auto)p.x=chase(p.x,held<0&&from?x1:0,4);
      else if(held===-2&&from&&input.heldB)p.x=chase(p.x,x1,3.2);
      else p.x=clamp(p.x+dt*(input.x||0)*speed,-3.91,3.91);
      q.x=chase(q.x,held<0&&!from?x1:Math.sin(clock*1.37)*2.1,3.83);
      if(ctx.auto&&held<0&&from&&y1>1.3&&duration-air<.31&&leap<=0)leap=.62;
      leap=Math.max(0,leap-dt);
      const jump=5.4*leap*(.62-leap);
      if(held===-2){
        // A miss lands in the grass. Retrieve it at the marker, or hold
        // Catch for an assisted walk to the fallen disc.
        drop=Math.min(1,drop+dt*2.9);
        const receiver=players[1-from];
        disc.position.y=.055+(y1-.055)*(1-drop*drop);
        disc.rotation.y+=dt*4*(1-drop);
        marker.scale.setScalar(1);
        if(drop===1&&Math.abs(receiver.x-x1)<.5){
          held=1-from;wait=0;pose=0;marker.visible=false;
        }
      }else if(held>=0){
        const carrier=players[held];
        disc.position.set(carrier.x,.81+(held?0:jump),carrier.z+(held?.31:-.31));
        marker.visible=false;
        if(held||ctx.auto?wait>.89:input.a){
          from=held;held=-1;air=0;pose=.42;turn++;
          x0=carrier.x;
          x1=from?Math.sin(turn*1.87)*(practice?1.87:3.48):
            ctx.auto?q.x:clamp(q.x+(input.x||0)*1.47,-4.04,4.04);
          duration=(practice?1.64:1.29)-(from||ctx.auto?0:clamp(input.z||0,-1,1)*.22);
          y1=from&&!practice&&turn%6===0?1.48:.91;
          marker.position.set(x1,.027,players[1-from].z);marker.visible=true;
          marker.material.color.set(y1>1.3?coral:gold);
        }
      }else{
        air+=dt;
        const t=clamp(air/duration,0,1),bend=Math.sin(Math.PI*t);
        marker.scale.setScalar(ctx.reduced?1:1+1.8*(1-t));
        const arc=(from?1:-1)*.67+wind*.23;
        disc.position.set(T.MathUtils.lerp(x0,x1,t)+arc*bend,.81+(y1-.81)*t+bend*.77,(from?-1:1)*3.13*(1-2*t));
        disc.rotation.y+=dt*10;disc.rotation.z=bend*.31;
        if(t>=1){
          const receiver=1-from,dx=Math.abs(players[receiver].x-x1);
          const ready=receiver||ctx.auto||input.heldB||catchTime>0;
          const reached=receiver||y1<1.3||jump>.22;
          const clean=dx<.79&&ready&&reached;
          wait=0;pose=.22;
          if(clean){
            held=receiver;total++;streak++;best=Math.max(streak,best);
            if(!receiver&&dx<.38&&catchTime>.19)k.note('精準接盤！','Perfect catch!');
            else k.note(streak+' 連續接盤','Streak '+streak);
          }else{
            held=-2;drop=0;streak=0;
            k.note(reached?'落地，靠近撿盤':'高盤要跳起接',reached?'Dropped · retrieve':'Jump for the high disc');
          }
        }
      }
      ctx.actor(0,p.x,jump,p.z,Math.PI,pose>0&&from===0?'throw':leap?'jump':held===0?'carry':catchTime||ctx.auto?'reach':oldX===p.x?'idle':'run');
      ctx.actor(1,q.x,0,q.z,0,pose>0&&from===1?'throw':held===1?'carry':oldQ===q.x?'reach':'run');
      const incoming=held===-1&&from;
      const cue=held===-2?k.say('按住接盤撿回','Hold Catch to retrieve'):held===0?k.say('投向夥伴','Throw to partner'):
        incoming&&y1>1.3?k.say('跳起接高盤','Jump and catch'):
        incoming&&duration-air<.38?k.say('現在接盤！','Catch now!'):k.say('移至圓圈接盤','Catch at the ring');
      ctx.meter?.(incoming?Math.min(1,air/duration):0,k.say('接盤時機','Catch timing'));
      k.display(dt,Math.ceil(clock)+' s · '+total+' · '+cue);
      if(!clock)k.finish(k.say('接盤成功 ','Catches ')+total+k.say(' · 最佳連續接盤 ',' · Best streak ')+best,total);
    },aim(view,focus,aspect,first){k.camera(view,focus,aspect,first?3.2:5,first?4.11:6.29,first?players[0].x*.4:0,.42,first?1.15:0,first?.58:1.06);}
  };
}

export function createGame(ctx){
  if(ctx.id==='skate')return skate(ctx);
  if(ctx.id==='yoga')return yoga(ctx);
  return frisbee(ctx);
}

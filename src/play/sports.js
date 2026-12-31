import * as T from 'three';
import {badminton} from './badminton.js';
import {race} from './relay.js';
import {volleyball} from './volleyball.js';
import {pitchX,goalZ,goalHalf,goalBar,courtX,courts,rimHeight,rimEnd} from './park.js';

import {person,move,drive,act,leap,jumpHeight,update,separate,kit,clamp,dist} from './sport-kit.js';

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
  let stamina=1,charge=0,tackle=0,lastTouch=1,possession=1,shotClock=12,restart=null,reboundLive=false;
  function reset(side){
    team.length=0;
    for(const s of practice?[1]:[1,-1]){
      team.push(person(0,s*(s===side?.45:d*.32),s));
      team.push(person(-s*w*.62,s*d*.23,s));
      if(!basket)team.push(person(s*w*.56,s*d*.45,s),person(0,s*(d-.49),s));
    }
    owner=side===1||practice?0:n;age=0;shot=null;flight=0;cooldown=.48;
    if(restart){
      // Return the ball at the boundary where it went out. A goal kick
      // belongs to the keeper, not a forward on the centre spot.
      if(restart.keeper)owner+=n-1;
      Object.assign(team[owner],{x:restart.x,z:restart.z});
      restart=null;
    }
    reboundLive=false;charge=sprint=0;shotClock=12;possession=lastTouch=team[owner].side;
    stamina=Math.min(1,stamina+.23);
    const p=team[owner];
    Object.assign(ball,{x:p.x,y:k.r,z:p.z,vx:0,vy:0,vz:0});
  }
  reset(1);
  const isKeeper=i=>!basket&&i%n===n-1;
  function collect(i){
    const side=team[i].side;
    if(side!==possession)shotClock=12;
    if(reboundLive){k.announce('搶下籃板','Rebound');reboundLive=false;}
    possession=lastTouch=side;charge=0;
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
  function release(i,x,z,shoot,jump=false,power=0){
    const p=team[i],len=Math.hypot(x-ball.x,z-ball.z);
    const human=i===0&&!auto;
    // A tap stays viable. Releasing near 65% gives a faster strike or a
    // tighter shot arc. Waiting too long costs both control and possession.
    const timing=power?clamp(1-Math.abs(power-.65)*4,-.6,1):0;
    const t=shoot?(basket?.79+len*.045:Math.max(.22,len/(12+timing*2.4))):Math.max(.19,len/8.9);
    const tight=team.some(q=>q.side!==p.side&&dist(p,q)<.84);
    const side=lastTouch=p.side;
    if(shoot){
      const fatigue=human?(1-stamina)*.24:0;
      if(human&&power){
        if(timing>.69)k.announce('漂亮出手！','Great timing!',.68);
        else if(timing<.1)k.announce(power>.65?'出手過晚':'出手過早',power>.65?'Late release':'Early release',.68);
      }
      serial++;
      const drift=Math.sin(serial*5.37+clock*.76);
      if(basket){
        const block=team.some(q=>q.side!==side&&dist(q,p)<1.04&&jumpHeight(q)>.16);
        x+=drift*(.177+Math.max(0,len-2.27)*.18+(tight?.38:0)+fatigue)*(jump?.7:1)*(1-.73*timing);
        if(block){x+=Math.sign(x||1)*.51;k.announce('起跳干擾','Contested shot',.7);}
        ball.y=1.11+jumpHeight(p);
      }else x+=drift*((tight?.34:.12)+fatigue)*(1-.8*timing);
      if(human)stamina=Math.max(0,stamina-.07);
      charge=0;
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
  function inbound(expired=false){
    next=practice?1:-lastTouch;
    const endLine=Math.abs(ball.z)>d,keeper=!basket&&endLine&&Math.sign(ball.z)===next&&!practice;
    const corner=!basket&&endLine&&!keeper&&!practice;
    const x=keeper?0:endLine&&!corner?clamp(ball.x,.23-w,w-.23):Math.sign(ball.x||1)*(w-.26);
    const z=keeper?next*(d-.56):clamp(ball.z,.33-d,d-.33);
    restart={x,z,keeper};freeze=.98;charge=0;
    Object.assign(ball,{x,z,vx:0,vy:0,vz:0});
    const text=expired?k.say('進攻超時','Shot clock'):keeper?k.say('球門球','Goal kick'):
      corner?k.say('角球','Corner'):k.say('界外球','Inbound');
    const call=text+' · '+(next===1?k.say('藍隊','Blue'):k.say('紅隊','Red'));
    k.announce(call,call,1.27);
  }
  function loose(dt){
    const b=ball;
    const oldY=b.y,oldX=b.x,oldZ=b.z;
    flight+=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;
    b.y+=b.vy*dt-4.9*dt*dt;b.vy-=9.8*dt;
    if(b.y<k.r){
      b.y=k.r;b.vy=Math.abs(b.vy)*(basket?.59:.4);
      const drag=Math.exp(-dt*(basket?2.5:1.34));
      b.vx*=drag;b.vz*=drag;
    }
    if(basket&&shot&&oldY>rimHeight&&b.y<=rimHeight){
      const t=(oldY-rimHeight)/(oldY-b.y);
      const range=Math.hypot(oldX+(b.x-oldX)*t,oldZ+(b.z-oldZ)*t+shot.side*rimEnd);
      if(range<.233){score(shot.side,shot.value);return;}
      reboundLive=true;
      if(range<.49){shotClock=12;b.vx+=Math.sign(b.x||1)*1.2;b.vz=shot.side*2.24;b.vy=2.47;}
      shot=null;
    }
    if(!basket&&Math.abs(b.z)>=d){
      if(Math.abs(b.x)<goalHalf-k.r*.54&&b.y<goalBar-k.r*.55){
        const side=Math.sign(-b.z);
        score(side,1);return;
      }
      const post=Math.abs(Math.abs(b.x)-goalHalf)<k.r && b.y<=goalBar;
      if(post||Math.abs(b.y-goalBar)<k.r&&Math.abs(b.x)<=goalHalf){
        b.z=Math.sign(b.z)*(d-.12);b.vz*=-.61;b.vx*=.67;shot=null;
        k.announce('擊中門框','Off the frame');
      }
    }
    if(Math.abs(b.x)>w||Math.abs(b.z)>d){inbound();return;}
    if(cooldown>0||b.y>1.4||basket&&shot&&b.vy>0)return;
    for(let i=0;i<team.length;i++){
      const p=team[i],keeper=isKeeper(i);
      const reach=jumpHeight(p);
      if(dist(p,b)>(keeper?.61:.44+reach*.38)||b.y>(keeper?1.30:basket?.98+reach:.50))continue;
      if(keeper&&shot&&Math.abs(b.x-p.x)>.45&&Math.abs(b.vz)>10){
        b.vx=Math.sign(b.x-p.x)*4;b.vz*=.44;b.vy=1;lastTouch=p.side;
        shot=null;cooldown=.2;act(p,'reach');k.announce('撲出底線','Deflected');return;
      }
      if(keeper&&shot)k.announce('守門員撲救','Saved!');
      collect(i);break;
    }
  }
  function play(dt,input){
    age+=dt;cooldown-=dt;tackle-=dt;
    if(basket&&!practice&&!shot&&(shotClock-=dt)<=0){inbound(true);return;}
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
        if(!basket&&input.jump&&stamina>.15)sprint=.82;
        sprint-=dt;
        const running=(input.fast&&stamina>.18||sprint>0)&&stamina>0;
        drive(p,input,running?4.68:3.45,dt);
        const jumping=basket&&input.jump&&!p.jump&&stamina>.2;
        if(jumping)leap(p);
        stamina=clamp(stamina+(jumping?-.23:p.speed>3.6?-.42*dt:p.speed>0?.09*dt:.24*dt),0,1);
        if(!stamina)sprint=0;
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
        if(!auto&&s===1&&age>.24&&(basket?input.b:input.a)){
          release(i,team[0].x,team[0].z,false);
        }else if(age>.55&&close<(basket?3.24:4.05)&&!practice){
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
      if(basket&&i!==0&&!owns&&owner<0&&ball.vy<0&&ball.y<2.24&&dist(p,ball)<.62)leap(p);
      if(owner>=0&&!owns&&team[owner].side!==s&&cooldown<=0&&!isKeeper(owner)&&dist(p,team[owner])<.88){
        const attempt=i===0&&!auto?tackle<=0&&stamina>.12&&(basket?input.b:input.a):age>.48&&Math.sin(clock*4.8+i*5.41)>.61;
        if(attempt){collect(i);act(p,basket?'reach':'kick');k.announce('成功截球','Intercepted');}
      }
    }
    if(!auto&&owner>=0&&team[owner].side<0&&tackle<=0&&(basket?input.b:input.a)){
      tackle=.62;stamina=Math.max(0,stamina-.1);act(team[0],basket?'reach':'kick',.28);
    }
    separate(team,w-.24,d-.31);
    if(owner>=0){
      const p=team[owner];
      ball.x=clamp(p.x+.32*Math.sin(p.yaw),-w+.18,w-.18);
      ball.z=clamp(p.z+.32*Math.cos(p.yaw),-d+.15,d-.15);
      ball.y=basket?.17+.51*Math.abs(Math.sin(age*7.9))+jumpHeight(p):k.r;
      ball.vx=0;ball.vz=p.speed*Math.cos(p.yaw);
      if(!auto&&owner===0){
        const shoot=basket?input.a:input.b,held=basket?input.heldA:input.heldB;
        if((shoot||charge)&&held)charge=Math.min(1,charge+dt);
        if((shoot||charge)&&(!held||charge>=1)){
          const aim=Math.abs(input.x||0)>.08?input.x*1.21:clamp(-p.x*.38,-1.18,1.18);
          release(0,basket?0:aim,-(basket?rimEnd:d+.29),true,p.jump>0,charge);
        }else if(basket?input.b:input.a){
          charge=0;const q=target(0,input);if(q)release(0,q.x,q.z,false);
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
      const hint=owner===0&&!auto?k.say('持球，攻向上方','Attack ↑'):owner<0?k.say('追球','Loose ball'):
        !auto&&team[owner].side===1?k.say('按傳球向隊友要球','Press Pass to call'):k.say('藍隊攻向上方','Blue attacks ↑');
      const countdown=basket&&!practice?' · '+Math.ceil(shotClock)+'s':'';
      k.status(dt,timer+'   '+scoreline+countdown+'   '+hint);
      if(!auto)ctx.meter?.(charge||stamina,charge?k.say('目標 65%','Aim 65%'):k.say('體力','Stamina'),charge>0);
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
      k.aim(view,focus,aspect,0,follow,basket?4.24:6.15,basket?6.55:11.82+1.54*portrait,basket?8.1:14.75);
    },
    dispose:net.clear
  };
}

export function createGame(ctx){
  if(ctx.id==='football'||ctx.id==='basketball')return scrimmage(ctx);
  if(ctx.id==='track')return race(ctx);
  if(ctx.id==='badminton')return badminton(ctx);
  return volleyball(ctx);
}

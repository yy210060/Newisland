import {Mesh,MeshBasicMaterial,RingGeometry} from 'three';
import {courtX,courts,nets} from './park.js';
import {kit,person,drive,move,act,update,leap,jumpHeight,clamp,dist} from './sport-kit.js';

const width=2.62, depth=4.4, shortLine=1.38;
export function badminton(ctx){
  const practice=ctx.mode==='practice', k=kit(ctx,2,courtX,courts.badminton);
  const team=[person(0,0,1),person(0,0,-1)],score=[0,0],energy=[1,1];
  const b={x:0,y:.9,z:0,vx:0,vy:0,vz:0};
  const marker=new Mesh(new RingGeometry(.24,.30,20).rotateX(-Math.PI/2),
    new MeshBasicMaterial({color:0xffe485}));
  marker.name='shuttle-landing';
  ctx.group.add(marker);
  let server=0,serve,delay=0,hits,flight,clock=180,armed=0,smash,side;
  function reset(){
    // Even scores serve from the right court; odd scores serve from the left.
    side=score[server]%2?-1:1;
    for(const [i,p] of team.entries()){
      Object.assign(p,person(side*p.side*1.07,p.side*(i===server?2.32:2.78),p.side));
      energy[i]=Math.min(1,energy[i]+.34);
    }
    serve=!server&&!ctx.auto?8:.95;hits=armed=0;flight=null;marker.visible=false;
  }
  reset();
  function point(i,reason){
    score[i]++;delay=1.15;server=practice?0:i;
    marker.visible=false;act(team[i],'cheer',delay);
    b.vx=b.vy=b.vz=0;
    k.announce(reason+'  '+score.join(' : '),reason+'  '+score.join(' : '),delay);
  }
  function strike(i,kind,input){
    const p=team[i],q=team[1-i],human=i===0&&!ctx.auto,s=p.side;
    const serving=!!serve, jump=jumpHeight(p);
    const low=b.y<.92;
    const tired=energy[i]<.22;
    if(serving && (p.x*side*s<=.04||p.z*s<shortLine)){
      point(1-i,k.say('發球站位錯誤','Service fault'));return;
    }
    if(serving)kind=input.b?'short':'deep';
    else if(kind==='smash' && (low||tired)){
      kind='clear';
      k.announce(low?'擊球點太低，挑高防守':'體力不足，改打高遠球',low?'Low contact · lift':'Tired · clear');
    }
    hits++;
    const aim=human?(input.x||0):clamp(-q.x*.69+1.75*Math.sin(hits*4.3+clock*.46),-1,1);
    // Late, stretched shots are harder to keep inside the singles sideline.
    const error=serving?0:Math.max(0,dist(p,b)-.63)*1.2+(tired?.32:0);
    const x=serving?-s*side*(1.25+.79*aim):aim*(2.31+error);
    const z=-s*({short:1.57,deep:3.94,clear:3.97,drop:.9,smash:2.92}[kind]+
      (serving?0:Math.cos(hits*2.38)*.22));
    const duration={short:1.06,deep:1.52,clear:1.51,drop:1.06,smash:jump>.18?.81:.75}[kind];
    b.y=serving?.89:clamp(b.y,.36,1.58+jump);
    flight={from:i,age:0,duration,x,z,x0:b.x,y0:b.y,z0:b.z,serving,kind};
    marker.position.set(courtX+x,.021,courts.badminton+z);marker.visible=true;
    p.yaw=Math.atan2(x-p.x,z-p.z);act(p,serving?'serve':'hit');
    energy[i]=Math.max(0,energy[i]-(kind==='smash'?.28:kind==='clear'?.08:.04));
    armed=serve=0;
  }
  function advance(dt,input){
    const f=flight;
    f.age+=dt;
    const t=Math.min(1,f.age/f.duration),oldZ=b.z,oldY=b.y;
    // A shuttle brakes sharply after impact. The analytic curve reaches the
    // indicated mark exactly, regardless of display cadence.
    const drag=t+.36*Math.sin(t*Math.PI)/Math.PI;
    b.x=f.x0+(f.x-f.x0)*drag;b.z=f.z0+(f.z-f.z0)*drag;
    b.y=f.y0*(1-t)+k.r*t+4.9*f.duration*f.duration*t*(1-t);
    b.vy=(k.r-f.y0)/f.duration+4.9*f.duration*(1-2*t);
    b.vx=(f.x-f.x0)*(1+.36*Math.cos(Math.PI*t))/f.duration;
    b.vz=(f.z-f.z0)*(1+.36*Math.cos(Math.PI*t))/f.duration;
    const i=1-f.from,p=team[i],human=!ctx.auto&&!i;
    if(oldZ*b.z<=0 && oldZ!==b.z){
      const y=oldY+(b.y-oldY)*oldZ/(oldZ-b.z);
      if(y<nets.badminton+k.r*.5){point(i,k.say('未過網','Into the net'));return;}
    }
    if(t===1){
      const out=Math.abs(b.x)>width || Math.abs(b.z)>depth || b.z*p.side<0 ||
        f.serving && (Math.abs(b.z)<shortLine || b.x*p.side*side<0);
      point(out?i:f.from,out?k.say('出界','Out'):k.say('界內落地','Landed in'));return;
    }
    if(b.z*p.side<0 || b.vy>=0 || b.y<.21 || b.y>1.59+jumpHeight(p))return;
    if(dist(p,b)>(human?1.05:.83)*(.81+energy[i]*.24))return;
    if(human){
      if(armed>0)strike(i,smash?'smash':input.z>.35?'drop':'clear',input);
    }else{
      const open=team[f.from].z*team[f.from].side>2.85;
      strike(i,p.jump>0?'smash':open?'drop':'clear',{});
    }
  }
  return {
    step(dt,input={}){
      if(k.stopped())return;
      clock=Math.max(0,clock-dt);
      if(delay>0){
        delay-=dt;if(delay<=0)reset();
      }else{
        if(input.a||input.b){armed=.35;smash=!!input.b;}
        for(const [i,p] of team.entries()){
          update(p,dt);
          if(!ctx.auto && i===0){
            drive(p,input,(input.fast?4.68:3.98)*(.76+energy[i]*.24),dt);
            if(input.jump&&p.jump===0&&energy[i]>.15){leap(p);energy[i]-=.14;}
          }else if(flight && flight.from!==i){
            const f=flight;
            const reaction=practice?.31:.14;
            if(f.age>reaction && Math.abs(f.x)<=width)
              move(p,f.x,f.z-p.side*.23,(practice?2.66:3.75)*(.62+.38*energy[i]),dt);
            if(f.age>f.duration-.56 && f.age<f.duration-.44 && Math.abs(f.z)>1.9 &&
                dist(p,f)<1.6 && energy[i]>.32 && hits%3!==1){leap(p);}
          }else if(!serve)move(p,0,p.side*2.48,2.79,dt);
          p.x=clamp(p.x,-2.95,2.95);p.z=p.side*clamp(p.z*p.side,.39,4.17);
          p.yaw=Math.atan2(b.x-p.x,b.z-p.z);
          energy[i]=clamp(energy[i]+dt*(p.speed>.3?-.097:.17),0,1);
        }
        if(serve){
          const p=team[server];
          Object.assign(b,{x:p.x,z:p.z-p.side*.28,y:.92,vx:0,vy:0,vz:0});
          p.yaw=p.side>0?Math.PI:0;
          if(!server&&!ctx.auto){
            if(input.a||input.b)strike(server,'',input);
            else if(!practice&&(serve-=dt)<=0)point(1,k.say('發球超時','Serve timeout'));
          }else if((serve-=dt)<=0){serve=1;strike(server,'',{b:(score[1]+score[0])%2});}
        }else if(flight)advance(dt,input);
        armed-=dt;
      }
      k.show(b,dt);k.actors(team);
      const hint=serve?(server?k.say('接發球','Receive'):side>0?k.say('右區斜發','Serve from right'):k.say('左區斜發','Serve from left')):
        flight?.from===1?k.say('黃圈接球','Meet the ring'):k.say('回到中場','Recover to centre');
      const count=serve>0&&!server&&!ctx.auto&&!practice?' '+Math.ceil(serve):'';
      k.status(dt,score.join(' : ')+' · '+hint+count);
      ctx.meter?.(energy[0],k.say('體力','Stamina'));
      if(clock<=0||Math.max(...score)>=7&&(Math.abs(score[0]-score[1])>=2||Math.max(...score)>=11))
        k.finish(k.say('終場 ','Final ')+score.join(' : '),score[0]);
    },
    aim(view,focus,aspect,first){
      k.aim(view,focus,aspect,first?team[0].x*.55:0,first?1.34:.17,first?2.78:4.14,first?4.6:6.18,first?0:8.1);
    }
  };
}

import {Mesh, MeshBasicMaterial, RingGeometry} from 'three';
import {courtX, courts, nets} from './park.js';
import {fingerprint} from './actors.js';
import {person, move, drive, act, leap, jumpHeight, update, separate, kit, clamp, dist} from './sport-kit.js';

// Court-local measurements match the painted lines and the tape in park.js.
const width=3.1, depth=4.4, line=.0335, gravity=9.8;
const outside=(x,z)=>Math.abs(x)>width+line||Math.abs(z)>depth+line;
const first=side=>side===1?0:2;
const base=i=>(i%2?-1:1)*(i<2?1:-1);
const scoreIndex=side=>side===1?0:1;
const poses={serve:'serve',dig:'dig',set:'set',tip:'hit',spike:'hit',lob:'hit',block:'block'};

export function volleyball(ctx){
  const practice=ctx.mode==='practice',manual=!ctx.auto;
  const k=kit(ctx,4,courtX,courts.volleyball),{say}=k;
  const team=Array.from({length:4},(_,i)=>person(0,0,i<2?1:-1));
  const b={x:0,y:1,z:0,vx:0,vy:0,vz:0};
  const score=[0,0],servers=[0,3];
  let server=0,flight=null,wait=0,pause=0,returns=0,drills=0;
  let intent=0,spike=false,aimX=0,aimZ=0;
  // A roster gets its own repeatable decision stream. Only contacts, never
  // render frames, consume randomness. The same match works at phone cadence.
  let seed=fingerprint(ctx.roster?.slice(0,4).map(p=>p?.id).join()||'volleyball');
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const calls={dig:say('一傳','Dig'),set:say('舉球','Set'),spike:say('扣球','Spike'),
    block:say('攔網','Block'),tip:say('吊球','Tip'),serve:say('發球','Serve')};
  const ring=new Mesh(new RingGeometry(.29,.36,28).rotateX(-Math.PI/2),
    new MeshBasicMaterial({color:0xffea48,toneMapped:false}));
  ring.name='volleyball-target';ctx.group.add(ring);
  function mark(x,z,color){
    ring.visible=manual;
    ring.position.set(courtX+x,.023,courts.volleyball+z);
    ring.material.color.setHex(color);
  }
  function reset(){
    wait=returns=intent=0;
    flight=null;
    ring.visible=false;
    team.forEach((p,i)=>{
      const serving=i===server;
      Object.assign(p,person(base(i)*(serving?1.03:1.43),p.side*(serving?depth+.34:2.46),p.side));
    });
  }
  reset();
  function progress(){
    if(manual)ctx.meter?.(practice?drills/6:Math.min(1,score[0]/7),
      practice?say('練習進度','Drills'):say('我方得分','Team score'));
  }
  function point(side,reason){
    score[scoreIndex(side)]++;
    // A serving pair keeps its server on a win, rotating only on side-out.
    // In training alternate serve and reception drills regardless of winner.
    if(practice)server=++drills%2?2:0;
    else if(team[server].side!==side)server=servers[scoreIndex(side)]^=1;
    pause=1.22;
    ring.visible=false;
    b.vx=b.vy=b.vz=0;
    for(const p of team)if(p.side===side)act(p,'cheer',pause);
    const note=score.join(' : ')+'  '+reason;
    k.announce(note,note,pause);
    progress();
  }
  function complete(){
    const lead=Math.max(...score);
    return practice?drills===6:lead>=7&&(Math.abs(score[0]-score[1])>=2||lead===11);
  }

  function closest(side,x,z){
    const a=first(side),p=team[a],q=team[a+1];
    return Math.hypot(p.x-x,p.z-z)<Math.hypot(q.x-x,q.z-z)?a:a+1;
  }
  // Estimate space at both corners and behind the blocker. Selection varies
  // with the actual opposing formation rather than a scripted turn sequence.
  function opening(side,short){
    let best=-Infinity,target;
    const opp=first(-side);
    for(const lane of [-1,0,1]){
      const x=lane*(2.24+random()*.58);
      const z=-side*(short?1.04+random()*.7:2.82+random()*1.13);
      const player=team[closest(-side,x,z)];
      let room=Math.hypot(player.x-x,player.z-z)+random()*1.15;
      for(let i=opp;i<opp+2;i++){
        const p=team[i],cross=b.x+(x-b.x)*b.z/(b.z-z);
        if(Math.abs(p.z)<.9 && Math.abs(p.x-cross)<.46)room-=.54;
      }
      if(room>best){target={x,z};best=room;}
    }
    return target;
  }
  function launch(i,kind,x,y,z,time,touches){
    const p=team[i],side=p.side;
    const own=kind==='dig'||kind==='set';
    b.vx=(x-b.x)/time;b.vz=(z-b.z)/time;
    b.vy=(y-b.y)/time+gravity*time/2;
    // Solve for the descending intercept, the net plane and the floor once.
    // Contact, net and line calls then use exactly the same ballistic arc.
    const at=h=>(b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*gravity*(b.y-h))))/gravity;
    const drop=at(k.r),eta=own?time:at(.82);
    const rx=b.x+b.vx*eta,rz=b.z+b.vz*eta;
    const receiver=own?i^1:closest(-side,rx,rz);
    const cross=own||kind==='block'?Infinity:-b.z/b.vz;
    const blocker=kind==='set'?closest(-side,rx,0):-1;
    flight={x:b.x,y:b.y,z:b.z,t:0,from:i,side,kind,own,touches,receiver,rx,rz,eta,
      drop,cross,blocker,out:!own&&outside(x,z),reaction:.1+.14*random()
        +(kind==='spike'?.18+Math.min(.34,.085*returns):0),
      commit:random()<Math.max(.22,.69-returns*.086),pace:3.66+.42*random()};
    if(!own&&kind!=='serve')returns++;
    p.yaw=Math.atan2(b.vx,b.vz);
    act(p,poses[kind],.32);
    intent=aimX=aimZ=0;
    spike=false;
    if(kind==='set'&&side===-1)mark(rx,.48,0x87f9ff);
    else mark(rx,rz,flight.out?0xff4c38:receiver===0?0xffea48:0xf6faf2);
  }

  function serve(input){
    const p=team[server],human=manual&&server===0;
    b.x=p.x;b.z=p.z-p.side*.33;b.y=1.16+jumpHeight(p);
    p.yaw=p.side===1?Math.PI:0;
    let x=clamp(input.x||0,-1,1)*2.64,z=-2.82+1.1*(input.z||0);
    if(human){
      mark(x,z,0xffea48);
      if(!input.a&&!input.b){
        if(!practice&&wait>=8)point(-1,say('發球超時','Serve timeout'));
        return;
      }
    }else{
      if(wait<1.34)return;
      x=practice?team[0].x*.8:(random()-.5)*5.18;
      z=-p.side*(practice?2.64:2.31+random()*1.63);
    }
    const power=human&&input.b;
    launch(server,'serve',x*(power?1.16:1),k.r,z,power?1.11:1.46,0);
  }

  function hit(i,hard){
    const p=team[i],s=p.side,human=manual&&i===0;
    const count=flight.own?flight.touches+1:1;
    const dump=!human&&!practice&&count===2&&Math.abs(b.z)<2.15&&random()<.18;
    // Dig to the setter, then lead the original receiver into the attack
    // zone. The third touch must cross even when the player opts for a lob.
    if(!hard&&!dump&&count<3){
      const mate=team[i^1],set=count===2;
      const wing=mate.x>.35?1:mate.x<-.35?-1:base(i^1);
      const x=clamp(mate.x*.54+wing*(set?.91:.51)+(human?aimX*.46:0),-2.53,2.53);
      const z=s*(set?1.06:1.76);
      const time=(set?1.12:1.01)+(practice?.21:0);
      launch(i,set?'set':'dig',x,set?1.68:1.14,z,time,count);
      return;
    }
    const attack=!dump&&(hard||!human);
    const kind=dump?'tip':attack?'spike':'lob';
    const target=opening(s,dump||(!human&&random()<.21));
    const quality=clamp((b.y-.55)/1.08,0,1);
    if(human){
      // Neutral aim finds space. Full deflection from a low, late swing
      // risks the sideline; a clean high contact can paint the corner.
      if(Math.abs(aimX)>.09)target.x=aimX*(attack?2.79+.64*(1-quality):2.54);
      target.z=-s*clamp(2.93-aimZ*1.28,1.22,4.21);
    }else{
      const scatter=.24+.76*(1-quality)+Math.min(.71,returns*.095);
      target.x+=(random()-.5)*scatter*2;
      if(practice&&s<0){target.x*=.69;target.z*=.87;}
    }
    const time=attack?.60+Math.abs(b.z)*.064+(practice?.075:0):dump?.98:1.44;
    launch(i,kind,target.x,k.r,target.z,time,count);
  }

  function respond(i,p,dt){
    const f=flight,s=p.side;
    let x=base(i)*1.32,z=s*2.49,pace=2.44;
    if(f?.kind==='spike' && p.jump>0 && p.side!==f.side && f.cross<Infinity){
      p.speed=0;
      return;
    }
    if(f&&f.t>f.reaction){
      if(i===f.receiver&&!f.out){
        x=f.rx;z=f.rz;
        pace=f.pace-Math.min(1.94,returns*.33);
        if(f.kind==='set'&&f.eta-f.t<.30&&Math.hypot(p.x-x,p.z-z)<1.29)leap(p);
      }else if(i===f.blocker&&f.commit){
        x=f.rx;z=s*.42;pace=3.48;
        if(f.eta-f.t<.15&&Math.abs(p.z)<.88)leap(p);
      }else if(f.own&&s!==f.side&&f.kind==='set'){
        // The second defender covers the deep diagonal rather than also
        // crowding the tape. A line attack can still beat the block.
        if(f.commit)x=-Math.sign(f.rx)*.75;
        z=s*2.91;
      }else if(!f.own&&s!==f.side){
        x=-Math.sign(f.rx)*1.25;z=s*1.74;
      }else if(f.own&&s===f.side){
        x=-Math.sign(f.rx)*1.55;z=s*1.22;
      }
    }
    move(p,x,z,pace,dt);
  }

  function position(dt,input){
    const f=flight;
    for(let i=0;i<4;i++){
      const p=team[i];
      update(p,dt);
      if(manual&&!i){
        if(input.jump)leap(p);
        // Holding pass is a one-thumb assist. A tap buffers a stroke while
        // the other thumb can still move the player or direct the attack.
        const chasing=f&&f.receiver===0&&(intent>0||!f.out&&input.heldA);
        if(chasing){
          move(p,f.rx,f.rz,4.23,dt);
          if(spike&&intent>0&&f.kind==='set'&&f.eta-f.t<.34)leap(p);
        }else drive(p,input,input.fast?5.02:4.06,dt);
      }else if(!f&&i===server)p.speed=0;
      else respond(i,p,dt);
      if(p.speed<.08)p.yaw=Math.atan2(b.x-p.x,b.z-p.z);
      if(f?.kind==='set'&&p.side!==f.side&&p.jump>0&&Math.abs(p.z)<.85)act(p,'block',.15);
    }
    if(!f)team[server].z=team[server].side*clamp(Math.abs(team[server].z),depth+.13,depth+.34);
    separate(team,width-.18,depth+.34,true);
  }

  function advance(dt,input){
    const f=flight;
    f.t+=dt;
    const crossing=f.t>=f.cross;
    const t=Math.min(f.t,f.cross,f.drop);
    b.x=f.x+b.vx*t;b.z=f.z+b.vz*t;b.y=f.y+b.vy*t-gravity*t*t/2;
    if(crossing){
      if(Math.abs(b.x)>width)return point(-f.side,say('標誌竿外','Outside antenna'));
      if(b.y<nets.volleyball+k.r)return point(-f.side,say('未過網','Into the net'));
      f.cross=Infinity;
      // A block is not a team contact and the blocker can play the next
      // ball. Serving directly into a block is not permitted.
      if(f.kind!=='serve'){
        const start=first(-f.side);
        for(let i=start;i<start+2;i++){
          const p=team[i];
          if(Math.abs(p.z)>.82||Math.abs(p.x-b.x)>.56||p.jump<=0||b.y>1.42+jumpHeight(p))continue;
          const x=b.x+(b.x-p.x)*1.48;
          return launch(i,'block',x,k.r,f.side*1.72,.66,0);
        }
      }
      return;
    }
    if(f.t>=f.drop){
      const out=outside(b.x,b.z);
      const reason=out?say('出界','Out'):f.own?say('傳球落地','Pass dropped'):
        f.kind==='serve'?say('發球得分','Ace'):f.kind==='block'?say('攔網得分','Block point'):say('落地得分','Point');
      return point(out||f.own?-f.side:f.side,reason);
    }
    if(f.t<.18||b.vy-gravity*t>=0||b.y<.23)return;
    const human=team[0];
    if(manual&&intent>0&&f.own&&f.from===0&&b.y<=1.33+jumpHeight(human)&&dist(human,b)<.78)
      return point(-1,say('連擊','Double contact'));
    // A deliberate tap can rescue the partner's play. A held button only
    // assists on the player's own turn and cannot override a teammate.
    const start=manual&&intent>0&&f.receiver===1?0:f.receiver;
    for(let i=start;i<=f.receiver;i++){
      const p=team[i],user=manual&&!i;
      if(user){
        if(f.from===0||intent<=0&&(f.out||!input.heldA))continue;
      }else if(f.out)continue;
      const reach=1.31+jumpHeight(p),quick=user?intent>0&&spike:f.kind==='set';
      const height=quick?reach:f.own?1.33:.99;
      if(b.z*p.side<0||b.y>height||dist(p,b)>(user?.91:f.kind==='spike'?.60:.78))continue;
      return hit(i,quick);
    }
  }
  function hint(){
    const f=flight;
    if(!f){
      if(!manual)return say('準備發球','Serving');
      if(server===0)return say('瞄準後發球','Aim and serve')+(practice?'':' · '+Math.ceil(8-wait));
      return server===1?say('隊友發球','Partner serves'):say('對方發球','Receive serve');
    }
    const eta=f.eta-f.t;
    if(!manual)return calls[f.kind];
    if(f.side===-1&&f.kind==='set')return eta<.27?say('起跳攔網','Block now'):say('藍圈準備攔網','Block at blue ring');
    if(f.receiver!==0)return f.receiver===1?say('隊友接應','Partner covers'):say('準備防守','Defend');
    if(f.out)return say('界外，讓球','Let it go');
    if(f.kind==='set')return eta<.4?say('現在扣球','Spike now'):say('移向黃圈扣球','Move to spike');
    return eta<.32?say('現在接托','Pass now'):say('按住接托追球','Hold to pass');
  }

  return {
    step(dt,input={}){
      if(k.stopped())return;
      let over=false;
      if(pause>0){
        pause-=dt;
        for(const p of team){update(p,dt);p.speed=0;}
        b.y=Math.max(k.r,b.y-2.35*dt);
        if(pause<=0){
          over=complete();
          if(!over){reset();serve({});}
        }
      }else{
        wait+=dt;
        if(flight&&manual){
          intent-=dt;
          if(input.a||input.b){
            intent=practice?.59:.45;spike=!!input.b;
            aimX=input.x||0;aimZ=input.z||0;
          }
        }
        position(dt,input);
        if(flight)advance(dt,input);else serve(input);
      }
      k.actors(team,manual?0:flight?.receiver??server);
      k.show(b,dt);
      if(over)return k.finish((practice?say('練習完成 ','Drills '):say('終場 ','Final '))+score.join(' : '),score[0]);
      if(pause<=0){
        const f=flight;
        const action=hint();
        if(manual&&ctx.meter){
          const defend=f?.side===-1&&f.kind==='set';
          if(defend||f?.receiver===0)ctx.meter(clamp(1-(f.eta-f.t)/.92,0,1),
            defend?say('攔網時機','Block timing'):say('擊球時機','Timing'));
          else if(!f&&server===0&&!practice)ctx.meter(clamp(1-wait/8,0,1),say('發球時間','Serve time'));
          else progress();
        }
        const round=practice?(drills+1)+'/6  ':'';
        k.status(dt,round+score.join(' : ')+'  '+action);
      }else k.status(dt,'');
    },
    aim(view,focus,aspect,close){
      if(close)k.aim(view,focus,aspect,team[0].x*.41,1.28,2.88,4.94);
      else k.aim(view,focus,aspect,0,.19,4.14,6.62,8.55);
    }
  };
}

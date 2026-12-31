import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,MathUtils,Mesh,MeshBasicMaterial} from 'three';
import {art} from './art.js';
import {pitchX,trackPoint} from './park.js';
import {person,move,act,leap,jumpHeight,update,kit,clamp} from './sport-kit.js';

const {damp,smoothstep}=MathUtils;
const zone=88,ideal=94,late=98;

// Thin strips on the player's lane mark the same distances as the prompts.
// All sections are fixed geometry, with one draw even on the bend.
function exchangeZone(group,lane){
  const positions=[],colors=[],paint=new Color();
  for(let m=zone;m<100;m+=.5){
    const bright=m>=ideal && m<late;
    paint.set(bright?'#9cfff0':'#ffda6d');
    for(const side of [-1,1]){
      const edge=lane+side*.43,inner=lane+side*(bright?.21:.31);
      for(const [l,u] of [[edge,m],[inner,m],[inner,m+.5],[inner,m+.5],[edge,m+.5],[edge,m]]){
        const {x,z}=trackPoint(l,u);
        positions.push(x,.013,z);
        colors.push(paint.r,paint.g,paint.b);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  const mesh=new Mesh(geometry,new MeshBasicMaterial({side:DoubleSide,vertexColors:true,toneMapped:false}));
  mesh.name='relay-exchange-zone';
  group.add(mesh);
  return mesh;
}

// The same effort is available through a held control or rhythmic taps.
// Efficient bursts can go faster. A runner who sprints too early must ease
// off before the finish. Holding a button never creates repeated key edges.
function cadence(s,input,time){
  const side=Math.abs(input.x)>.4?Math.sign(input.x):0;
  const direction=!!side||Math.abs(input.z)>.4;
  const taps=input.taps || Number(!!(input.a||input.b||side&&side!==s.axis));
  s.axis=side;
  const held=input.fast||input.heldA||input.heldB||direction;
  if(taps){
    const gap=time-s.lastTap;
    const foot=input.tapSide||side;
    const alternate=foot!==0 && foot===-s.foot;
    if(gap>.52)s.burst=.50;
    else if(gap>.105)s.burst=Math.min(1,s.burst+(gap<.34?.155:.065)+(alternate?.07:0));
    // Two contacts landing on a slow frame count, but not an unbounded
    // sequence of synthetic key repeats in a single simulation tick.
    if(taps>1)s.burst=Math.min(1,s.burst+.12);
    if(gap>.105){s.lastTap=time;s.foot=foot;}
  }
  return Math.max(held?.50:0,s.burst*(1-smoothstep(time-s.lastTap,.27,.55)));
}

function runnerPace(s,effort,dt){
  const bend=Math.abs(Math.sin(s.heading));
  const drive=s.tired?0:effort;
  const burn=drive*(.03+drive*(.10+bend*.028));
  const rest=.15*(1-smoothstep(drive,.06,.46));
  s.energy=clamp(s.energy+dt*(rest-burn),0,1);
  if(s.energy===0)s.tired=true;
  else if(s.energy>.31)s.tired=false;
  // Save the strongest pushes for a straight and coast through the bend.
  const power=smoothstep(s.energy,0,.21);
  return s.tired?4.62:5.33+(3.54-.57*bend*drive)*drive*(.42+.58*power);
}

export function race(ctx){
  const relay=ctx.mode!=='practice',legs=relay?4:1,lanes=relay?[2,0,4]:[2,0,4,1,3,5];
  const k=kit(ctx,legs*lanes.length,0,0),a=art(ctx.group),team=[];
  const squads=lanes.map((lane,i)=>{
    for(let j=0;j<legs;j++)team.push(person(0,0,i?-1:1));
    return {lane,runner:0,m:0,pace:0,pass:0,end:0,penalty:0,heading:Math.PI,
      energy:1,tired:false,burst:0,lastTap:-10,foot:0,axis:0,
      baton:relay?a.cyl(0,0,0,.034,.33,['#fcc837','#00aadd','#f34d39'][i]):null};
  });
  const own=squads[0],marks=relay&&!ctx.auto?exchangeZone(ctx.group,own.lane):null;
  let elapsed=-3,started=!!ctx.auto,info='',refresh=0;

  function exchange(s,human){
    if(human){
      if(s.pass===2)k.announce('交棒精準！','Perfect pass!',.97);
      else if(s.pass)k.announce('交棒成功','Clean pass',.97);
      else k.announce('交棒稍慢，隊友接住了','Late pass · recovered',1.25);
    }
    s.runner++;
    s.m-=100;
    if(!s.pass){s.penalty=.91;s.pace=0;}
    else s.pace=Math.min(s.pace,s.pass===2?7.7:5.65);
    s.energy=1;s.tired=false;s.burst=0;s.lastTap=-10;s.pass=0;
  }

  function advance(s,i,dt,input){
    const human=!ctx.auto&&i===0;
    if(elapsed>0&&!s.end&&(!human||started)){
      // Opponents pace the first bend and save a kick for the last straight.
      const effort=human?cadence(s,input,elapsed):
        s.m>79?.91:s.m>38&&s.m<53?.16:.51+.09*Math.sin(s.m*.127+i*2.2+s.runner);
      const target=runnerPace(s,effort,dt);
      s.penalty=Math.max(0,s.penalty-dt);
      const handicap=human?0:(ctx.profile?.slow?.32:0)+.092*(i%3);
      s.pace=damp(s.pace,s.penalty?0:target-handicap,4.8,dt);
      const before=s.m;
      s.m+=dt*s.pace;
      if(s.runner<legs-1&&s.m>=zone){
        const perfect=s.m>=ideal&&s.m<=late;
        if(!human)s.pass=1;
        else if(input.a && before<100)s.pass=Math.max(s.pass,perfect?2:1);
        else if(input.heldA && s.m>=ideal)s.pass=Math.max(s.pass,1);
      }
      if(s.m>=100){
        if(s.runner===legs-1){s.m=100;s.end=elapsed;s.pace=0;}
        else exchange(s,human);
      }
    }
    for(let j=0;j<legs;j++){
      const p=team[legs*i+j],active=j===s.runner;
      update(p,dt);
      // Incoming and receiving runners meet across the lane line. Waiting
      // and finished runners stand on opposite sides of the exchange.
      const receiving=j===s.runner+1,ready=receiving&&s.m>93;
      const leaving=j>0&&s.m<3;
      const metres=active?s.m:receiving?-2.66*(1-smoothstep(s.m,93,100)):
        j>s.runner?-2.66-(j-s.runner-1)*1.46:4.22+(s.runner-j-1)*1.46;
      const offset=active?(leaving?.92*(1-smoothstep(s.m,0,3)):
        j<legs-1?.08*smoothstep(s.m,97,100):0):ready?1-.08*smoothstep(s.m,97,100):1;
      const target=trackPoint(s.lane+offset,metres);
      if(!active&&elapsed>0){
        // Let the receiver clear the line before the old runner crosses it.
        const speed=j===s.runner-1&&s.m<1.6?Math.min(.85,s.pace*.18):2.47;
        move(p,target.x,target.z,ready?5.7:speed,dt);
      }
      else {p.x=target.x;p.z=target.z;p.speed=active?s.pace:0;}
      p.yaw=target.yaw;
      if(s.end)act(p,'cheer');
      else if(ready||active&&(leaving||s.m>=96&&j<legs-1))act(p,'reach',.18);
      else if(active&&elapsed<0)act(p,'crouch',.13);
      if(active){
        s.heading=p.yaw;
        if(s.baton){
          const hand=.20*(leaving?2*smoothstep(s.m,.2,2.8)-1:1);
          s.baton.position.set(p.x+hand*Math.cos(p.yaw),.76+jumpHeight(p)+.08*Math.sin(s.m*2.4),p.z-hand*Math.sin(p.yaw));
          s.baton.rotation.z=.51*Math.sin(s.m*1.31);
        }
      }
    }
  }

  function status(rank,dt){
    ctx.meter?.(own.energy,k.say('體力','Stamina'));
    refresh-=dt;
    if(refresh<=0){
      refresh=.10;
      const position=k.say('第 '+rank+' 名 ','#'+rank+' ')+(relay?(own.runner+1)+'/4 · ':'');
      if(elapsed<0)info=k.say('預備 ','Ready ')+Math.ceil(-elapsed);
      else if(!started)info=k.say('起跑！按鍵或連點方向','Go! Press Start or tap arrows');
      else if(!ctx.auto&&own.runner<legs-1&&own.m>=zone){
        info=own.pass===2?k.say('精準交棒！','Perfect pass!'):own.m>=ideal&&own.m<=late?
          k.say('現在傳棒！','Pass now!'):own.pass?k.say('已準備傳棒','Pass ready'):
          k.say('傳棒區 · 94–98 m 最佳','Pass zone · aim for 94–98 m');
        info=Math.floor(own.m)+' m · '+info;
      }else{
        const cue=own.tired?k.say('恢復中','Recovering'):own.energy<.23&&own.m<87?k.say('鬆手回體力','Ease off'):
          elapsed.toFixed(1)+' s';
        info=position+Math.floor(own.m)+' m · '+cue;
      }
    }
    k.status(dt,info);
  }

  return {
    step(dt,input={}){
      if(k.stopped())return;
      elapsed+=dt;
      if(!started && elapsed>=-.25 && (input.a||input.b||input.heldA||input.heldB||input.taps||
        input.fast||Math.abs(input.x)>.4||Math.abs(input.z)>.4))started=true;
      if(input.jump&&started&&elapsed>=0)leap(team[own.runner]);
      let rank=1;
      for(let i=0;i<squads.length;i++){
        const s=squads[i];
        advance(s,i,dt,input);
        if(i && (s.end?(!own.end||s.end<own.end):s.runner*100+s.m>own.runner*100+own.m))rank++;
      }
      if(marks)marks.visible=own.runner<legs-1;
      k.actors(team,own.runner);
      status(rank,dt);
      if(own.end)k.finish(k.say('第 '+rank+' 名  ','#'+rank+'  ')+own.end.toFixed(2)+' s',lanes.length+1-rank);
    },
    aim(view,focus,aspect,first){
      const p=team[own.runner];
      if(ctx.reduced&&!first)k.aim(view,focus,aspect,pitchX,1.3,10,18.8);
      else k.aim(view,focus,aspect,p.x,p.z,first?2.11:3.32,first?3.68:5.46);
    }
  };
}

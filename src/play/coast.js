import {Color,DynamicDrawUsage,Float32BufferAttribute,Group,InstancedMesh,MathUtils,
  Mesh,MeshStandardMaterial,Object3D,PlaneGeometry,SphereGeometry,Vector3} from 'three';
import {beachHeight} from '../beach.js';
import {groundById} from '../islands.js';
import {seaLevel} from '../ocean.js';
import {art,batch} from './art.js';

const beach=groundById.get('beach-island');
export const coastOrigin=new Vector3(beach.x,seaLevel,beach.z);
const sand=z=>beachHeight(z)-seaLevel;
const {clamp,damp,smoothstep}=MathUtils;
const honey='#ffbd36',coral='#ef623b',pine='#128476',navy='#183948',milk='#fff3d0';
const sub=(parent,name)=>{
  const g=new Group();g.name=name;parent.add(g);return g;
};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function seek(p,dest){
  const distance=Math.max(.00001,gap(p,dest));
  return {x:(dest.x-p.x)/distance,z:(p.z-dest.z)/distance};
}
function move(p,input,speed,dt,x0,x1,z0,z1){
  const x=input.x||0,z=input.z||0,k=speed*dt/Math.max(1,Math.hypot(x,z));
  p.x=clamp(p.x+k*x,x0,x1);
  p.z=clamp(p.z-k*z,z0,z1);
  if(Math.abs(x)+Math.abs(z)>.03)p.angle=Math.atan2(x,-z);
}
function arrow(parent){
  const g=sub(parent,'next-target'),k=art(g);
  for(const s of [-1,1]){
    k.bar([0,.03,0],[.208*s,.214,0],.064,navy);
    k.bar([0,.03,.048],[.208*s,.214,.048],.04,honey);
  }
  batch(g);
  return g;
}
function buoy(k,x,z,side=1){
  k.ball(x,.035,z,.211,coral).scale.y=.134;
  k.cyl(x,.148,z,.132,.12,milk);
  k.cyl(x,.253,z,.073,.148,coral);
  k.cyl(x,.48,z,.026,.65,navy);
  k.box(x+side*.136,.69,z,.275,.188,.039,honey);
  k.box(x+side*.205,.69,z,.056,.19,.043,coral);
  k.ball(x,.835,z,.052,milk);
  return new Vector3(x,0,z);
}
function spray(parent,count){
  const foam=new InstancedMesh(new SphereGeometry(1,7,4),new MeshStandardMaterial({color:'#e0fff7',roughness:.46}),count);
  foam.frustumCulled=false;
  foam.name='board-spray';foam.instanceMatrix.setUsage(DynamicDrawUsage);parent.add(foam);
  const dot=new Object3D();
  return (players,time,still)=>{
    foam.count=0;
    if(still){foam.visible=false;return;}
    for(const p of players)for(let i=0;i<count/players.length;i++){
      const f=(time*1.38+i*.347)%1,side=i%2?1:-1;
      const u=side*(.24+f*.37),v=-f*.9;
      const cos=Math.cos(p.angle),sin=Math.sin(p.angle);
      dot.position.set(p.x+cos*u+sin*v,.022+p.y*(1-f)+.083*Math.sin(f*Math.PI),p.z+cos*v-sin*u);
      dot.scale.set(.072*(1-f),.024,.088*(1-f));
      dot.updateMatrix();foam.setMatrixAt(foam.count++,dot.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  };
}

// A shoreward breaking wave with submerged, tapered edges. The rider uses
// the same analytical crest as the mesh. No extra ocean pass or reflection.
function swell(parent,power){
  const nx=56,nz=16,geo=new PlaneGeometry(19,4.5,nx,nz);
  const pos=geo.attributes.position,paint=new Float32BufferAttribute(new Float32Array(pos.count*3),3);
  geo.setAttribute('color',paint);
  const green=new Color('#278f9c'),top=new Color('#51d8ca'),white=new Color('#edfffa'),c=new Color();
  const wave=new Mesh(geo,new MeshStandardMaterial({vertexColors:true,roughness:.27}));
  wave.frustumCulled=false;wave.name='breaking-wave';parent.add(wave);
  const height=(x,v)=>power*(.94+.06*Math.cos(x*1.91))*(1-smoothstep(Math.abs(x),6.5,9.45))*Math.exp(-v*v*(v<0?3.16:1.23))-.028;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),v=-pos.getY(i);
    const phase=.13*Math.sin(x*2.2)+.038*Math.sin(x*6.8);
    const h=height(x,v);
    pos.setXYZ(i,x,h,v+phase);
    c.copy(green).lerp(top,clamp(h/power,0,1));
    const lace=.24+.14*Math.sin(x*4.8)+.11*Math.cos(x*9.3);
    c.lerp(white,(1-smoothstep(Math.abs(v+.055),.013,lace+.18))*smoothstep(h,.10,.30));
    paint.setXYZ(i,c.r,c.g,c.b);
  }
  geo.computeVertexNormals();
  return (z,x)=>{
    wave.position.z=z;wave.visible=z<20;
    return height(x,-.13*Math.sin(x*2.2)-.038*Math.sin(x*6.8));
  };
}
function longboard(parent,color){
  const g=sub(parent,'longboard'),k=art(g);
  k.ball(0,0,0,1,milk).scale.set(.34,.084,1.01);
  k.ball(0,.022,0,1,color).scale.set(.313,.076,.978);
  k.box(0,.094,0,.065,.011,1.58,milk);
  for(let i=0;i<4;i++)k.box(0,.091,.33+i*.102,.39,.018,.04,navy);
  k.box(0,-.124,.643,.04,.179,.171,navy);
  return batch(g);
}
function surf(ctx,t,wind){
  const positions=[[-1.28,14.17],[1.02,11.62],[-1.34,9.12]];
  const poles=sub(ctx.group,'surf-gates'),k=art(poles);
  for(const [x,z] of positions){buoy(k,x-1.05,z,-1);buoy(k,x+1.05,z);}
  batch(poles);
  const mark=arrow(ctx.group),wave=swell(ctx.group,.45+.29*wind);
  const boards=[longboard(ctx.group,coral),longboard(ctx.group,pine)],foam=spray(ctx.group,32);
  const p={x:0,y:0,z:16.8,angle:Math.PI},friend={...p,x:5.4};
  let crest=19.35,riding=false,index=0,passed=0,balance=1,vx=0,bonus=true,retry=0;
  let centred=0,glide=0,cue='',until=0;
  function tick(dt,input,time){
    if(!riding){
      crest-=(1.04+.25*wind)*dt;
      if(crest<p.z-.75){crest=19.35;retry++;}
      const window=Math.abs(crest-p.z)<.61;
      if(window&&(ctx.auto||input.a||input.heldA)){
        // Catching near the crest buys a short period of stable steering.
        const clean=Math.abs(crest-p.z)<.22;
        glide=clean?1.38:0;
        if(clean){cue=t('抓到浪峰！','On the crest!');until=time+.6;}
        riding=true;crest=p.z;
      }
      ctx.say(window?t('現在起乘！','Catch the wave now!'):t('等白浪靠近再起乘','Wait for the white crest'));
    }
    const [x,z]=positions[index]??[0,7.88];
    mark.position.set(x,1.03,z);
    mark.visible=index<positions.length;
    if(riding){
      const steer=ctx.auto?clamp((x-p.x)*2.23-vx*.28,-1,1):input.x||0;
      const low=ctx.auto?balance<.55:input.heldB||input.b;
      glide=Math.max(0,glide-dt);
      const gust=wind*Math.sin(time*2.25)*.46*(low?.38:1);
      vx=damp(vx,steer*(low?1.84:2.42)+gust,low?8:6,dt);
      p.x=clamp(p.x+vx*dt,-3.88,3.41);
      p.angle=Math.PI-Math.atan(vx*.19);
      const rush=clamp(input.z||0,-1,1);
      const effort=(.42+.09*Math.max(0,rush))*Math.abs(steer)+wind*.065;
      balance=clamp(balance+dt*(low?.76:.13-effort*(glide>0?.65:1)),0,1);
      if(balance<.18){vx*=.89;bonus=false;}
      crest-=dt*(1.13+.3*wind+rush*.19-(low?.15:0));p.z=crest;
      if(index<positions.length&&p.z<z){
        const offset=Math.abs(x-p.x);
        if(offset<1.05)passed++;
        if(offset<.42){
          centred++;glide=1.06;balance=Math.min(1,balance+.16);
          cue=t('正中過門・回穩','Centred · steady');
        }else cue=offset<1.05?t('通過','Clear'):t('錯過旗門','Missed gate');
        until=time+.57;
        index++;
      }
      const hint=balance<.35?t('按住穩板','Hold Balance'):
        time<until&&(!low||balance<.96)?cue:t('平衡 ','Balance ')+Math.round(balance*10)*10+'%';
      ctx.say(t('過門 ','Gates ')+passed+'/3 · '+hint);
      if(p.z<=7.87){
        ctx.finish(t('衝浪過門 ','Gates cleared ')+passed+'/3'+t(' · 正中 ',' · Centred ')+centred,
          passed+(bonus&&passed===3&&!retry?1:0));
      }
    }
    ctx.meter?.(balance,t('平衡','Balance'));
    p.y=Math.max(.055,wave(crest,p.x)+.06)*(riding?1:smoothstep(.82-Math.abs(crest-p.z),0,.82));
    friend.z=p.z+.18;friend.x=5.3+.42*Math.sin(time*1.16);friend.y=p.y*.91;
    for(const [i,r] of [p,friend].entries()){
      const b=boards[i];b.position.set(r.x,r.y+.067,r.z);
      b.rotation.set(ctx.reduced?0:.036*Math.cos(time*2.7),r.angle,ctx.reduced?0:i?.067*Math.sin(time*1.4):-.085*vx,'YXZ');
      ctx.actor(i,r.x,r.y+.142,r.z,r.angle+.95,riding?'crouch':'sit',1,.84);
    }
    foam([p,friend],time,ctx.reduced||!riding);
    return p;
  }
  return {tick};
}

function swim(ctx,t,wind){
  // The existing resident swim and paddle lanes end at z=7.15. Stay
  // outside them and well inshore of the southern cargo shipping lane.
  const course=[[-2.8,13.35],[-3.8,9.3],[.3,8.5],[3.8,10.2],[2.8,14.5],[0,16.6]];
  const poles=sub(ctx.group,'buoy-circuit'),k=art(poles);
  const flags=course.map(([x,z])=>buoy(k,x,z));
  batch(poles);
  const mark=arrow(ctx.group),foam=spray(ctx.group,30);
  const swimmer=(x,z)=>({x,z,y:0,angle:Math.PI,next:0,energy:1,last:-1,push:0,glide:false,streak:0,best:0});
  const p=swimmer(0,16.6),mate=swimmer(1.3,16.66);
  function tick(dt,input,time){
    for(const [i,r] of [p,mate].entries()){
      const target=flags[r.next%flags.length];
      const auto=ctx.auto||i===1;
      const rest=auto?r.energy<.22:input.heldB||input.b;
      const interval=time-r.last;
      const boost=auto?interval>.88:input.a||input.heldA&&interval>.70;
      const axis=auto?seek(r,target):input;
      const moving=Math.hypot(axis.x||0,axis.z||0)>.05&&!rest&&r.next<flags.length;
      // Time the catch just after the previous stroke's glide. Short,
      // rushed strokes burn energy sooner. Floating cancels residual thrust.
      if(moving&&boost&&interval>.53&&r.energy>.19){
        r.glide=r.last>=0&&interval>=.78&&interval<=1.16;
        r.streak=r.glide?r.streak+1:0;
        r.best=Math.max(r.best,r.streak);
        r.last=time;r.energy-=r.glide?.103:.158;r.push=r.glide?2.39:1.88;
      }
      r.push=rest?0:Math.max(0,r.push-dt*3.57);
      r.energy=clamp(r.energy+(rest?.52:moving?.055:.2)*dt,0,1);
      const flow=wind*.25*Math.sin(time*.87+r.z*.4);
      r.x=clamp(r.x+flow*dt,-5.4,5.4);
      if(moving)move(r,axis,(i?1.06:1.25)+r.push,dt,-5.4,5.4,7.99,17.38);
      // A buoy is solid. Credit a pass at arm's reach and slide around it.
      for(const flag of flags){
        const b=flag,d=gap(r,b);
        if(d>=.48)continue;
        const k=.48/Math.max(d,.0001);
        r.x=b.x+(r.x-b.x)*k;r.z=b.z+(r.z-b.z)*k;
      }
      r.y=ctx.reduced?0:.036*Math.sin(time*3.2+r.x)*(.53+wind);
      ctx.actor(i,r.x,r.y-.064,r.z,r.angle,'swim',moving?1:.2,.88);
      if(moving&&gap(r,target)<.94)r.next++;
    }
    foam([p,mate],time,ctx.reduced);
    mark.position.copy(flags[p.next%flags.length]);mark.position.y=1.02;
    ctx.meter?.(p.energy,t('體力','Energy'));
    const interval=time-p.last;
    const cue=p.energy<.24?t('漂浮恢復體力','Float to rest'):
      !input.heldB&&p.last>=0&&interval>.78&&interval<1.12?t('現在划水','Stroke now'):
      p.glide&&interval<.48?t('滑行連段 ','Glide streak ')+p.streak:
      t('體力 ','Energy ')+Math.round(p.energy*10)*10+'%';
    ctx.say(t('浮標 ','Buoys ')+p.next+'/'+flags.length+' · '+cue);
    if(p.next===flags.length)ctx.finish(t('完成浮標游泳・','Swim finished · ')+Math.round(time)+t(' 秒 · 最佳連段 ',' s · Best streak ')+p.best,p.next);
    return p;
  }
  return {tick};
}

function litter(parent,x,z,plastic){
  const g=sub(parent,plastic?'discarded-bottle':'discarded-tin'),k=art(g);
  g.position.set(x,sand(z)+.108,z);
  g.rotation.set(.445,.32,Math.PI/2,'XYZ');
  if(plastic){
    k.cyl(0,0,0,.094,.293,'#71bdd7');
    k.cyl(0,0,0,.101,.125,pine);
    k.ball(0,.13,0,.092,'#96dedc');
    k.cyl(0,.218,0,.055,.071,honey);
  }else{
    k.cyl(0,0,0,.109,.244,coral);
    for(const side of [-1,1])k.cyl(0,.119*side,0,.115,.019,'#c6d5d2');
    k.cyl(0,.035,0,.111,.05,milk);
  }
  return batch(g);
}
function recycling(parent,plastic,label){
  const g=sub(parent,plastic?'bottle-bank':'tin-bank'),k=art(g);
  g.position.set(plastic?-1.61:1.61,sand(2.28),2.28);
  const c=plastic?pine:coral;
  k.box(0,.31,0,.68,.84,.57,c);
  k.box(0,.691,0,.75,.126,.658,navy);
  k.box(0,.776,-.09,.742,.085,.392,c);
  k.box(0,.763,.07,.522,.044,.202,'#101d25');
  k.label(label,0,.47,.294,.611,.251,navy,milk);
  return batch(g);
}
function cleanup(ctx,t,wind){
  const names=[t('鋁罐','Cans'),t('寶特瓶','Bottles')];
  const bins=names.map((name,i)=>recycling(ctx.group,i===1,name));
  const items=[[-2.71,4.34,1],[2.76,4.11,0],[-.91,3.37,0],[1.04,4.48,1]]
    .map(([x,z,type])=>({type,x,z,model:litter(ctx.group,x,z,type)}));
  const shore=sub(ctx.group,'shells-stay-on-the-beach'),k=art(shore);
  // Leave the shell beds in place. Only discarded drink containers
  // participate in the pickup hit test.
  for(let i=0;i<15;i++){
    const x=Math.sin(i*4.137)*3.33,z=3.32+1.39*Math.cos(i*1.163);
    for(let j=-2;j<=2;j++){
      const f=j*.23,shell=k.ball(x+.055*Math.sin(f),sand(z)+.02,z+.05*Math.cos(f),1,i%2?milk:'#f4ab96');
      shell.scale.set(.026,.035,.105);
      shell.rotation.set(.464,f,0);
    }
  }
  batch(shore);
  const mark=arrow(ctx.group);
  const p={x:0,z:3.19,y:0,angle:Math.PI};
  let held=null,count=0,action=0,warning='',until=0,correct=0;
  function closest(){
    let nearest,dist=Infinity;
    for(const it of items){
      if(it.sorted)continue;
      const d=gap(it.model.position,p);
      if(d<dist){dist=d;nearest=it;}
    }
    return nearest;
  }
  // A volunteer on the east verge tends a separate patch of sand. They
  // never take an item from the player's objective or alter its score.
  const other=litter(ctx.group,3.88,4.27,false);
  function tick(dt,input,time){
    const nearest=closest();
    const target=held?bins[held.type].position:nearest.model.position;
    const axis=ctx.auto?seek(p,target):input;
    const close=gap(p,target)<.76;
    const walking=(!ctx.auto||!close)&&Math.hypot(axis.x||0,axis.z||0)>.05;
    if(walking)move(p,axis,(input.fast?3.12:2.36)*(ctx.weather?.rain?.83:1),dt,-3.55,3.41,2.61,4.82);
    p.y=sand(p.z);
    action=Math.max(0,action-dt);
    if(!held&&action===0&&((ctx.auto&&close)||input.a)){
      if(gap(p,nearest.model.position)<.93){held=nearest;action=.31;until=0;}
      else{warning=t('走近瓶罐，讓貝殼留在沙灘','Walk up to litter. Leave shells in place.');until=time+1.5;}
    }else if(held&&action===0&&((ctx.auto&&close)||input.b)){
      if(gap(p,bins[held.type].position)<1.1){
        if(!held.mistake)correct++;
        held.sorted=true;held.model.visible=false;held=null;count++;action=.26;until=0;
      }else{
        // Only a real bin choice counts as a sorting attempt. A press
        // while walking can be used to ask where an item belongs.
        const wrong=gap(p,bins[1-held.type].position)<1.1;
        if(wrong)held.mistake=true;
        const kind=held.type?t('塑膠瓶身','Plastic bottle'):t('金屬罐身','Metal can');
        warning=(wrong?kind+' → ':t('請送到標示的桶子・','Use the marked bin · '))+names[held.type];
        until=time+1.45;
      }
    }
    ctx.actor(0,p.x,p.y,p.z,p.angle,action?'crouch':held?'carry':walking?'walk':'idle',1,.82);
    if(held){
      // Put the same model between the hands while carrying it.
      const m=held.model;
      m.visible=true;
      m.position.set(p.x+.29*Math.sin(p.angle),p.y+.527,p.z+.29*Math.cos(p.angle));
      m.rotation.set(0,p.angle,Math.PI/2);
    }
    for(const it of items)if(it!==held&&it.model.visible){
      const x=it.x+(ctx.reduced?0:wind*.084*Math.sin(time*1.07+it.z));
      it.model.position.x=x;
    }
    if(count===items.length){
      ctx.finish(t('貝殼留在原地 · 一次分對 ','Shells protected · First try ')+correct+'/4',count);
    }
    const phase=Math.min(9,time),u=phase/9,z=2.7+1.57*Math.sin(u*Math.PI)**2;
    const collecting=phase>4.16&&phase<4.94;
    const x=3.88-1.71*smoothstep(phase,6,9)+1.71*smoothstep(time,9,11);
    ctx.actor(1,x,sand(z),z,u<.5?0:Math.PI,phase===9?'idle':collecting?'crouch':phase>4.94?'carry':'walk',1,.79);
    other.visible=phase<8.86;
    if(phase>4.72)other.position.set(x,sand(z)+.52,z-.24);
    const next=held?bins[held.type].position:closest()?.model.position;
    if(next){mark.position.copy(next);mark.position.y+=held?1.02:.38;}
    else mark.visible=false;
    ctx.meter?.(count/items.length,t('分類','Sorted'));
    if(time<until)ctx.say(warning);
    else ctx.say(count+'/4 · '+(held?t('送往分類桶・','Sort at bin · ')+names[held.type]:
      count?t('一次分對 ','First try ')+correct+'/'+count:t('撿拾瓶罐，留下貝殼','Pick up litter, leave shells')));
    return p;
  }
  return {tick};
}

export function createGame(ctx){
  const t=(zh,en)=>ctx.en?en:zh;
  const w=ctx.weather??{};
  const wind=clamp((Number.isFinite(w.wind)?Math.abs(w.wind):.5)+(w.rain?.31:0),0,1.35);
  let done=false,last='',time=0;
  const local={...ctx,say(text){if(text!==last)ctx.status(last=text);},finish(label,score){done=true;ctx.finish(label,score);}};
  const sport={surf,swim,shells:cleanup}[ctx.id](local,t,wind);
  const water=ctx.id!=='shells',surfing=ctx.id==='surf';
  const marker=ctx.group.getObjectByName('next-target'),direction=new Vector3();
  let yaw=0,pitch=0,p;
  function step(dt,input={}){
    if(done)return;
    time+=dt;
    yaw+=input.lookX||0;pitch=clamp(pitch+(input.lookY||0),-.54,.5);
    if(!surfing&&yaw){
      const x=input.x||0,z=input.z||0;
      input={...input,x:x*Math.cos(yaw)+z*Math.sin(yaw),z:z*Math.cos(yaw)-x*Math.sin(yaw)};
    }
    p=sport.tick(dt,input,time);
    if(!ctx.reduced)marker.position.y+=.065*Math.sin(time*3.08);
    marker.rotation.y=-yaw;
  }
  function aim(view,focus,aspect,first){
    const portrait=aspect<.82;
    const h=water?surfing?.85:.30:.92;
    const forward=direction.set(Math.sin(yaw),0,-Math.cos(yaw));
    view.fov=first?portrait?84:71:portrait?70:52;
    if(first){
      view.position.set(p.x,p.y+h,p.z).addScaledVector(forward,water?.47:.3);
      focus.copy(view.position).addScaledVector(forward,3);
      focus.y+=pitch*3-(water?.39:1.42);
    }else{
      focus.set(p.x,p.y+h*.5,p.z);
      if(marker.visible&&!surfing){
        focus.x+=clamp(marker.position.x-p.x,-5.2,5.2)*.49;
        focus.z+=clamp(marker.position.z-p.z,-5,5)*.3;
      }
      const base=water?surfing?4.4:5.72:3.32;
      const distance=base*Math.max(1,(water?surfing?.47:.465:.655)/Math.max(.36,aspect));
      view.position.copy(focus).addScaledVector(forward,distance*(portrait?-1.18:-1));
      view.position.y+=distance*((surfing?portrait?.84:.58:1.04)+pitch*.66)+(portrait?.97:0);
    }
  }
  step(0);
  return {step,aim};
}

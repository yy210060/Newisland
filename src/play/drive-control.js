import {MathUtils} from 'three';

const {clamp,damp,smoothstep}=MathUtils;
const approach=(x,target,amount)=>x+clamp(target-x,-amount,amount);

// Distance and speed are in model units and seconds. Route geometry is sampled
// separately so that manual and resident drivers use the same braking rules.
export function driveControl(route,ctx){
  const {id,speed:max,stops}=route;
  const text=(zh,en)=>ctx.en?en:zh;
  const water=id==='boat'||id==='duck', cycle=id==='bike'||id==='scooter', flying=id==='flight';
  const braking=max*(water?.42:.68), acceleration=max*(cycle?.61:.42);
  const s={time:0,stage:'drive',d:0,v:0,offset:0,steer:0,age:0,door:0,index:0,stop:stops[0],
    perfect:0,assist:false,gear:1,turn:0,water,cycle,flying,bank:0};
  if(flying)s.stage='ready';
  function stage(name){s.stage=name;s.age=0;}
  function finish(){
    stage('done');
    const count=stops.length;
    const name=s.stop.name;
    ctx.finish(flying?text('平安抵達','Landed at ')+name:
      text('抵達','Arrived at ')+name+' · '+text('平穩停靠 ','Smooth stops ')+s.perfect+'/'+count,1+s.perfect);
  }
  function leave(){
    if(!s.assist)s.perfect++;
    if(s.index===stops.length-1){finish();return;}
    s.assist=false;
    // West Bay has a reversing terminal. Change cabs at zero speed.
    if(id==='bus'&&s.index===0)stage('reverse');
    else{stage('drive');s.stop=stops[++s.index];}
  }
  function station(a,dt){
    const auto=ctx.auto;
    if(s.stage==='park'){
      if(a||(auto&&s.age>.8)){
        if(cycle)leave();
        else if(water)stage('mooring');
        else stage('opening');
      }
    }else if(s.stage==='mooring'){
      if(s.age>.92)leave();
    }else if(s.stage==='opening'){
      s.door=clamp(s.age/.68,0,1);
      if(s.door>=1)stage('exchange');
    }else if(s.stage==='exchange'){
      if(s.age>1.32&&(a||auto))stage('closing');
    }else if(s.stage==='closing'){
      s.door=1-clamp(s.age/.68,0,1);
      if(s.door===0)leave();
    }else if(s.stage==='reverse'){
      s.turn=smoothstep(s.age,0,1.35)*Math.PI;
      if(s.age>=1.35){
        s.turn=0;s.stop=stops[++s.index];stage('drive');
      }
    }
    s.offset=damp(s.offset,0,9,dt);
  }
  function fly(dt,z,a,remain){
    if(s.stage==='ready'){
      if(a||(ctx.auto&&s.age>.7))stage('runway');
      return text('按起飛，再向前加速','Fly, then push forward for takeoff');
    }
    const altitude=smoothstep(s.d,12,31)*smoothstep(remain,16.7,38);
    if(s.stage==='runway'&&s.d>=12)stage('air');
    if(s.stage==='air'&&remain<55)stage('approach');
    if(s.stage==='approach'&&(a||ctx.auto||remain<26)){
      s.assist=remain<26&&!a&&!ctx.auto;stage('landing');
    }
    const ground=remain<16.7;
    s.gear=approach(s.gear,s.stage==='air'||s.stage==='approach'?0:1,dt*1.5);
    const target=ground?0:max*(.77+.23*z);
    if(s.stage==='runway'){
      s.v=approach(s.v,Math.max(0,z)*max,dt*3.8);
      // Hold the takeoff roll at the decision point until there is thrust.
      if(s.d>9&&s.v<6.8&&z<.65)s.v=approach(s.v,0,dt*12);
    }else if(ground){
      const desired=Math.min(max*.72,Math.sqrt(3.42*remain));
      s.v=approach(s.v,desired,dt*(z<0?4.8:3.1));
    }else s.v=approach(s.v,target,dt*3.9);
    const step=s.v*dt;
    s.d=Math.min(route.length,s.d+step);
    if(s.stage==='runway'&&s.d>=12&&s.v<6.8)s.d=11.99;
    s.bank=ctx.reduced?0:-s.steer*.28*altitude;
    if(remain<.06){s.v=0;s.d=route.length;leave();}
    if(s.stage==='runway')return text('向前加速起飛','Push forward to rotate');
    if(s.stage==='approach')return text('按降落放下起落架','Land now to lower gear');
    if(ground)return text('滑行至停機坪','Taxi to gate');
    return s.stage==='landing'?text('起落架放下・對準跑道','Gear down · Line up with runway'):text('巡航・左右調整航向','Cruise · Steer left or right');
  }
  function step(dt,input={}){
    if(s.stage==='done')return;
    s.time+=dt;s.age+=dt;
    const remain=Math.max(0,s.stop.at-s.d);
    const speedLimit=Math.sqrt(Math.max(0,2*braking*(remain-.13)));
    const automatic=ctx.auto;
    const brake=input.b||input.heldB;
    const z=automatic?1:brake?-1:clamp(input.z||0,-1,1);
    const x=automatic?.45*Math.sin(s.time*.82):clamp(input.x||0,-1,1);
    const room=flying?smoothstep(s.d,12,35)*smoothstep(remain,20,50):smoothstep(remain,0,3);
    s.steer=damp(s.steer,x,6,dt);
    if(route.lane&&s.stage!=='ready'){
      const gain=route.lane*room;
      s.offset=clamp(s.offset+s.steer*dt*s.v*(flying?.28:water?.19:.21),-gain,gain);
      if(Math.abs(x)<.08)s.offset=damp(s.offset,0,1.7,dt);
    }
    let instruction='';
    if(flying)instruction=fly(dt,z,input.a,remain);
    else if(s.stage!=='drive')station(input.a,dt);
    else {
      const before=s.v;
      if(automatic)s.v=approach(s.v,Math.min(max*.84,speedLimit),dt*(speedLimit<s.v?braking*1.12:acceleration));
      else if(z>0)s.v=approach(s.v,max*z,dt*acceleration);
      else s.v=Math.max(0,s.v-dt*(z<0?braking*(brake?1.5:1):max*.056));
      // Automated protection prevents overshooting the end of a berth. A
      // driver who leaves braking too late does not earn a precision stop.
      if(!automatic&&s.v>speedLimit+.22&&s.v>1.1)s.assist=true;
      s.v=Math.min(s.v,Math.sqrt(2*braking*1.18*remain));
      if(cycle&&!ctx.reduced)s.bank=-s.steer*.13*s.v/max;
      s.d=Math.min(s.stop.at,s.d+dt*(before+s.v)*.5);
      if(s.stop.at-s.d<.18&&s.v<1){
        s.d=s.stop.at;s.v=0;s.bank=0;s.offset=0;stage('park');
      }
    }
    if(s.stage==='done')return;
    if(!instruction){
      if(s.stage==='drive'){
        instruction=z<=0&&s.v<.01?text('向前加速','Forward to start'):
          speedLimit<s.v*1.35?text('減速','Brake'):
          Math.round(s.v*3.6)+' km/h';
      }else if(s.stage==='park')instruction=cycle?text('按停車','Park'):water?text('按靠泊','Dock'):text('請開門','Open doors');
      else if(s.stage==='exchange'&&s.age>1.32)instruction=text('請關門','Close doors');
      else if(s.stage==='mooring')instruction=text('已繫纜','Moored');
      else if(s.stage==='reverse')instruction=text('換端行駛','Switch cabs');
      else instruction=text('上下客中','Boarding');
    }
    const message=s.stop.name+' · '+(s.stage==='drive'||flying?Math.ceil(remain)+' m · ':'')+instruction;
    if(s.last!==message){ctx.status(message);s.last=message;}
  }
  return {s,step};
}

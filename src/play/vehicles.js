import {Group,MathUtils,Mesh,TorusGeometry,MeshStandardMaterial,Vector3} from 'three';
import {art,batch} from './art.js';
import {seaLevel} from '../ocean.js';
import {makeInshoreWake,poseInshoreBoat} from '../boat-art.js';

const night='#1d3441', ivory='#fff0ce', teal='#1b8288', steel='#95b2b5', red='#c64939';
const sides=[-1,1];
function child(parent,name){
  const g=new Group();g.name=name;parent.add(g);return g;
}

// Only the body is borrowed. Its simulation continues off-screen, including
// arrival times, so going back to normal walking never rewinds a service.
function fleet(ctx){
  const {id,transit,alishan}=ctx;
  const key={rail:'rail',bus:'west-bus',bus2:'shuttle',duck:'duck',flight:'plane',boat:'ferry'}[id];
  const source=transit?.moving?.get(key);
  const hidden=new Map(),copies=[];
  function hide(obj){
    if(!obj)return;
    hidden.set(obj,obj.visible);
    obj.visible=false;
  }
  const cars=id==='rail'?[source,...[1,2].map(i=>transit?.group?.getObjectByName('coastal-rail-car-'+i))]:
    id==='forest'?['alishan-engine','alishan-coach'].map(n=>alishan?.getObjectByName(n)):[source];
  cars.forEach(hide);
  if(id==='duck'||id==='boat'){
    const wakes=transit?.group?.children.filter(m=>m.name==='vessel-wake');
    hide(wakes?.[id==='duck'?0:1]);
  }
  function trim(parent,i){
    const model=cars[i];
    if(!model||!model.children.some(part=>part.visible))return false;
    // Clone render nodes, sharing only immutable world resources. Do not
    // reparent or dispose the originals, even if the player exits mid-trip.
    const copy=model.clone();
    copy.visible=true;copy.position.set(0,0,0);copy.quaternion.identity();
    parent.add(copy);copies.push(copy);
    return true;
  }
  return {trim,sync(){for(const obj of hidden.keys())obj.visible=false;},dispose(){
    for(const copy of copies){
      copy.removeFromParent();
      copy.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    }
    for(const [obj,before] of hidden)obj.visible=before;
  }};
}
function tire(parent,x,y,z,r,wide,spokes){
  const wheel=child(parent,'rolling-wheel'),k=art(wheel);
  wheel.position.set(x,y,z);
  const hoop=new Mesh(new TorusGeometry(r-wide,wide,7,20),new MeshStandardMaterial({color:'#242e35'}));
  hoop.rotation.y=Math.PI/2;wheel.add(hoop);
  k.bar([-wide*1.23,0,0],[wide*1.23,0,0],r*.24,steel);
  for(let i=0;i<spokes;i++){
    const a=i*Math.PI/spokes,dy=Math.cos(a)*(r-wide),dz=Math.sin(a)*(r-wide);
    k.bar([0,-dy,-dz],[0,dy,dz],wide*.25,ivory);
  }
  return batch(wheel);
}
function twoWheeler(root,bike){
  const frame=child(root,'frame'),k=art(frame),paint=bike?'#df6935':'#30b7a0';
  const fork=child(root,'fork'),f=art(fork);
  const r=bike?.20:.144;
  fork.position.set(0,0,.34);
  for(const side of sides) {
    const x=side*.052;
    k.bar([x,r,-.34],[0,.17,-.05],.021,steel);
    if(bike)k.bar([x,r,-.34],[0,.42,-.19],.015,paint);
    f.bar([x,r,0],[x,.53,-.07],.017,night);
  }
  k.bar([0,.17,-.05],[0,.44,-.19],.026,night);
  k.bar([0,.17,-.05],[0,.47,.27],.035,paint);
  if(bike)k.bar([0,.38,-.16],[0,.47,.27],.022,paint);
  else{
    k.ball(0,.303,-.23,1,paint).scale.set(.144,.133,.267);
    k.box(0,.185,.06,.255,.052,.351,night);
    f.ball(0,.36,-.054,1,paint).scale.set(.141,.198,.071);
    f.ball(0,.55,-.056,1,paint).scale.set(.12,.072,.061);
    k.box(0,.32,-.483,.132,.044,.02,'#fa634a');
  }
  f.bar([0,.456,-.071],[0,.595,-.084],.019,steel);
  f.bar([-.189,.588,-.079],[.189,.588,-.079],.019,night);
  f.ball(0,.559,-.013,.047,'#ffecb6');
  k.ball(0,.426,-.17,1,night).scale.set(.097,.044,bike?.099:.20);
  const front=tire(fork,0,r,0,r,bike?.016:.035,bike?7:4);
  const back=tire(root,0,r,-.34,r,bike?.016:.035,bike?7:4);
  batch(frame);batch(fork);
  return (s,actor)=>{
    front.rotation.x=back.rotation.x=s.d/r;fork.rotation.y=-s.steer*.31;
    actor(0,0,.175,-.14,.71,bike&&s.v>.1?'pedal':'ride');
  };
}

// Open windows make the driver, handrails and passengers visible without a
// transparency pass. The low-floor vestibule and sill extend on the stop side.
function cabin(root,id,coach=false){
  const bus=id==='bus'||id==='bus2',forest=id==='forest',compact=id==='bus2';
  const body=child(root,'passenger-saloon'),k=art(body);
  const paint=forest?red:compact?'#458ebb':bus?'#166c70':'#107b98';
  const width=forest?.95:bus?1.16:.843, length=bus?3.38:2.42, h=bus?1.23:1.10;
  const floor=bus?.245:.325, gap=.246;
  if(compact)root.scale.setScalar(.495);
  k.box(0,floor-.071,0,width,.136,length,night);
  k.box(0,floor-.008,0,width,.036,length-.049,'#b4764c');
  k.box(0,h,0,width+.036,.09,length+.031,forest?night:ivory);
  k.box(0,h+.084,-.19,width*.59,.09,length*.35,steel);
  for(let i=-3;i<=3;i++)k.box(0,h+.133,-.19+i*.081,width*.44,.014,.042,night);
  for(const end of sides){
    const z=end*(length/2-.026);
    k.box(0,floor+.152,z,width,.33,.059,paint);
    k.box(0,floor+.327,z,width,.034,.062,ivory);
    k.box(0,h-.063,z,width,.103,.059,night);
    k.box(0,.66,z,.026,.54,.04,steel);
    k.box(0,floor+.025,z+.032*end,width*.96,.054,.056,steel);
    k.box(0,floor+.103,z+.037*end,width*.21,.057,.026,'#efb44d');
    for(let i=0;i<4;i++)k.box(0,floor+.173+i*.022,z+.034*end,width*.34,.012,.019,night);
    if(bus){
      const line=k.label(compact?'T 2':'B 1',0,h-.091,z+.041*end,.42,.158,'#102630','#ffca57');
      if(end<0)line.rotation.y=Math.PI;
    }
    for(const side of sides){
      k.box(side*width*.338,.434,z+end*.036,.12,.051,.029,end>0?'#ffe7a7':'#ff5d45');
      k.box(side*(width/2-.021),(floor+h)/2,z,.048,h-floor,.05,ivory);
      const x=side*(width/2-.018),mid=end*(length/2+gap)/2,span=length/2-gap;
      k.box(x,floor+.16,mid,.045,.321,span,ivory);
      k.box(x,floor+.073,mid,.053,.082,span,paint);
      k.box(x,h-.063,mid,.045,.07,span,paint);
      k.box(x+side*.026,floor+.292,mid,.013,.026,span,paint);
      k.box(x+side*.026,floor+.261,mid,.013,.013,span,'#efa745');
      k.box(x+side*.033,h-.058,end*(length/2-.16),.029,.032,.074,'#f4b647');
      for(let j=0;j<3;j++)k.box(x,(floor+h)/2,end*(gap+.47*j*span),.038,h-floor,.042,forest?'#7c3f2c':night);
      k.bar([x*.91,h-.117,end*gap],[x*.91,h-.117,z],.013,'#e2b058');
      const seatZ=end*(length/2-.53);
      k.box(side*width*.26,floor+.149,seatZ,.245,.055,.216,paint);
      k.box(side*width*.26,floor+.271,seatZ-.108,.241,.25,.041,paint);
      const axle=side*(width/2-.026);
      const wheel=k.cyl(axle,.141,end*length*.31,.141,.093,night);
      wheel.rotation.z=Math.PI/2;
      k.bar([axle,.141,end*length*.31],[axle+side*.057,.141,end*length*.31],.078,steel);
      k.bar([axle,.141,end*length*.31],[axle+side*.064,.141,end*length*.31],.041,night);
    }
  }
  batch(body);
  if(coach)return;
  const doors=sides.map(side=>{
    const panels=sides.map(end=>{
      const panel=child(root,'sliding-panel'),a=art(panel);
      a.box(0,floor+.152,0,.04,.312,gap,paint);
      a.box(0,h-.07,0,.031,.115,gap,ivory);
      a.box(0,(floor+h)/2,end*.102,.03,h-floor,.027,'#ffcb6a');
      panel.position.x=side*(width/2+.019);
      return batch(panel);
    });
    return {side,panels};
  });
  const ramp=child(root,'boarding-ramp'),r=art(ramp);
  r.box(0,0,0,1,.033,.47,steel);
  for(const side of sides)r.box(0,.021,side*.218,1,.012,.029,'#ffcb50');
  batch(ramp);
  return (s,actor)=>{
    const side=s.stop.side,open=s.door;
    for(const door of doors)for(let j=0;j<2;j++){
      door.panels[j].position.z=sides[j]*(.124+(side===door.side?open*.231:0));
    }
    const extension=(bus?compact?1.05:.41:forest?.36:.58)*MathUtils.smoothstep(open,.4,1);
    ramp.visible=extension>.002;
    ramp.position.set(side*(width+extension)/2,floor-.035,0);
    ramp.scale.x=Math.max(.001,extension);
    ramp.rotation.z=side*(bus?-.18:-.035);
    const seat=length/2-.53,scale=bus?.61:.55;
    actor(0,-width*.26,floor-.025,seat,scale,'sit');
    actor(1,width*.26,floor-.025,-seat,scale,'sit');
    actor(2,-width*.26,floor-.025,-seat,scale,'sit');
    // One additional passenger enters from the platform on the deployed ramp.
    const t=s.stage==='exchange'?MathUtils.smoothstep(s.age,0,1.32):s.stage==='closing'?1:0;
    if(t>0&&t<1)actor(3,side*(width/2+extension+.16)*(1-t),floor-(1-t)*.065,0,.5,'walk',-side*Math.PI/2);
    else if(t>=1||s.index>0)actor(3,width*.26,floor-.025,seat,scale,'sit');
  };
}

function pontoon(ctx,route){
  const dock=child(ctx.group,'south-berth'),k=art(dock),dir=new Vector3();
  route.pose(route.length,dock.position,dir);
  dock.rotation.y=Math.atan2(dir.x,dir.z);
  dock.position.y=seaLevel;
  k.box(1.45,.209,0,1.28,.51,4.41,teal);
  for(let i=-10;i<=10;i++)k.box(1.45,.476,.21*i,1.31,.056,.201,i%2?'#d9a66c':'#c99155');
  k.box(.88,.509,0,.09,.012,4.34,'#ffc144');
  for(const side of sides){
    k.cyl(.986,.642,side*1.42,.074,.312,night);
    k.cyl(.986,.806,side*1.42,.107,.048,steel);
    k.cyl(1.89,.993,side*1.95,.047,1.06,night);
    k.cyl(1.89,1.533,side*1.95,.082,.125,ivory);
    k.cyl(.824,.287,side*.77,.095,.449,night);
  }
  k.bar([1.89,1.29,-1.95],[1.89,1.29,1.95],.029,ivory);
  batch(dock);
  const line=art(dock).bar([.49,.526,-.96],[.986,.74,-1.42],.016,ivory);
  const bridge=art(dock).box(.644,.521,.313,.415,.021,.458,steel);
  bridge.visible=line.visible=false;
  return s=>{bridge.visible=line.visible=s.stage==='mooring'||s.stage==='done';};
}

function boat(root,duck,borrowed,ctx,route){
  const berth=duck?null:pontoon(ctx,route);
  const body=child(root,'vessel'),k=art(body);
  if(!borrowed){
    const paint=duck?'#ffc122':'#185770',y=duck?-.64:.17;
    k.ball(0,y,0,1,paint).scale.set(.61,.35,1.5);
    if(duck){
      k.ball(0,.08,.72,.535,paint);
      k.ball(0,.04,1.14,1,'#f47424').scale.set(.267,.112,.30);
      for(const side of sides)k.ball(side*.28,.20,1.13,.047,night);
    }
  }
  const deck=duck?.117:.46;
  k.box(0,deck,duck?-.671:-.395,.904,.073,duck?.87:1.17,duck?'#d08d2c':'#ae7451');
  for(const side of sides){
    for(const z of duck?[-.846,-.476]:[-.71,-.23]){
      k.box(side*.225,deck+.135,z,.28,.073,.28,ivory);
      k.box(side*.225,deck+.261,z-.125,.28,.249,.045,duck?'#d6902a':teal);
    }
    if(!duck){
      for(const z of [-.97,.09,.91])k.bar([side*.43,.34,z],[side*.43,1.22,z],.021,steel);
      k.bar([side*.43,.655,-1.1],[side*.43,.655,1.1],.024,ivory);
      k.ball(side*.405,1.30,.90,.046,side<0?teal:red);
    }
  }
  if(!duck){
    k.box(0,.471,.62,.88,.105,1,ivory);
    k.box(0,.632,.79,.77,.31,.322,teal);
    k.box(0,1.228,0,.99,.076,2.08,ivory);
    k.box(0,1.30,0,.62,.084,.35,teal);
  }
  batch(body);
  const wake=makeInshoreWake();
  root.userData.transport=duck?'duck':'ferry';ctx.group.add(wake);
  return (s,actor)=>{
    poseInshoreBoat(root,wake,s.time,s.v>.12,ctx.reduced);
    berth?.(s);
    for(let i=0;i<4;i++){
      const z=duck?(i>1?-.846:-.476):(i>1?-.71:-.23);
      actor(i,sides[i%2]*.225,deck-.026,z,.52,'sit');
    }
  };
}

function airplane(root,borrowed){
  const body=child(root,'airframe'),k=art(body);
  if(!borrowed){
    k.ball(0,.24,0,1,ivory).scale.set(.23,.23,2);
    k.box(0,.18,0,2.73,.09,.458,steel);
    k.box(0,.44,-1.78,.09,.55,.51,red);
    k.ball(0,.32,1.67,1,night).scale.set(.148,.104,.249);
    for(const side of sides)for(let i=-5;i<6;i++)k.ball(side*.198,.299,i*.242,.046,night);
  }
  const gear=child(root,'landing-gear'),w=art(gear);
  for(const [x,z] of [[-.168,-.23],[.168,-.23],[0,1.24]]){
    w.bar([x,.042,z],[x,-.106,z],.012,steel);
    w.bar([x-.024,-.094,z],[x+.024,-.094,z],.037,night);
  }
  batch(gear);batch(body);
  return (s,actor)=>{
    gear.visible=s.gear>.02;gear.position.y=(1-s.gear)*.164;
    for(let i=0;i<4;i++)actor(i,i%2?.043:-.043,.118,i<2?1.35:.17,.129,'sit');
  };
}

export function vehicles(ctx,route){
  const {id}=route,assets=fleet(ctx);
  const root=child(ctx.group,'driver-'+id),point=new Vector3(),dir=new Vector3();
  const tails=[];
  let animate;
  if(id==='scooter'||id==='bike')animate=twoWheeler(root,id==='bike');
  else if(id==='boat'||id==='duck')animate=boat(root,id==='duck',id==='duck'&&ctx.transit?.moving.get('duck')?.getObjectByName('atlas-yellow-rubber-duck')&&assets.trim(root,0),ctx,route);
  else if(id==='flight')animate=airplane(root,assets.trim(root,0));
  else {
    animate=cabin(root,id);
    const count=id==='rail'?2:id==='forest'?1:0;
    for(let i=1;i<=count;i++){
      const tail=child(ctx.group,'coach-'+i);
      if(!assets.trim(tail,i))cabin(tail,id,true);
      tails.push(tail);
    }
  }
  function actor(i,x,y,z,scale,pose,yaw=0){
    point.set(x,y,z).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
    ctx.actor(i,point.x,point.y,point.z,root.rotation.y+yaw,pose,1,scale*root.scale.x);
  }
  function update(s){
    assets.sync();
    route.pose(s.d,root.position,dir,s.offset,s.index);
    const angle=Math.atan2(dir.x,dir.z)+s.turn;
    root.rotation.set(-Math.asin(dir.y),angle,s.bank,'YXZ');
    for(let i=0;i<tails.length;i++){
      const tail=tails[i];
      route.pose(s.d-(i+1)*(id==='rail'?2.64:2.69),tail.position,dir);
      tail.rotation.set(-Math.asin(dir.y),Math.atan2(dir.x,dir.z),0,'YXZ');
    }
    animate(s,actor);
  }
  return {root,update,dispose:assets.dispose};
}

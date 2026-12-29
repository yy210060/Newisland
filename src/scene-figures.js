// Little ceramic figures for the street scenes. Each joint is posed in local
// coordinates, then batched by shape across the visible cast. No avatar assets,
// profile metadata, per-person materials or asynchronous model changes.
import {
  Color, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial,
  Object3D, SphereGeometry, TorusGeometry
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { humanStep, humanLeg, bodyStep } from './human-gait.js';
import {mix,pulse,cycle} from './activity-clock.js';
import {activityArt} from './activity-art.js';
import {makeTackle} from './fishing-tackle.js';
import {groundById} from './islands.js';
import {seaLevel} from './ocean.js';

const cream = '#fff6dc', ink = '#273453', gold = '#ffbe38', aqua = '#21686b', leather = '#8a4733';
// Coat, trousers, trim, hat and equipment. Keep related professions legible
// from above, where differences in facial details alone are hard to discern.
const costumes = {
  courier:     ['#198b7a',ink,cream, 'helmet', ''],
  performer:   ['#765699',ink,gold, 'band', ''],
  pupil:       ['#fff4da',ink, '#bf4742', 'school', 'satchel'],
  student:     ['#398b89',ink, cream, '', 'pack'],
  traveller:   ['#df7143','#40576d',gold, 'beanie', 'pack'],
  teacher:     ['#ae483c','#50394c',cream, '', 'book'],
  reader:      ['#e4ae52','#365468',aqua, '', 'book'],
  advocate:    ['#9d658d','#442f50',cream, '', 'sign'],
  parent:      ['#c28148','#42595e',cream, '', 'tote'],
  lawyer:      ['#30344e','#27263e','#fcfdff', '', 'case'],
  clerk:       ['#795d71',ink,cream, '', 'file'],
  interpreter: ['#257373',ink,cream, '', 'headset'],
  guide:       ['#196389','#384452',gold, 'cap', 'flag'],
  designer:    ['#b57542','#365263',cream, 'beanie', 'plan'],
  reporter:    ['#3c617e','#242a3f',gold, 'cap', 'camera'],
  speaker:     ['#675583',ink,cream, '', 'mic'],
  engineer:    ['#396889','#283c52',cream, 'helmet', 'plan'],
  worker:      ['#ed722c','#2d5363',gold, 'helmet', 'tool'],
  surveyor:    ['#b9643e','#3a4a42',gold, 'field', 'camera'],
  architect:   ['#647e84','#344b55',cream, 'helmet', 'plan'],
  neighbour:   ['#d99075','#594569',cream, '', 'tote'],
  ranger:      ['#386a53','#433d32','#e0b663', 'field', 'binoculars'],
  crew:        ['#253957',ink,gold, 'cap', 'case'],
  nurse:       ['#55b6ac','#276968',cream, 'nurse', 'file'],
  doctor:      ['#f5f9f7','#4c7994',aqua, '', 'medical'],
  coach:       ['#406ab5',ink,cream, 'cap', 'ball'],
  shopper:     ['#9864aa','#453e64','#cf5259', 'beanie', 'tote'],
  vendor:      ['#b04036','#443342',cream, 'cap', 'apron'],
  police:      ['#264670','#263044',gold, 'cap', 'radio'],
  firefighter: ['#bb3d2c','#363747',gold, 'helmet', 'radio'],
  gardener:    ['#6c9155','#505337','#e4be78', 'field', 'plant'],
  lifeguard:   ['#dd3b2b','#9e2e34',cream, 'cap', 'buoy'],
  fisher:      ['#f9ae2d','#214c6b','#ffcb46', 'southwester', 'catch'],
  artisan:     ['#307a80','#384766','#d9814d', 'band', 'vase']
};
const skins = ['#df9a68','#ffd6a7','#b87450','#eab78f','#fac49a'];
const hairTones = ['#31202a','#653e36','#332835','#4b2930','#2e2523','#744733'];
const sides = [-1,1];
const halfPi = Math.PI / 2;
const studious = new Set(['reader','teacher','architect','doctor','clerk']);
const boots = new Set(['fisher','gardener','firefighter','worker','ranger']);
const uniforms = new Set(['police','crew','lawyer']);
const handheld = new Set(['book','file','plan','camera','binoculars','plant','sign','vase']);

export function makeSceneFigures(group, actors) {
  const batches = [];
  const material = new MeshStandardMaterial({roughness:.76});
  function batch(name, geometry, allowance) {
    const extra = name==='trim' && actors.some(a=>a.role==='fisher') ? 40 : 0;
    const mesh = new InstancedMesh(geometry, material, allowance * actors.length+extra);
    mesh.name='scene-'+name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count=0;
    batches.push(mesh);
    group.add(mesh);
    return mesh;
  }
  const ball=batch('porcelain',new SphereGeometry(.5,14,10),46);
  const box=batch('tailoring',new RoundedBoxGeometry(1,1,1,1,.16),38);
  const drum=batch('trim',new CylinderGeometry(.5,.5,1,16),23);
  const ring=batch('loops',new TorusGeometry(.43,.07,6,19),7);
  const transform=new Object3D(), base=new Matrix4(), frame=new Matrix4(), model=new Matrix4();
  const tint=new Color();
  function local(x,y,z,w,h,d,pitch,yaw,roll) {
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.set(pitch,yaw,roll,'YXZ');
    transform.updateMatrix();
    return transform.matrix;
  }
  function joint(x,y,z,pitch=0,yaw=0,roll=0) {
    frame.multiplyMatrices(base,local(x,y,z,1,1,1,pitch,yaw,roll));
  }
  function put(mesh,c,x,y,z,w,h,d,pitch=0,yaw=0,roll=0) {
    const index=mesh.count++;
    mesh.setMatrixAt(index,model.multiplyMatrices(frame,local(x,y,z,w,h,d,pitch,yaw,roll)));
    mesh.setColorAt(index,tint.set(c));
  }
  function strut(c,x,ay,az,by,bz,r) {
    put(drum,c,x,(ay+by)/2,(az+bz)/2,r,Math.hypot(by-ay,bz-az),r,Math.atan2(bz-az,by-ay));
  }
  function head(i,role,skin,shirt,trim,hat,tool,time,speech) {
    // Keep the same instances and colours. Compress the lids and catchlight
    // together, with two differently spaced blinks per twelve-second loop.
    const t=time?cycle(time+i*1.71,12):0;
    const open=1-.93*(pulse(t,.17,.40,.09)+pulse(t,5.44,5.64,.08));
    const hair=hairTones[i%hairTones.length];
    put(ball,skin,0,0,0,.33,.302,.305);
    put(ball,hair,0,.043,-.037,.354,.312,.305);
    for(const s of sides){
      put(ball,skin,s*.157,-.011,-.001,.049,.074,.049);
      put(ball,hair,s*.144,.038,.036,.044,.141,.091);
      put(ball,'#352630',s*.065,-.01,.14,.033,.046*open,.02);
      put(ball,'#fffaf4',s*.065+.004,-.01+.009*open,.149,.012*open,.013*open,.006);
      put(ball,hair,s*.064,.034,.139,.048,.012,.012,0,s*.3,s*.07);
      put(ball,'#e98973',s*.091,-.045,.119,.045,.022,.014,0,s*.53);
      if(studious.has(role))put(ring,ink,s*.062,-.01,.153,.103,.095,.053);
      if(tool==='headset')put(ball,ink,s*.17,-.002,.001,.056,.104,.082);
    }
    put(ball,skin,0,-.029,.147,.026,.025,.021);
    const voice=speech?speech*(.52+.32*Math.sin(17*time)+.16*Math.sin(29*time)):0;
    for(const s of sides)put(ball,'#883e3b',s*.011,-.066-.004*voice,.137,.029,.01+.022*voice,.009,0,0,s*.27);
    if(studious.has(role))put(box,ink,0,0,.154,.036,.009,.01);
    if(tool==='headset'){
      put(box,ink,.128,-.042,.12,.109,.012,.022,0,.64);
      put(ball,ink,.076,-.041,.158,.04,.023,.019);
    }
    const part=i%2?1:-1;
    if(hat) {
      put(ball,hair,-part*.069,.086,.094,.151,.047,.089,.17,0,part*.37);
      put(ball,hair,part*.086,.088,.086,.12,.043,.081,.32,0,-part*.4);
    } else {
      put(ball,hair,-part*.064,.108,.09,.205,.086,.11,.28,0,part*.39);
      put(ball,hair,part*.092,.103,.086,.139,.079,.1,.35,0,-part*.47);
      if(i%3===0)put(ball,hair,0,.126,-.16,.15,.148,.135);
      if(i%3===1)put(ball,hair,0,-.023,-.108,.32,.294,.17);
      if(i%3===2)put(ball,hair,0,.207,-.016,.107,.088,.113);
      return;
    }
    const peak=hat==='straw'?'#ecc384':hat==='school'||hat==='southwester' ? gold : hat==='helmet'||hat==='field' ? trim : shirt;
    if(hat==='band'||hat==='nurse'){
      put(drum,trim,0,.098,-.019,.379,.054,.359);
      if(hat==='nurse')put(box,cream,0,.157,.101,.264,.106,.082,-.16);
      else put(ball,trim,.145,.08,-.119,.067,.054,.101,.4);
      return;
    }
    put(ball,peak,0,.119,-.016,.374,.19,.352);
    put(drum,peak,0,.115,-.018,.37,.06,.352);
    if(hat==='straw'){
      put(drum,cream,0,.109,-.012,.378,.059,.36);
      put(ball,'#f1c57e',0,.087,.003,.544,.034,.532);
      put(drum,trim,0,.109,-.012,.386,.027,.366);
    }else if(hat==='beanie') {
      put(drum,trim,0,.105,-.015,.392,.046,.373);
      put(ball,peak,0,.222,-.018,.083,.073,.083);
    } else if(hat==='cap') {
      put(ball,shirt,0,.086,.142,.303,.032,.19,.10);
      put(box,trim,0,.136,.157,.057,.051,.012,.18);
    } else {
      const wide=hat!=='helmet';
      put(drum,wide?leather:shirt,0,.116,-.018,.389,.035,.368);
      put(ball,peak,0,.086,-.008,wide?.466:.408,.036,wide?.432:.39);
      if(hat==='helmet')put(ball,trim,0,.165,-.018,.056,.126,.306);
      if(hat==='southwester')put(ball,peak,0,.051,-.145,.377,.142,.143);
    }
  }
  function jacket(role,shirt,pants,trim,tool,i) {
    put(ball,pants,0,.354,0,.254,.114,.2);
    put(box,shirt,0,.469,0,.269,.252,.211);
    put(ball,shirt,0,.564,0,.298,.105,.21);
    put(drum,trim,0,.604,0,.164,.032,.162);
    put(box,trim,0,.524,.106,.015,.134,.011);
    if(tool==='pack'||tool==='satchel'||tool==='binoculars'||tool==='camera'){
      const pack=tool==='satchel'?(i%2?'#bb403f':ink):'#7d3a2b';
      put(box,pack,0,.477,-.127,.244,.27,.107);
      put(box,pack,0,.447,-.186,.209,.148,.056);
      put(box,gold,0,.487,-.215,.145,.013,.007);
      for(const s of sides)put(box,pack,s*.092,.521,.102,.034,.178,.018,0,0,-s*.08);
    }
    if(tool==='satchel'||uniforms.has(role)){
      put(box,trim,0,.55,.124,.035,.088,.016);
      for(const s of sides)put(box,trim,s*.034,.579,.124,.071,.03,.019,0,0,s*.32);
    }
    if(tool==='medical'){
      put(ring,ink,0,.516,.112,.181,.16,.053);
      put(drum,aqua,.044,.443,.124,.051,.023,.051,halfPi);
    }
    if(role==='worker'||role==='firefighter'||role==='fisher'||role==='lifeguard'){
      put(box,cream,0,.464,0,.28,.035,.221);
      put(box,pants,0,.36,0,.278,.031,.222);
    }
    if(tool==='apron'||tool==='plant'||tool==='vase'){
      const apron=role==='vendor'?cream:role==='gardener'?leather:trim;
      put(box,apron,0,.439,.108,.223,.238,.023);
      put(box,shirt,0,.416,.125,.137,.079,.019);
      for(const s of sides)put(box,apron,s*.08,.563,.089,.025,.099,.035,.20,0,-s*.26);
    }
    if(tool==='radio'||role==='crew'||role==='nurse'||tool==='headset'){
      put(box,cream,.078,.497,.106,.072,.086,.018);
      put(box,shirt,.078,.518,.12,.05,.013,.007);
    }
    if(tool==='buoy'){
      put(ring,'#ff641f',0,.469,-.133,.394,.394,.396);
      for(const s of sides)put(box,cream,s*.172,.469,-.133,.061,.059,.056);
    }
  }
  function equipment(tool,trim) {
    if(tool==='book'||tool==='file'||tool==='plan'||tool==='sign') {
      const cover=tool==='book'?aqua:tool==='sign'?'#b03155':ink;
      put(box,cover,0,0,0,.302,.038,.189);
      put(box,cream,0,.021,0,.278,.018,.17);
      if(tool==='book')put(box,cover,0,.028,0,.008,.008,.168);
      if(tool==='sign') {
        for(const s of sides)put(box,cover,0,.035,s*.027,.123,.009,.025);
      } else {
        for(const s of sides)put(box,tool==='plan'?aqua:trim,s*.069,.033,0,.077,.008,.024);
      }
      if(tool==='plan')put(drum,cream,-.145,.013,0,.05,.209,.05,halfPi);
    } else if(tool==='camera'){
      put(box,ink,0,0,0,.244,.139,.121);
      put(drum,'#171c27',0,0,.078,.108,.069,.108,halfPi);
      put(drum,'#6491a4',0,0,.115,.066,.012,.066,halfPi);
      put(box,gold,.075,.039,.062,.036,.025,.008);
    } else if(tool==='binoculars'){
      put(box,leather,0,0,0,.178,.054,.056);
      for(const s of sides) {
        put(drum,ink,s*.064,0,0,.105,.145,.105,halfPi);
        put(drum,'#53958a',s*.064,0,.074,.064,.009,.064,halfPi);
      }
    } else if(tool==='vase'){
      put(ball,'#e38a52',0,-.004,0,.211,.195,.211);
      put(drum,leather,0,-.085,0,.137,.035,.137);
      put(drum,'#e9b372',0,.085,0,.113,.078,.113);
      put(drum,aqua,0,.127,0,.142,.023,.142);
      put(drum,leather,0,.14,0,.099,.006,.099);
      put(drum,aqua,0,.009,0,.218,.026,.218);
      put(drum,cream,0,-.023,0,.211,.014,.211);
    } else if(tool==='plant'){
      put(drum,'#b15538',0,0,0,.189,.134,.18);
      put(drum,leather,0,.066,0,.195,.024,.19);
      for(const s of sides)put(ball,'#98be55',s*.046,.137,0,.069,.151,.071,0,0,-s*.66);
    }
  }
  function prop(tool,trim) {
    if(tool==='catch') {
      put(ring,leather,0,-.064,0,.15,.15,.14,0,halfPi);
      put(drum,'#cc7637',0,-.148,0,.15,.124,.205);
      put(drum,'#f2bd61',0,-.087,0,.168,.022,.217);
      put(drum,leather,0,-.076,0,.136,.006,.181);
      put(ball,'#76acba',0,-.064,.009,.085,.058,.191,.25);
      for(const s of sides)put(ball,ink,s*.03,-.064,.059,.014,.014,.014);
      for(const s of sides)put(ball,aqua,0,-.04+s*.016,-.092,.034,.031,.061,s*.58);
    } else if(tool==='ball') {
      put(ball,'#dc7932',0,-.051,.036,.18,.18,.18);
      put(ring,leather,0,-.051,.036,.187,.187,.05,halfPi);
    } else if(tool==='tote'||tool==='case'||tool==='tool'){
      const hue=tool==='case'?leather:tool==='tool'?ink:'#e3b778';
      put(ring,hue,0,-.04,0,.103,.108,.11,0,halfPi);
      put(box,hue,0,-.114,0,.088,.141,.195);
      for(const s of sides)put(box,trim,s*.045,-.087,0,.014,.021,.059);
    } else if(tool==='flag'){
      put(drum,leather,0,.158,0,.015,.474,.015);
      put(box,trim,0,.338,.073,.019,.108,.152);
    } else if(tool==='mic'||tool==='radio'){
      put(box,ink,0,.017,0,.049,.134,.051);
      if(tool==='mic')put(ball,'#475164',0,.097,0,.085,.096,.085);
      else put(drum,ink,0,.109,.014,.013,.085,.013);
    }
  }
  const tackle=makeTackle({ball,box,ring,drum,put,strut});
  function gear(actor,point,f) {
    const g=groundById.get(actor.island),scale=actor.scale;
    const [bx,bz]=actor.points.at(-1);
    base.copy(local(g.x+bx,point.y,g.z+bz,scale,scale,scale,0,actor.facing,0));
    joint(.202,.21+.229*f.lift,.08+.081*f.lift);
    prop('catch');
    base.copy(local(g.x+actor.x,point.y,g.z+actor.z,scale,scale,scale,0,actor.facing,0));
    joint(0,0,0);
    return tackle(f,(seaLevel-point.y)/scale);
  }
  const art=activityArt({put,ball,box,drum,ring,joint});
  function fixture(actor,p,ground,height){
    const s=actor.scale,at=p.station;
    base.copy(local(ground.x+at.x,height,ground.z+at.z,s,s,s,0,at.angle,0));
    joint(0,0,0);
    art.fixture(p);
  }
  function fishingArm(side,skin,shirt,step,f,targets,rise,hipZ) {
    const right=side>0,shoulder=side*.151;
    const grab=right?f.hold:f.reach;
    const hand=right?targets.crank:targets.grip;
    const check=right?f.check:0;
    const x=side*.173;
    const restY=.31+rise+.12*f.sit, restZ=.027+hipZ*.25-step*.63;
    const hx=x+(hand.x-x)*grab+(.202-x)*check;
    const hy=restY+(hand.y-restY)*grab+(.21+.229*f.lift-restY)*check;
    const hz=restZ+(hand.z-restZ)*grab+(.08+.081*f.lift-restZ)*check;
    reachArm(side,skin,shirt,rise,hipZ,hx,hy,hz,f.sit);
  }
  function reachArm(side,skin,shirt,rise,hipZ,hx,hy,hz,sit){
    const shoulder=side*.151;
    const sy=.552+rise,sz=hipZ+.025*sit;
    const ex=side*.194,ey=(sy+hy)*.5-.068*sit-.021,ez=(sz+hz)*.5-.042;
    function arm(ax,ay,az,bx,by,bz,r){
      const dx=bx-ax,dy=by-ay,dz=bz-az;
      put(drum,shirt,(ax+bx)*.5,(ay+by)*.5,(az+bz)*.5,r,Math.hypot(dx,dy,dz),r,
        Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz));
    }
    put(ball,shirt,shoulder,sy,sz,.12,.12,.12);
    arm(shoulder,sy,sz,ex,ey,ez,.095);
    put(ball,shirt,ex,ey,ez,.096,.095,.096);
    arm(ex,ey,ez,hx,hy,hz,.082);
    put(ball,skin,hx,hy,hz,.087,.087,.087);
  }
  function pose(index,point,angle,phase,motion,work,time,fishing,activity) {
    const {role,scale}=actors[index];
    const [shirt,pants,trim,normalHat,tool]=costumes[role];
    const hat=activity?.wear==='sun'?'straw':normalHat;
    const skin=skins[index%skins.length], boot=boots.has(role);
    const targets=fishing && gear(actors[index],point,fishing);
    const sit=fishing?.sit??activity?.sit??0;
    const hipZ=-.164*sit;
    const {rise:stepRise,shoulderTurn}=bodyStep(phase,motion);
    const rise=stepRise+((activity?.seatHeight??.17)-.316)*sit-(activity?.bend??0);
    const bob=Math.sin(time*2.3+index)*work, use=work*.76+bob*.23;
    const both=handheld.has(tool);
    const optical=tool==='binoculars'||tool==='camera';
    const heldY=optical ? .383+.35*use : .389+.065*use;
    const heldZ=optical ? .197+.036*use : tool==='vase' ? .219 : .194;
    base.copy(local(point.x,point.y,point.z,scale,scale,scale,activity?.grade??0,angle,0));
    joint(0,0,0);
    const hands=activity && art.pose(activity,actors[index]);
    joint(0,rise,hipZ,0,shoulderTurn);
    jacket(role,shirt,pants,trim,sit>.2 && (tool==='satchel'||tool==='pack')?'':tool,index);
    const gaze=!optical && both ? .2*use : 0;
    const glance=optical ? 0 : Math.sin(time*.93+index)*.14*work;
    if(activity?.wear==='scarf'){
      const cloth=index%2?'#cb5448':'#e79d3b';
      const flutter=.16*activity.gust*Math.sin(time*3+index);
      put(ball,cloth,0,.589,.018,.322,.086,.261);
      put(box,cloth,-.069,.505,.128,.068,.178,.041,.06,0,-.24+flutter);
      put(box,cream,-.09+.074*flutter,.449,.128,.069,.018,.043,.06,0,-.24+flutter);
    }
    if(hands){
      if(activity.attention){
        hands.tilt=mix(hands.tilt,activity.gazePitch+activity.nod,activity.attention);
        hands.look*=1-activity.attention;
      }
      joint(0,.763+rise,hipZ+.018+.03*sit,hands.tilt+.022*bob,hands.look,.016*bob);
    }else if(fishing) {
      const tilt=.28*sit+.38*fishing.check-.16*fishing.tug+.037*bob;
      joint(0,.763+rise,hipZ+.008+.042*sit,tilt,.32*fishing.check-.076*sit+.04*glance,.018*bob);
    } else joint(0,.763+rise,.008,gaze+.03*bob,glance,.025*bob);
    head(index,role,skin,shirt,trim,hat,tool,time,activity?.speech);
    for(const side of sides) {
      const {reach,lift,pitch}=activity?.pedals?.[side] ?? humanStep(phase,side,motion,.72);
      const footY=.047+Math.abs(pitch)*.064;
      const leg=humanLeg(reach-hipZ,lift,rise,footY);
      const kneeY=leg.kneeY, kneeZ=hipZ+leg.kneeZ*(.37+.63*Math.max(motion,sit));
      const x=.068*side, shoe=boot?ink:cream;
      joint(0,0,0);
      strut(pants,x,.38+rise,hipZ,kneeY,kneeZ,.117);
      put(ball,pants,x,kneeY,kneeZ,.117,.113,.115);
      const bare=activity?.job?.barefoot;
      strut(bare?skin:boot?shoe:pants,x,kneeY,kneeZ,footY+lift,reach,bare ? .085 : .105);
      joint(x,footY+lift,reach,pitch);
      if(bare){
        put(ball,skin,0,-.012,.023,.097,.068,.16);
        put(ball,skin,-side*.018,-.022,.092,.053,.041,.052);
      }else{
        put(box,shoe,0,.001,.024,.118,.086,.176);
        put(box,boot?trim:ink,0,-.031,.025,.119,.029,.178);
      }

      if(hands){
        const [x,y,z]=side<0?hands.L:hands.R;
        const amount=activity.work??1;
        joint(0,0,0);
        const restZ=.028-reach*.63;
        reachArm(side,skin,shirt,rise,hipZ,side*.17+(x-side*.17)*amount,
          .31+rise+(y-.31-rise)*amount,restZ+(z-restZ)*amount,sit);
        continue;
      }
      if(fishing){
        joint(0,0,0);
        fishingArm(side,skin,shirt,reach,fishing,targets,rise,hipZ);
        continue;
      }
      // The hand on the leading leg's side trails the body. A two-handed
      // item uses a single grip height, including during work at each stop.
      const right=side>0, busy=right&&(tool==='mic'||tool==='radio'||tool==='flag');
      const carry=right&&(tool==='case'||tool==='tote'||tool==='tool'||tool==='ball');
      const free=right&&!busy&&!carry;
      const raised=carry ? .105*use : 0;
      const handY=both?heldY:.301+Math.abs(reach)*.24+(busy?.07+.132*use:free?.17*use:raised);
      const handZ=both?heldZ:.026-reach*(carry?.27:.63)+(busy?.106:free?.159*use:raised*1.12);
      const armX=side*(carry ? .199 : tool==='plant' ? .124 : both ? .142 : .168);
      const elbowY=(.556+handY)/2-.021-(optical?.034*use:0);
      const elbowZ=handZ*.44-(both?.027:.043);
      joint(0,rise,0);
      put(ball,shirt,armX*.875,.552,0,.126,.123,.115);
      strut(shirt,armX,.552,0,elbowY,elbowZ,.095);
      put(ball,shirt,armX,elbowY,elbowZ,.096,.095,.096);
      strut(shirt,armX,elbowY,elbowZ,handY,handZ,.082);
      put(ball,skin,armX,handY,handZ,.083,.087,.086);
      if(right&&!both){
        joint(armX,handY+rise,handZ);
        prop(tool,trim);
      }
    }
    if(both && !hands){
      const pitch=tool==='sign' ? halfPi : tool==='book'||tool==='file'||tool==='plan' ? -.39 : 0;
      joint(0,heldY+rise,heldZ,pitch,tool==='vase'?.55*bob:0,tool==='vase'?.13*bob:0);
      equipment(tool,trim);
    }
  }
  function begin() {
    for(const mesh of batches)mesh.count=0;
  }
  function end() {
    for(const mesh of batches) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      // The next pointer ray must use this frame’s transforms, even after a camera jump.
      mesh.boundingSphere=null;
      for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0,mesh.count*attribute.itemSize);
        attribute.needsUpdate=true;
      }
    }
  }
  return {begin,pose,end,fixture};
}

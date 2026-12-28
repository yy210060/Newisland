import * as THREE from 'three';
import {okinawa, ranges} from './islands.js';
import {terrainSampler} from './terrain.js';
import {northHill} from './north-hill-site.js';
import {signalDeck} from './alishan-lookout.js';

const {smoothstep}=THREE.MathUtils;
const tau=2*Math.PI;
const sides=[-1,1];
const habitats=[...ranges,okinawa];
const shell=0x29263a, sand=0xffe4ba;
const palettes={
  swallow:{back:0x213953,throat:0xe07948,belly:0xfff8e6,wing:0x27476b,tip:0x1a243a,bill:0x453833},
  kingfisher:{back:0x0b83ba,throat:0xf9dfaf,belly:0xf57a32,wing:0x139ab0,tip:0x154d68,bill:0x2c2936},
  kite:{back:0x574336,throat:0xdeb586,belly:0xab7547,wing:0x724b37,tip:0x392e30,bill:0xdeb143},
  tit:{back:0x26293f,throat:0xffcf46,belly:0xffa423,wing:0x547099,tip:0x222e48,bill:0x373039}
};

// Wildlife only occupies one ridge at a time. Share rounded bodies and a
// small dynamic triangle buffer for flexible wings, feathers and tails.
function drawing(group){
  const bodies=new THREE.InstancedMesh(
    new THREE.SphereGeometry(.5,10,7),new THREE.MeshStandardMaterial({roughness:.9}),48);
  const membrane=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(3*3*64),3);
  const colors=new THREE.BufferAttribute(new Float32Array(positions.array.length),3);
  for(const buffer of [positions,colors,bodies.instanceMatrix])buffer.setUsage(THREE.DynamicDrawUsage);
  membrane.setAttribute('position',positions);
  membrane.setAttribute('color',colors);
  const wings=new THREE.Mesh(membrane,new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,flatShading:true,vertexColors:true,roughness:.88
  }));
  for(const mesh of [bodies,wings]){
    mesh.frustumCulled=false;
    mesh.raycast=()=>{};
    group.add(mesh);
  }
  bodies.name='ridge-fauna';
  wings.name='ridge-flight-feathers';
  const pose=new THREE.Object3D(), ellipsoid=new THREE.Object3D();
  const p=new THREE.Vector3(),color=new THREE.Color();
  let triangles=0, lastCount=0, lastFaces=0;
  function start(){
    bodies.count=0;
    triangles=0;
  }
  function place(x,y,z,yaw,bank,scale,pitch=0){
    pose.position.set(x,y,z);
    pose.rotation.set(pitch,yaw,bank,'YXZ');
    pose.scale.setScalar(scale);
    pose.updateMatrix();
  }
  function ball(c,x,y,z,w,h,d,tilt=0){
    ellipsoid.position.set(x,y,z);
    ellipsoid.rotation.x=tilt;
    ellipsoid.scale.set(w,h,d);
    ellipsoid.updateMatrix();
    bodies.setMatrixAt(bodies.count,ellipsoid.matrix.premultiply(pose.matrix));
    bodies.setColorAt(bodies.count++,color.setHex(c));
  }
  function face(c,a,b,d){
    color.setHex(c);
    let i=triangles++*3;
    for(const v of [a,b,d]){
      p.fromArray(v).applyMatrix4(pose.matrix);
      positions.setXYZ(i,p.x,p.y,p.z);
      colors.setXYZ(i++,color.r,color.g,color.b);
    }
  }
  function finish(siteChanged){
    // Feather and fur colours change only with habitat or topology (e.g. an acorn).
    bodies.instanceMatrix.needsUpdate=positions.needsUpdate=true;
    if(siteChanged || lastCount!==bodies.count)bodies.instanceColor.needsUpdate=true;
    if(siteChanged || lastFaces!==triangles)colors.needsUpdate=true;
    lastCount=bodies.count;lastFaces=triangles;
    membrane.setDrawRange(0,triangles*3);
  }
  return {start,place,ball,face,finish};
}

// Primary feathers flex a beat behind the shoulders. Gliding birds spread
// the outer feathers, while swallows keep their long pointed swept wings.
function flight({ball,face},type,beat,effort){
  const c=palettes[type], kite=type==='kite', swift=type==='swallow';
  const shoulder=.085+effort*.71*Math.sin(beat);
  const tipAngle=shoulder-.14+effort*.34*Math.sin(beat-.84);
  ball(c.back,0,.009,0,.255,.248,.577,-.13);
  ball(c.belly,0,-.061,.031,.225,.157,.43,-.09);
  ball(c.back,0,.094,.228,.237,.226,.247);
  ball(c.throat,0,.045,.282,.186,.156,.161);
  ball(c.bill,0,.091,.376,.073,.057,type==='kingfisher'?.284:.151);
  for(const s of sides){
    ball(shell,s*.091,.109,.292,.041,.041,.038);
    const length=kite?.58:.43,span=kite?.56:.47;
    const elbow=s*(.092+length*Math.cos(shoulder)), high=.046+length*Math.sin(shoulder);
    const tip=elbow+s*span*Math.cos(tipAngle),rise=high+span*Math.sin(tipAngle);
    const a=[s*.071,.064,.176],b=[s*.071,.033,-.17];
    const front=[elbow,high,.154],back=[elbow,high-.056,-.23];
    face(c.wing,a,b,back);
    face(c.wing,a,back,front);
    face(c.tip,front,back,[tip,rise,swift?-.373:-.064]);
    if(!swift)for(let j=0;j<4;j++){
      const sweep=j*.092;
      face(c.tip,[elbow,high-.019,.13-sweep],[elbow,high-.047,-.035-sweep],
        [tip-s*.049*j,rise-.041*j,-.053-sweep]);
    }
    face(c.tip,[s*.019,0,-.186],[s*.114,.016,-.214],[s*.162,.015,swift?-.674:-.463]);
    face(c.wing,[s*.024,.012,-.209],[s*.132,.014,-.409],[0,.017,-.394]);
  }
}

function swallows(draw,t){
  // The first swallow follows the contour of the lantern street, the
  // second takes a shorter line and rides the updraft over the rooftops.
  for(const i of [0,1]){
    const a=t*tau/15+i*.64;
    const x=3.77+(5.08-.41*i)*Math.cos(a),z=-6.26+(2.16-.43*i)*Math.sin(a);
    const y=13.46+i*.58+.38*Math.sin(2*a);
    const turn=Math.atan2(-(5.08-.41*i)*Math.sin(a),(2.16-.43*i)*Math.cos(a));
    draw.place(x,y,z,turn,.24+.23*Math.cos(2*a),.64-i*.073);
    flight(draw,'swallow',t*15+i,.21+.74*smoothstep(Math.cos(3*a),-.5,.7));
  }
}

function kingfisher(draw,t){
  // Dip to the shallows and bank back through the open space beneath
  // the hanging bridge. The valley cable is above and south of this run.
  const a=t*tau/13.8;
  const z=-2.95+5.25*Math.sin(a);
  const x=-.342+.306*Math.cos(a)-.274*smoothstep(z,-.4,2.49);
  const y=4.46-1.08*Math.sin(2*a)+.18*Math.sin(3*a);
  draw.place(x,y,z,Math.atan2(-.306*Math.sin(a),5.25*Math.cos(a)),.51*Math.sin(a),.65,.166*Math.cos(2*a));
  flight(draw,'kingfisher',t*16.8,.87);
}

function kite(draw,t){
  const a=t*tau/26;
  draw.place(1.38+6.04*Math.cos(a),15.11+.56*Math.sin(a*2),4.12+4.15*Math.sin(a),
    Math.atan2(-6.04*Math.sin(a),4.15*Math.cos(a)),.27+.131*Math.sin(2*a),1.16);
  flight(draw,'kite',t*6.65,.032+.58*smoothstep(Math.cos(3*a),.68,1));
}

function butterfly(draw,t,x,y,z,paint,size){
  const p=1.251*t;
  const flap=.58+.708*Math.sin(t*16.31);
  draw.place(x+.396*Math.sin(p),y+.109*Math.sin(1.46*p)+.039*Math.cos(4*p),
    z+.164*Math.sin(2*p),Math.atan2(.396*Math.cos(p),.328*Math.cos(2*p)),.143*Math.sin(p),size);
  draw.ball(shell,0,0,0,.055,.052,.274);
  for(const s of sides){
    const point=(w,d,h=0)=>[s*w*Math.cos(flap),w*Math.sin(flap)+h,d];
    const root=point(.01,.055),base=point(.01,-.088);
    const leading=point(.281,.199,.03),tip=point(.37,.124,.01);
    const notch=point(.287,-.025,-.032),trail=point(.222,-.19);
    draw.face(shell,root,leading,tip);
    draw.face(shell,root,tip,notch);
    draw.face(shell,root,notch,base);
    draw.face(shell,base,notch,trail);
    const inner=point(.043,.024,.008);
    draw.face(paint,inner,point(.271,.161,.043),point(.304,.08,.019));
    draw.face(paint,inner,point(.304,.08,.019),point(.23,-.017,-.006));
    draw.face(paint,inner,point(.23,-.017,-.006),point(.172,-.141,.023));
    draw.face(sand,point(.285,.131,.049),point(.315,.095,.049),point(.268,.107,.045));
  }
}

// Bound in three short arcs along a seat, turn in place, sit upright
// and nibble. The tail flexes from the hips towards its tapered tip.
function squirrel(draw,t,x,y,z,yaw,length,size){
  const beat=t%16, half=beat%8;
  const step=Math.min(1,half/1.89)*3;
  const stride=step%1;
  const q=smoothstep(stride,0,1);
  const lift=Math.sin(Math.PI*q);
  const travel=((Math.floor(step)+q)/3-.5)*(beat>=8?-1:1);
  // Turn upright and away from the backrest so the tail stays over open space.
  const turn=smoothstep(half,6.18,7.52);
  const sit=smoothstep(half,2.07,2.73)*(1-smoothstep(half,7.52,7.99));
  const angle=yaw+(beat>=8?1-turn:turn)*Math.PI;
  const pivot=.094*Math.sin(turn*Math.PI);
  draw.place(x+length*travel*Math.sin(yaw)-pivot*Math.cos(yaw),y+.117*lift,
    z+length*travel*Math.cos(yaw)+pivot*Math.sin(yaw),angle,0,size);
  const {ball}=draw;
  const nut=0x975133,ginger=0xc87637,cream=0xffdb9c,black=0x271b1c;
  const bob=.011*Math.sin(8*t)*sit;
  ball(nut,0,.158+.062*sit,-.017,.256,.267,.43,-.174-.83*sit);
  ball(ginger,0,.173+.058*sit,.038,.231,.233,.37,-.174-.83*sit);
  ball(cream,0,.146+.061*sit,.083,.189,.186,.31,-.16-.79*sit);
  const hz=.205-.092*sit,hy=.238+.198*sit+bob;
  ball(ginger,0,hy,hz,.238,.224,.243);
  ball(cream,0,hy-.036,hz+.076,.175,.123,.166);
  ball(black,0,hy-.014,hz+.158,.051,.042,.038);
  for(const s of sides){
    ball(black,.094*s,hy+.01,hz+.073,.045,.052,.042);
    ball(0xffffff,.10*s,hy+.022,hz+.088,.012,.011,.01);
    ball(nut,.074*s,hy+.101,hz-.023,.076,.122,.052,-.18);
    ball(ginger,.074*s,hy+.113,hz-.008,.049,.074,.037,-.18);
    ball(nut,s*.092,.098,-.106+.066*sit,.123,.179,.169);
    ball(ginger,s*.089,.038,-.082+.082*sit-.092*lift,.089,.069,.16);
    ball(ginger,s*.083,.094+.196*sit+bob,.136+.041*lift,.074,.175,.088,-.23-.61*sit);
    ball(cream,s*.052,.038+.279*sit+bob,.146+.067*sit+.112*lift,.066,.067,.09);
  }
  if(sit>.16)ball(0xc78b45,0,.314+bob,.222,.099*sit,.123*sit,.094*sit);
  for(let i=0;i<10;i++){
    const u=i/9,twist=u*u*Math.sin(t*3.28-u*3.1);
    const depth=-.175-.22*Math.sin(u*2.83)-.065*u+.078*twist;
    const rise=.141+.496*u+.106*sit*u+.049*twist;
    const width=.106+.106*Math.sin(u*3.05);
    ball(i<4?nut:i>7?0xe59d59:ginger,.052*twist,rise,depth,width*.907,width,width*.98);
  }
}

function forestBird(draw,t){
  const a=t*tau/21;
  draw.place(-.87+4.75*Math.sin(a),12.8+.429*Math.cos(a),13.04+1.81*Math.cos(a),
    Math.atan2(4.75*Math.cos(a),-1.81*Math.sin(a)),-.28,.614);
  flight(draw,'tit',t*14.29,.57+.36*Math.sin(4*a));
}

export function createRidgeWildlife(){
  const group=new THREE.Group();
  group.name='ridge-wildlife';
  group.visible=false;
  const draw=drawing(group);
  let previous,previousTime,northBlooms;
  function update(seconds,focus,zoom,night,wet,still){
    if(night||wet||zoom<1.72){group.visible=false;return;}
    const site=habitats.find(g=>Math.hypot(g.x-focus.x,g.z-focus.z)<g.radius+13);
    group.visible=!!site;
    if(!site)return;
    const t=still?0:seconds;
    if(site===previous&&previousTime===t)return;
    const siteChanged=previous!==site;
    previous=site;
    previousTime=t;
    group.position.set(site.x,0,site.z);
    draw.start();
    switch(site.profile){
      case 'qixing':
        swallows(draw,t);
        butterfly(draw,t,7.64,8.14,-4.925,0xffae27,.524);
        break;
      case 'shamao':
        kingfisher(draw,t);
        butterfly(draw,t+2.19,2.78,7.42,6.126,0x6bbaf4,.583);
        break;
      case 'hehuan':
        kite(draw,t);
        butterfly(draw,t,2.29,8.80,8.865,0xfdd045,.544);
        butterfly(draw,t+1.43,4.37,10.17,8.55,0xff9645,.482);
        break;
      case 'tashan':
        forestBird(draw,t);
        squirrel(draw,t,5.486,signalDeck+.4125,11.38,0,.683,.794);
        break;
      default:
        squirrel(draw,t+3.35,-8.6,northHill.deck+.378,-15.036,Math.PI/2,1.18,.903);
        northBlooms??=terrainSampler(site)(-7.57,-9.63)+1.01;
        butterfly(draw,t+2.94,-7.57,northBlooms,-9.63,0xffbd32,.655);
    }
    draw.finish(siteChanged);
  }
  return {group,update};
}

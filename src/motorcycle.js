import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Local +Z is forward. Batch by moving assembly so each motorcycle costs
// three draw calls, independent of the number of spokes and frame members.
const material = new THREE.MeshStandardMaterial({roughness:.56,vertexColors:true});
// Only powered lenses use HDR vertex colors. Give them their own light
// at night without adding light sources, materials or meshes per rider.
material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    totalEmissiveRadiance += diffuseColor.rgb * smoothstep(1., 1.8, diffuseColor.r);
  `);
};
const rubber = '#202635', chrome = '#cbd3d0', graphite = '#384557', gold = '#df9c39';
const up = new THREE.Vector3(0,1,0);
const v = (x,y,z)=>new THREE.Vector3(x,y,z);
function assembly() {
  const parts = [], lenses = [];
  function add(geometry,point,color) {
    geometry.translate(...point);
    const tint = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3) tint.toArray(colors,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(geometry);
  }
  const oval = (x,y,z,w,h,d,c,tilt=0)=>add(new THREE.SphereGeometry(1,12,8).scale(w,h,d).rotateX(tilt),[x,y,z],c);
  function tube(a,b,r,c) {
    const delta = b.clone().sub(a);
    const shape = new THREE.CylinderGeometry(r,r,delta.length(),8);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()));
    add(shape,a.clone().lerp(b,.5),c);
  }
  function lamp(role,shape,...args) {
    const start = parts.reduce((n,g)=>n+g.attributes.position.count,0);
    shape(...args);
    lenses.push({role,start,count:parts.at(-1).attributes.position.count});
  }
  function indicator(side,x,y,z) {
    const lens = new THREE.SphereGeometry(1,8,5).scale(.031,.021,.026);
    lamp(side,add,lens,[x,y,z],'#9e5623');
  }
  function build() {
    const mesh = new THREE.Mesh(mergeGeometries(parts),material);
    mesh.castShadow = mesh.receiveShadow = true;
    if (lenses.some(lens=>typeof lens.role==='number')) {
      const color = mesh.geometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
      const off = new THREE.Color('#9e5623'), lit = new THREE.Color(4.2,1.45,.08);
      const white = new THREE.Color(2.1,1.97,1.51);
      const red = new THREE.Color(.72,.013,.007), stop = new THREE.Color(1.58,.004,.002);
      let active = 0, brake;
      mesh.userData.signal = (direction, braking=brake) => {
        if (active===direction && braking===brake) return;
        active = direction;
        brake = braking;
        color.clearUpdateRanges();
        for (const {role,start,count} of lenses) {
          if (brake===undefined && typeof role==='string') continue;
          const rgb = role==='head' ? white : role==='tail' ? (brake ? stop : red) :
            role===direction ? lit : off;
          for (let i=start; i<start+count; i++) color.setXYZ(i,rgb.r,rgb.g,rgb.b);
          color.addUpdateRange(start*3,count*3);
        }
        color.needsUpdate = true;
      };
    }
    return mesh;
  }
  return {add,oval,tube,indicator,lamp,build};
}

function wheel(sport,rear) {
  const {add,tube,build} = assembly();
  const tire = sport && rear ? .041 : .032;
  const rim = .16-2*tire;
  for(const [r,w,c] of [[.16-tire,tire,rubber],[rim,.011,sport?gold:chrome]]) {
    add(new THREE.TorusGeometry(r,w,8,24).rotateY(Math.PI/2),[0,0,0],c);
  }
  const count = sport?5:10;
  for(let i=0;i<count;i++) {
    const a=i*2*Math.PI/count;
    tube(v(0,0,0),v(0,rim*Math.cos(a),rim*Math.sin(a)),sport?.009:.005,graphite);
  }
  tube(v(-.044,0,0),v(.044,0,0),.027,chrome);
  tube(v(.021,0,0),v(.03,0,0),.058,'#879395');
  return build();
}

function vehicle(name,body,tires,radius) {
  const group = new THREE.Group();
  group.name = name;
  group.add(body,...tires);
  if (body.userData.signal) group.userData.signal = body.userData.signal;
  // Steer around local Y before rolling around the wheel's own X axle.
  const front = tires[1], wheelbase = front.position.z-tires[0].position.z;
  front.rotation.order = 'YXZ';
  group.userData.steer = curvature=>{
    front.rotation.y = THREE.MathUtils.clamp(Math.atan(wheelbase*curvature),-.42,.42);
  };
  group.userData.roll = distance=>{
    for(const tire of tires) tire.rotation.x += distance/radius;
  };
  return group;
}

// Rain capes and reflective stripes share the rider's vertex buffer.
function cape(oval,chest,shoulder) {
  oval(0,chest-.105,shoulder-.044,.153,.173,.113,'#ecac29',.19);
  oval(0,chest-.136,shoulder-.055,.158,.019,.12,'#fef4d9',.19);
  oval(0,chest-.245,shoulder-.071,.165,.063,.159,'#d88b20');
  oval(0,chest+.016,shoulder-.055,.132,.053,.088,'#f7c340');
}
function scooter(paint,jacket='#fbebca',parked,wet,touring) {
  if(wet)jacket='#f2ac27';
  const {oval,tube,indicator,lamp,build} = assembly();
  const tires = [wheel(false,true),wheel(false,false)];
  for (const side of [-1,1]) {
    const tire = tires[side===1?1:0];
    tire.position.set(0,.12,side*.263);
    tire.scale.setScalar(.75);
    tube(v(side*.055,.12,.263),v(side*.055,.49,.183),.015,chrome);
    if(!parked) {
      indicator(side,side*.097,.486,.238);
      indicator(side,side*.099,.268,-.33);
      tube(v(side*.068,.397,-.065),v(side*.082,.37,.091),.048,graphite);
      tube(v(side*.082,.37,.091),v(side*.082,.202,.073),.037,graphite);
      oval(side*.082,.195,.104,.038,.031,.079,rubber);
      tube(v(side*.093,.623,-.051),v(side*.133,.51,.039),.042,jacket);
      tube(v(side*.133,.51,.039),v(side*.137,.515,.183),.032,jacket);
      oval(side*.137,.515,.183,.034,.035,.04,rubber);
    }
    tube(v(side*.118,.515,.19),v(side*.17,.586,.216),.006,chrome);
    oval(side*.17,.59,.216,.029,.024,.018,graphite);
  }
  oval(0,.16,.025,.14,.032,.231,graphite);
  oval(0,.244,-.172,.143,.126,.219,paint);
  oval(0,.362,-.16,.128,.045,.188,'#64443c');
  oval(0,.335,.196,.146,.192,.057,paint,-.16);
  oval(0,.232,.263,.074,.041,.117,paint);
  oval(0,.501,.194,.12,.066,.076,paint);
  lamp('head',oval,0,.503,.257,.065,.041,.023,'#ffefbb');
  lamp('tail',oval,0,.259,-.38,.079,.036,.02,'#cf2c29');
  tube(v(-.153,.515,.183),v(.153,.515,.183),.013,graphite);
  if(!parked) {
    tube(v(0,.416,-.098),v(0,.625,-.051),.107,jacket);
    oval(0,.63,-.051,.122,.079,.088,jacket);
    oval(0,.769,-.039,.133,.137,.136,paint);
    oval(0,.771,.032,.126,.061,.092,'#1e384b');
    oval(0,.892,-.039,.034,.02,.081,jacket);
    if(wet)cape(oval,.623,-.051);
  }
  if(touring){
    // Luggage rack and colour-matched top case, inside the bay footprint.
    tube(v(0,.354,-.23),v(0,.407,-.328),.03,chrome);
    oval(0,.455,-.307,.134,.071,.10,graphite);
    oval(0,.49,-.307,.14,.053,.103,paint);
    oval(0,.469,-.398,.091,.016,.014,'#fff6c3');
  }
  return vehicle('速克達',build(),tires,.12);
}

export function makeMotorcycle(style,paint,outfit,parked=false,wet=false,touring=false) {
  if (style==='scooter') return scooter(paint,outfit,parked,wet,touring);
  const sport = style==='sport';

  const {oval,tube,indicator,lamp,build} = assembly();
  const axle = sport?.343:.365;
  const tires = [wheel(sport,true),wheel(sport,false)];
  const jacket = wet?'#f2ac27':outfit ?? (sport?'#213248':'#a65731');
  const tank = sport?.478:.454;
  const grip = sport?.525:.596;
  const shoulder = sport?.09:-.025;
  const chest = sport?.689:.735;
  const helmet = sport?.16:.018;
  for(const side of [-1,1]) {
    const x=side*.064;
    tires[side===1?1:0].position.set(0,.16,side*axle);
    tube(v(x,.16,-axle),v(x,.259,0),.021,graphite);
    tube(v(x,.16,-axle),v(x,.395,-.192),.016,gold);
    tube(v(x,.16,axle),v(x,grip,.22),.019,sport?gold:chrome);
    tube(v(x,.247,-.06),v(x,.46,.21),.018,paint);
    tube(v(x,.247,-.06),v(x,.406,-.225),.018,paint);
    if(!parked) {
      tube(v(side*.056,.402,-.351),v(side*.11,.398,-.366),.009,graphite);
      tube(v(side*.055,.443,.283),v(side*.115,.443,.309),.009,graphite);
      indicator(side,side*.115,.443,.31);
      indicator(side,side*.111,.398,-.366);
      // Bent legs straddle the tank, with boots resting on the foot pegs.
      const hip=v(side*.071,.455,-.122), knee=v(side*.137,.358,.056);
      tube(hip,knee,.047,'#36425b');
      tube(knee,v(side*.126,.231,-.082),.036,'#303b52');
      oval(side*.126,.221,-.053,.041,.033,.074,rubber);
      const elbow=v(side*.163,chest-.105,shoulder+.041);
      tube(v(side*.085,chest,shoulder),elbow,.046,jacket);
      tube(elbow,v(side*.158,grip,.215),.036,jacket);
      oval(side*.158,grip,.215,.037,.035,.04,rubber);
    }
    tube(v(side*.135,grip,.224),v(side*.193,grip+.088,.25),.007,graphite);
    oval(side*.193,grip+.088,.25,.036,.021,.015,chrome);
  }
  tube(v(-.18,grip,.217),v(.18,grip,.217),.014,graphite);
  oval(0,.311,.045,.111,.102,.112,graphite);
  for(let i=0;i<4;i++) oval(0,.27+i*.031,.047,.116,.011,.099,chrome);
  tube(v(.081,.255,.14),v(.104,.163,.05),.018,chrome);
  tube(v(.104,.163,.05),v(.104,.178,-.15),.018,chrome);
  tube(v(.104,.178,-.15),v(.109,sport?.27:.201,-.417),.037,sport?graphite:chrome);
  oval(0,tank,.084,.127,.095,.172,paint,-.14);
  oval(0,tank+.077,.09,.035,.021,.107,'#fff1c9',-.14);
  oval(0,.419,-.184,.112,.046,.188,sport?rubber:'#733e2b',.09);
  oval(0,.39,-.306,.101,.049,.113,paint,.17);
  lamp('tail',oval,0,.402,-.412,.068,.026,.017,'#ff3531');
  oval(0,.321,axle,.077,.023,.125,paint);
  if(sport) {
    oval(0,.47,.263,.127,.09,.116,paint);
    oval(0,.56,.267,.096,.087,.037,'#334b62',-.45);
    for(const side of [-1,1]) lamp('head',oval,.056*side,.477,.36,.043,.019,.016,'#fff4c4');
  } else {
    tube(v(0,.485,.237),v(0,.485,.348),.083,chrome);
    lamp('head',tube,v(0,.485,.348),v(0,.485,.357),.069,'#fff0af');
  }
  if(!parked) {
    tube(v(0,.463,-.128),v(0,chest,shoulder),.105,jacket);
    oval(0,chest,shoulder,.126,.081,.09,jacket);
    if(wet)cape(oval,chest,shoulder);
    oval(0,chest+.13,helmet,.134,.141,.142,sport?paint:'#fff1c9');
    oval(0,chest+.15,helmet+.067,.128,.066,.099,'#172e42');
    oval(0,chest+.246,helmet,.036,.028,.087,sport?'#fff1c9':paint);
  }
  if(touring)for(const sign of [-1,1]){
    // Matching panniers on sport bikes, strapped leather bags on classics.
    const x=sign*.114, finish=sport?paint:'#985235';
    oval(x,.343,-.285,.067,.084,.118,finish);
    oval(x,.384,-.287,.068,.049,.118,sport?graphite:'#6a3b2d');
    tube(v(x,.418,-.283),v(1.56*x,.37,-.283),.012,sport?chrome:gold);
  }
  return vehicle(sport?'運動檔車':'復古檔車',build(),tires,.16);
}

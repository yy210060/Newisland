import { forestAlignment } from './forest-alignment.js';
import * as THREE from 'three';
import { random, shore } from './terrain.js';
import { mineral } from './land-materials.js';
import { cloudDrift } from './weather-light.js';
import { streetSun } from './atmosphere.js';

const zones = {
  qixing: {limit:156, pine:.22, cover:['#326749','#64853f','#779550','#407257'], rock:['#85816c','#a59783','#635e56']},
  shamao: {limit:173, pine:.16, cover:['#256557','#406f39','#567d45','#77a257'], rock:['#6d796c','#7c8279','#595e57']},
  hehuan: {limit:117, pine:.89, cover:['#76934d','#8b9b50','#a4a650','#929145'], rock:['#918878','#aa9d85','#79766d']},
  tashan: {limit:178, pine:.88, cover:['#214d46','#36715b','#547944','#275c4b'], rock:['#81705c','#a38b72','#695e55']}
};

// Follow a contour with fractured shelves. Each long block and its
// thinner cap have one foot in the slope, even on steep coastal bluffs.
function weatheredBanks(kit,island,at,taken,clearings,zone) {
  const rng=random(island.seed+311), max=island.profile==='hehuan'?12:8;
  let banks=0;
  for(let i=0;i<67 && banks<max;i++){
    const a=i*2.39996+island.seed, r=shore(a,island.radius,island.seed)*(.693+rng()*.161);
    const x=Math.cos(a)*r,z=Math.sin(a)*r*island.along;
    const dx=at(x+.36,z)-at(x-.36,z),dz=at(x,z+.36)-at(x,z-.36);
    const grade=Math.hypot(dx,dz)/.72;
    if(grade<.83)continue;
    const yaw=Math.atan2(dx,dz), c=Math.cos(yaw),s=Math.sin(yaw);
    const length=1.8+rng()*1.24;
    let placed=0;
    for(const j of [0,-1,1,-2,2]){
      const scale=1-.16*Math.abs(j), across=j*length*.566,down=length*.064*j*j;
      const px=x+c*across-s*down,pz=z-s*across-c*down,y=at(px,pz);
      const w=length*scale,h=w*Math.min(.65,.29+grade*.148),radius=w*.61;
      if(y<1.42||!Number.isFinite(y)||clearings.some(({local,size})=>
        Math.abs(px-local[0])<size[0]*.5+radius&&Math.abs(pz-local[1])<size[1]*.5+radius))continue;
      if(taken.some(p=>(px-p.x)**2+(pz-p.z)**2<(.58*(radius+p.radius))**2))continue;
      const theta=yaw+.15*j;
      kit.part('ridgeStone',px,y-h*.078,pz,w,h,w*.64,zone.rock[2],theta,-.08,'concrete');
      if(!j)kit.part('ridgeStone',px,y+h*.226,pz,.91*w,h*.38,w*.56,zone.rock[1],theta+.07,-.06,'concrete');
      taken.push({x:px,z:pz,radius:radius*.71});
      placed++;
    }
    if(placed)banks++;
  }
}

// Staggered belts above and below the cut. Keep the open sightline at
// the platform and stay clear of all trail and carriage reservations.
function railGroves(kit,at,taken,clearings,zone) {
  const rng=random(3118);
  const p=new THREE.Vector3(), d=p.clone();
  for(let i=0,placed=0;i<667 && placed<84;i++){
    const t=((i*61)%667)/667;
    forestAlignment.getPointAt(t,p);
    if(p.z>8.1&&p.x>-8.4&&p.x<7.4)continue;
    forestAlignment.getTangentAt(t,d).setY(0).normalize();
    const side=(i%2 ? 1:-1)*(2.04+2.61*rng());
    const x=p.x+side*d.z,z=p.z-side*d.x,y=at(x,z);
    const w=.89+.74*rng(), radius=.615*w;
    if(y<1.66||Math.abs(y-p.y)>4.19||!Number.isFinite(y))continue;
    if(clearings.some(({local,size})=>Math.abs(x-local[0])<size[0]*.5+radius&&Math.abs(z-local[1])<size[1]*.5+radius))continue;
    if(taken.some(o=>(x-o.x)**2+(z-o.z)**2<(.76*(o.radius+radius))**2))continue;
    const axis=rng()*6.28, height=w*(2.84+2.02*rng());
    taken.push({x,z,radius}); placed++;
    kit.part('cedarBase',x,y,z,w,height,w,'#744d38',axis);
    kit.part('pine',x,y+height*.636,z,w,height*.79,w,zone.cover[i%4],axis,0,'foliage');
  }
}

// Grove spacing follows each flank instead of a uniform field of trees.
// Reserve the entire radius of every crown against paths and rail clearings.
export function alpineGrowth(kit,island,clearings,at) {
  const zone=zones[island.profile], rng=random(island.seed+4932);
  const pick=items=>items[Math.floor(rng()*items.length)];
  const high=island.profile==='hehuan', cedar=island.profile==='tashan';
  const taken=[];
  for (let group=0;group<128 && taken.length<zone.limit;group++) {
    const a=rng()*Math.PI*2, radius=shore(a,island.radius,island.seed)*(.18+.66*rng());
    const u=Math.cos(a)*radius,v=Math.sin(a)*radius*island.along;
    const cliff=group%4===0;
    const heading=rng()*Math.PI;
    for (let j=0;j<6 && taken.length<zone.limit;j++) {
      const x=u+(j-2)*Math.cos(heading)*1.23+(rng()-.5)*1.65;
      const z=v+(j-2)*Math.sin(heading)*1.23+(rng()-.5)*1.65;
      const edge=shore(Math.atan2(z/island.along,x),island.radius,island.seed);
      if (Math.hypot(x,z/island.along)>edge*.85) continue;
      const y=at(x,z), dx=at(x+.24,z)-at(x-.24,z), dz=at(x,z+.24)-at(x,z-.24);
      const grade=Math.hypot(dx,dz)/.48, altitude=(y-island.height)/island.peak;
      const outcrop=grade>1.35 || cliff && grade>.31;
      const dwarf=high && altitude>.19 || altitude>.90 || j===5;
      const width=outcrop ? 1.25+rng()*1.76 : dwarf ? .65+rng()*.80 : .78+rng()*.89;
      const radius=width*.61;
      if (!Number.isFinite(y+grade) || clearings.some(({local,size}) =>
        Math.abs(x-local[0])<size[0]/2+radius && Math.abs(z-local[1])<size[1]/2+radius)) continue;
      if (taken.some(p=>(x-p.x)**2+(z-p.z)**2<(.68*(radius+p.radius))**2)) continue;
      taken.push({x,z,radius});
      if (outcrop) {
        const tilt=Math.atan2(dx,dz), h=width*Math.min(.67,.24+grade*.21);
        kit.part('ridgeStone',x,y-h*.09,z,width,h,width*.63,pick(zone.rock),tilt,-.14,'concrete');
        kit.part('ridgeStone',x+.07*width*Math.sin(tilt),y+h*.234,z+.07*width*Math.cos(tilt),width*.78,h*.43,width*.52,pick(zone.rock),tilt+.11,-.08,'concrete');
      } else if (dwarf) {
        if (high) {
          const tone=pick(zone.cover);
          kit.part('bamboo',x,y+.14,z,width,.52*width,width*.91,tone,a,0,'foliage');
          // Spread two shorter clumps inside the same reserved radius.
          for(const side of [-1,1]){
            const px=x+width*.263*side*Math.cos(a),pz=z+width*.263*side*Math.sin(a);
            kit.part('bamboo',px,at(px,pz)+.093,pz,.618*width,.421*width,.56*width,tone,a+side*1.09,0,'foliage');
          }
        }
        else kit.part('crown',x,y+.094,z,width,width*.63,width*.77,pick(zone.cover),a,0,'foliage');
      } else {
        const pine=rng()<zone.pine;
        const h=width*(pine ? (cedar ? 2.76 : 2.03) : 1.46);
        kit.part(cedar&&pine?'cedarBase':'trunk',x,y,z,width,h,width,'#674736',a);
        const canopy=pick(zone.cover), turn=a+.16+.61*rng();
        if (pine) {
          kit.part('pine',x,y+h*.645,z,width,h*.83,width,canopy,turn,0,'foliage');
        } else {
          kit.part('crown',x,y+h*.692,z,width,h*.786,width*.93,canopy,turn,0,'foliage');
        }
      }
    }
  }
  if(cedar)railGroves(kit,at,taken,clearings,zone);

  weatheredBanks(kit,island,at,taken,clearings,zone);
}

// A low bank of mist, cut by the actual ridge silhouette. Reuse the cloud
// motion and daylight uniforms, including their reduced-motion state.
export function ridgeMist(island) {
  const x=island.profile==='shamao' ? -2 : 0;
  const z=island.profile==='qixing' ? 9 : -5;
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:`
      varying vec2 st,local;
      void main(){
        st=uv*2.-1.;
        vec4 world=modelMatrix*vec4(position,1.);
        local=world.xz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    uniforms:{mineral,cloudDrift,streetSun},
    fragmentShader:`
      varying vec2 st,local;
      uniform vec4 cloudDrift,streetSun;
      uniform sampler2D mineral;
      void main(){
        vec2 p=(local-cloudDrift.xy*.49)*.028;
        float vapour=texture2D(mineral,p).r*.72+texture2D(mineral,p*2.27).r*.28;
        float envelope=1.-smoothstep(.22,1.,length(st));
        vec3 hue=mix(vec3(.72,.83,.80),vec3(.15,.24,.34),streetSun.w);
        gl_FragColor=vec4(hue,envelope*smoothstep(.26,.74,vapour)*(.29+cloudDrift.w));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(island.radius*1.79,island.radius*.72),material);
  veil.rotation.x=-Math.PI/2;
  veil.position.set(x,island.height+island.peak*.69,z);
  veil.name='山腰雲霧';
  veil.raycast=()=>{};
  return veil;
}

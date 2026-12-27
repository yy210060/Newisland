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
        const tilt=Math.atan2(dx,dz), h=width*Math.min(.82,.26+grade*.35);
        kit.part('ridgeStone',x,y-h*.045,z,width,h,width*.72,pick(zone.rock),tilt,-.14,'stone');
        kit.part('ridgeStone',x+.11*width*Math.sin(tilt),y+h*.265,z+.11*width*Math.cos(tilt),width*.78,h*.45,width*.60,pick(zone.rock),tilt+.16,-.08,'stone');
      } else if (dwarf) {
        kit.part('canopy',x,y+.07,z,width,width*.57,width*.73,pick(zone.cover),a,0,'foliage');
      } else {
        const pine=rng()<zone.pine;
        const h=width*(pine ? (cedar ? 2.43 : 1.83) : 1.35);
        kit.part('column',x,y+h*.19,z,.094*width,h*.78,.094*width,'#634e39');
        if (pine) {
          kit.part('pine',x,y+h*.54,z,width,h*.77,width,pick(zone.cover),a,0,'foliage');
          kit.part('pine',x,y+h*.76,z,width*.73,h*.64,width*.73,pick(zone.cover),a+.61,0,'foliage');
        } else {
          kit.part('canopy',x,y+h*.60,z,width,h*.62,width*.83,pick(zone.cover),a,0,'foliage');
          kit.part('canopy',x+width*.11,y+h*.82,z-.13,width*.83,h*.54,width*.72,pick(zone.cover),a+.36,0,'foliage');
        }
      }
    }
  }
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

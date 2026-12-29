import * as THREE from 'three';
import { winterMist } from './winter-mist.js';
import { treeMeshes } from './land-trees.js';
import { taiwanSeason } from './land-seasons.js';
import { memorialId } from './memorial.js';
import { materialFor } from './materials.js';
import { downwind, windStrength, gustClock, gustAt, gustFrequency } from './wind.js';

const smooth = THREE.MathUtils.smoothstep;
const fraction = n => n-Math.floor(n);
const sakura=['#ffd8e2','#f6a9bd','#fbe3df','#e988aa'].map(n=>new THREE.Color(n));
const palette = ['#c25b32','#e6a33e','#c27729','#d3522a'].map(n=>new THREE.Color(n));

// A stronger squall feeds the shallow drains for up to 75 seconds longer.
// Light rain keeps the original 102 s pooling / 120 s drying cycle.
export function runoffDelay(mm){
  return 75000*smooth(mm??0,1,8);
}

// Only the shallow-water pass uses this. The shelf itself masks both edges,
// keeping the horizon, land and the memorial coast free of the moving band.
export const littoralMist = `
  if (mist>.01 && closeWater>.01) {
    float strand = smoothstep(.10,.40,bedProfile.x)*(1.-smoothstep(.54,.95,bedProfile.x));
    float openSea = smoothstep(quietCoast.z,quietCoast.z+2.,distance(p,quietCoast.xy));
    float roll = sin(dot(p,across)*.38+.69*drift + dot(p,wind)*.092 - .126*time*windForce);
    float driftMask = smoothstep(-.7,.86,roll + sin(dot(warped,wind)*.37-time*.086)*.43);
    float wisps = strand*openSea*mist*closeWater*(.042+.152*driftMask);
    color = mix(color,skyline,wisps);
  }
`;

// Capture the world-space tops of flat roofs and the actual leafy crowns
// once, on the first street-level visit in rain or autumn. No raycasts or
// frame-by-frame traversal. Pine, bamboo, pitched roofs and the memorial
// are deliberately excluded.
export function weatherSites(landmarks){
  const roofs=[],trees=[],local=new THREE.Matrix4(),world=new THREE.Matrix4();
  const roofMaterial=materialFor('roof');
  for(const district of landmarks.children){
    const id=district.userData.area;
    if(!id||id===memorialId)continue;
    district.traverse(batch=>{
      if(!batch.isInstancedMesh)return;
      const crown=batch.geometry===treeMeshes.crown;
      if(!crown && !(batch.geometry.type==='BoxGeometry' && batch.material===roofMaterial))return;
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,local);
        const m=world.multiplyMatrices(batch.matrixWorld,local).elements;
        const x=m[12],y=m[13],z=m[14],h=m[5];
        if(crown){
          // Same local planting seed as the crown shader, independent of
          // the district transformation or the camera's current location.
          const site=local.elements;
          const species=fraction(site[12]*.372+site[14]*.745);
          const blossom=species>.65||Math.abs(species-.29)<.057;
          if(h>.61)trees.push({id,x,y,z,h,blossom,w:Math.hypot(m[0],m[2]),phase:x*1.321+z*.783});
        }else if(m[0]>1.12 && m[10]>.82 && h>.069 && h<.51 &&
          Math.abs(m[2])+Math.abs(m[4])+Math.abs(m[6])<.001){
          roofs.push({id,x,y:y+h/2+.011,z,w:m[0]-.49,d:m[10]-.49,phase:x*.84+z*.37});
        }
      }
    });
  }
  return {roofs,trees};
}

function particles(group,name,geometry,material,limit){
  const mesh=new THREE.InstancedMesh(geometry,material,limit);
  mesh.name=name;
  mesh.frustumCulled=mesh.visible=false;
  mesh.count=0;
  mesh.raycast=()=>{};
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}

function foliage(group){
  // A pleat down the midrib catches light on alternating sides as it falls.
  const leaf=new THREE.BufferGeometry();
  leaf.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,-.59, -.27,.13,-.12, -.22,.098,.16, 0,.044,.52,
    .21,.063,.22, .255,.15,-.119, 0,-.025,.026
  ],3));
  leaf.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
  leaf.computeVertexNormals();
  return particles(group,'autumn-leaves',leaf,
    new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),36);
}

function blossoms(group){
  // A split tip and a curled edge distinguish a cherry petal from a leaf.
  const petal=new THREE.BufferGeometry();
  petal.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,-.55, -.28,.083,-.16, -.36,.143,.178, -.18,.064,.409,
    0,.032,.31, .18,.059,.412, .36,.09,.183, .29,.04,-.15, 0,-.079,0
  ],3));
  petal.setIndex([0,1,8,1,2,8,2,3,8,3,4,8,4,5,8,5,6,8,6,7,8,7,0,8]);
  petal.computeVertexNormals();
  return particles(group,'spring-petals',petal,new THREE.MeshLambertMaterial({
    side:THREE.DoubleSide,emissive:'#28121f'
  }),36);
}

function roofRings(group){
  const ring=new THREE.RingGeometry(.809,1,16).rotateX(-Math.PI/2);
  const material=new THREE.MeshBasicMaterial({
    color:'#c7e8ff',transparent:true,depthWrite:false,opacity:.54,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  // Fade the rim into the roof rather than darkening the wet surface.
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.a*=vColor.r;');
  };
  return particles(group,'rain-on-roofs',ring,material,72);
}

export function districtWeather(group,landmarks){
  let sites,rings,leaves,petals,season,haze,shower=0,wind=0;
  const mist=winterMist(group);
  const direction=new THREE.Vector2(),stamp=new THREE.Object3D();
  function drops(time,focus,compact){
    let n=0;
    for(const {x,y,z,w,d,phase} of sites.roofs){
      const dist=(x-focus.x)**2+(z-focus.z)**2;
      if(dist>26**2)continue;
      const count=Math.min(compact?8:23,Math.ceil((2+.78*w*d)*shower*(compact ? .52 : 1)));
      const fade=1-smooth(dist,16**2,26**2);
      for(let i=0;i<count;i++){
        const age=time*(1.15+(i%3)*.21)+phase+i*.618;
        const u=fraction(age);
        if(u>.83)continue;
        const seed=Math.floor(age)*.417+i*.736+phase;
        const radius=.239*u;
        stamp.position.set(x+w*(fraction(seed)-.5),y,z+d*(fraction(seed*1.723)-.5));
        stamp.scale.set(radius,1,radius);
        stamp.rotation.set(0,0,0);
        stamp.updateMatrix();
        rings.setMatrixAt(n,stamp.matrix);
        rings.setColorAt(n,stampColor.setScalar(fade*(1-smooth(u,.41,.83))));
        if(++n===(compact?22:72))return n;
      }
    }
    return n;
  }
  function falling(mesh,time,focus,compact,spring){
    let n=0;
    for(const {x,y,z,h,w,phase,blossom} of sites.trees){
      if(spring&&!blossom)continue;
      const dist=(x-focus.x)**2+(z-focus.z)**2;
      if(dist>22**2)continue;
      const gust=gustAt((direction.x*x+direction.y*z)*gustFrequency-gustClock(time,wind));
      const fade=1-smooth(dist,13**2,22**2);
      const count=spring?(compact?4:8):(compact?2:4);
      for(let i=0;i<count;i++){
        // One local shedding period keeps siblings staggered even after a long session.
        const t=fraction(time*(.133+.031*fraction(phase))+phase+i/count);
        const a=phase+i*1.73+t*7;
        const travel=.27+.47*w+t*wind*(.72+.23*gust);
        const side=.34*Math.sin(a)+.153*Math.sin(a*2.3)+.27*w*Math.cos(i*2.19+phase);
        const size=(spring ? .147 : .215)*fade*smooth(t,0,.114)*(1-smooth(t,.71,.96));
        stamp.position.set(x+direction.x*travel-direction.y*side,
          y+h*(.094-.91*t)+.094*Math.cos(a*1.61),z+direction.y*travel+direction.x*side);
        stamp.rotation.set(.7*Math.sin(a*1.4),a,.94*Math.cos(a*2.7));
        stamp.scale.setScalar(size);
        stamp.updateMatrix();
        mesh.setMatrixAt(n,stamp.matrix);
        mesh.setColorAt(n,spring?sakura[i%4]:palette[i]);
        if(++n===(compact?12:36))return n;
      }
    }
    return n;
  }
  const stampColor=new THREE.Color();
  function upload(mesh,n){
    mesh.count=n;
    mesh.visible=n>0;
    if(!n)return;
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
  }
  return {
    sky(now,air,data){
      season=air.season??taiwanSeason(now);
      haze=season==='winter'?air:null;
      shower=air.wet ? .45+.55*smooth(data?.rain??0,.1,5) : 0;
      downwind(data,direction);
      wind=windStrength(data);
    },
    frame(seconds,still,close,focus,compact=false){
      if(rings)rings.visible=false;
      if(leaves)leaves.visible=false;
      if(petals)petals.visible=false;
      mist(seconds,focus,compact,close&&!still?haze:null);
      const spring=season==='spring',autumn=season==='autumn';
      if(!close||still||!landmarks||(!spring&&!autumn&&!shower))return;
      sites??=weatherSites(landmarks);
      if(shower){
        rings??=roofRings(group);
        upload(rings,drops(seconds,focus,compact));
      }
      if(autumn){
        leaves??=foliage(group);
        upload(leaves,falling(leaves,seconds,focus,compact,false));
      }else if(spring){
        petals??=blossoms(group);
        upload(petals,falling(petals,seconds,focus,compact,true));
      }
    }
  };
}

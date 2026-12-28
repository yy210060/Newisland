import * as THREE from 'three';
import { treeMeshes } from './land-trees.js';
import { taiwanSeason } from './land-seasons.js';
import { memorialId } from './memorial.js';
import { materialFor } from './materials.js';
import { downwind, windStrength, gustClock, gustAt, gustFrequency } from './wind.js';

const smooth = THREE.MathUtils.smoothstep;
const fraction = n => n-Math.floor(n);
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
          if(h>.61)trees.push({id,x,y,z,h,w:Math.hypot(m[0],m[2]),phase:x*1.321+z*.783});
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
  let sites,rings,leaves,autumn=false,shower=0,wind=0;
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
  function falling(time,focus,compact){
    let n=0;
    for(const {x,y,z,h,w,phase} of sites.trees){
      const dist=(x-focus.x)**2+(z-focus.z)**2;
      if(dist>22**2)continue;
      const gust=gustAt((direction.x*x+direction.y*z)*gustFrequency-gustClock(time,wind));
      const fade=1-smooth(dist,13**2,22**2);
      for(let i=0;i<(compact?2:4);i++){
        // One local shedding period keeps siblings staggered even after a long session.
        const t=fraction(time*(.133+.031*fraction(phase))+phase+i*(compact ? .5 : .25));
        const a=phase+i*1.73+t*7;
        const travel=.27+.47*w+t*wind*(.72+.23*gust);
        const side=.34*Math.sin(a)+.153*Math.sin(a*2.3)+.27*w*Math.cos(i*2.19+phase);
        const size=.215*fade*smooth(t,0,.114)*(1-smooth(t,.71,.96));
        stamp.position.set(x+direction.x*travel-direction.y*side,
          y+h*(.094-.91*t)+.094*Math.cos(a*1.61),z+direction.y*travel+direction.x*side);
        stamp.rotation.set(.7*Math.sin(a*1.4),a,.94*Math.cos(a*2.7));
        stamp.scale.setScalar(size);
        stamp.updateMatrix();
        leaves.setMatrixAt(n,stamp.matrix);
        leaves.setColorAt(n,palette[i]);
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
      autumn=taiwanSeason(now)==='autumn';
      shower=air.wet ? .45+.55*smooth(data?.rain??0,.1,5) : 0;
      downwind(data,direction);
      wind=windStrength(data);
    },
    frame(seconds,still,close,focus,compact=false){
      if(rings)rings.visible=false;
      if(leaves)leaves.visible=false;
      if(!close||still||!landmarks||(!autumn&&!shower))return;
      sites??=weatherSites(landmarks);
      if(shower){
        rings??=roofRings(group);
        upload(rings,drops(seconds,focus,compact));
      }
      if(autumn){
        leaves??=foliage(group);
        upload(leaves,falling(seconds,focus,compact));
      }
    }
  };
}

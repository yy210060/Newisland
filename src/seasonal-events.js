import { t } from './language.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundById } from './islands.js';
import { placesById } from './places.js';
import { campusFootprint, schoolShell } from './entrances.js';
import { levelFor } from './terraces.js';
import { elevation } from './terrain.js';
import { viewingSeason } from './land-seasons.js';
import { cloudDrift } from './weather-light.js';
import { flowerBeds } from './pocket-details.js';

const taipei = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',year:'numeric'});
const gold = '#ffb833', red = '#eb493b', ink = '#55393a', cream = '#fff2d2', teal = '#17b6ae';
const up = new THREE.Vector3(0,1,0);

// All supports grow out of an existing planter, board rack or awning.
// Bake the details only when the exhibit changes, with no per-frame updates.
function display(group) {
  const pieces = [];
  function add(shape,x,y,z,paint) {
    const tint = new THREE.Color(paint);
    const colors = new Float32Array(3*shape.attributes.position.count);
    for (let i=0;i<colors.length;i+=3) tint.toArray(colors,i);
    shape.setAttribute('color',new THREE.BufferAttribute(colors,3));
    pieces.push(shape.translate(x,y,z));
  }
  function line(a,b,r,paint=ink) {
    const dir = new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a));
    const tube = new THREE.CylinderGeometry(r,r,dir.length(),6);
    tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,dir.normalize()));
    add(tube,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,paint);
  }
  const bead = (x,y,z,w,h,d,c) => add(new THREE.SphereGeometry(.5,8,5).scale(w,h,d),x,y,z,c);
  function finish() {
    const mesh = new THREE.Mesh(mergeGeometries(pieces),new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.76,side:THREE.DoubleSide
    }));
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh.material;
  }
  return {add,line,bead,group,finish};
}

function spring({line,add,bead},island) {
  const [,x,z,s] = flowerBeds(island).find(([kind]) => kind==='roses');
  const y = elevation(x,z,island);
  const fork = [x-.07,y+1.26,z-.12];
  line([x,y+.4*s,z-.14],fork,.064);
  for (let i=-2;i<=2;i++) {
    const tip = [x+.30*i,y+2.12-.26*Math.abs(i),z+.19*Math.sin(2*i)];
    line(fork,tip,.035);
    for (let j=0;j<3;j++) {
      const u = tip[0]+.14*Math.cos(2.13*j), v = tip[1]+.15*Math.sin(2.13*j);
      const w = tip[2]+.13*Math.cos(1.25*j);
      line(tip,[u,v,w],.019);
      for (let k=0;k<5;k++) {
        const a=k*Math.PI*.4 + i+j;
        const petal=new THREE.SphereGeometry(.5,6,3).scale(.22,.153,.108).rotateZ(a).rotateX(-.78);
        const offset=.083*Math.sin(a);
        add(petal,u+.117*Math.cos(a),v+offset,w-offset,['#ff7997','#ffdae6','#ffa3bf'][(i+j+3)%3]);
      }
      bead(u,v+.043,w+.043,.108,.106,.11,gold);
    }
  }
}

function summer({line,add},island) {
  // The two cords start at opposite ends of the surfboard rack.
  const y = elevation(3.15,.35,island);
  for (const q of [-1,1]) {
    const x = 4.35+1.27*q, h = y+4.6+.58*q, z = 2.18+.37*q;
    line([3.15+q*.77*.7,y+1.1*.7,.35-.21*.7],[x,h,z],.012,cream);
    const kite = [[0,.51,-.42],[.62,0,0],[0,-.66,.63],[-.62,0,0]];
    for (let j=0;j<4;j++) {
      const panel = new THREE.BufferGeometry();
      panel.setAttribute('position',new THREE.Float32BufferAttribute([0,.12,.15,...kite[j],...kite[(j+1)%4]],3));
      panel.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,1,1,1],2));
      panel.setIndex([0,1,2]);
      panel.computeVertexNormals();
      add(panel,x,h,z,[red,cream,teal,gold][(j+q+1)%4]);
    }
    let tail = [x,h-.66,z+.63];
    for (let i=1;i<=7;i++) {
      const step = [x+.21*Math.sin(.91*i),h-.66-.08*i,z+.63+.16*i];
      line(tail,step,.028,i%2 ? gold : red);
      tail = step;
    }
  }
}

function garland({line,bead},winter) {
  const place = placesById.get(winter ? 'school' : 'market');
  const [x,z,w,d] = winter ? schoolShell(place) : [...place.local,...place.size];
  const front = z + (winter ? d/2+1.04 : d*.48);
  const base = winter ? 4+levelFor(place.id) : 3.32;
  const hook = t => [x+t*w*.45,base+1.18+.42*t*t,front];
  let last = hook(-1);
  for (const q of [-1,1]) line([hook(q)[0],base,front],hook(q),.039);
  for (let i=-4;i<=5;i++) {
    const cord = hook(i/5), [u,y,v] = cord;
    line(last,cord,.017);
    last=cord;
    if (i===5) break;
    line(cord,[u,y-.56,v],.018,gold);
    if (winter) {
      bead(u,y-.34,v,.46,.48,.45,i%2 ? '#ff9953' : red);
      for (const gap of [.115,.562]) bead(u,y-gap,v,.21,.09,.21,gold);
      line([u,y-.56,v],[u,y-.72,v],.032,red);
    } else {
      for (const q of [-1,1]) bead(u+q*.108,y-.24,v,.31,.12,.20,'#79a94c');
      for (let j=-1;j<=1;j++) bead(u+.12*j,y-.4,v,.29,.34,.39,i%2 ? '#ef7828' : gold);
    }
  }
}

function rightsDay({group,line}) {
  const [x,z,,depth] = campusFootprint;
  const base = 3.6+levelFor('campus'), front = z+depth/2+1.05;
  for (const q of [-1,1]) line([x+q*1.69,base,front],[x+q*1.69,base+1.20,front],.035);
  const material = new THREE.MeshBasicMaterial({color:cream,toneMapped:false});
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width=1024; canvas.height=288;
    const g = canvas.getContext('2d');
    g.fillStyle=cream; g.fillRect(0,0,1024,288);
    g.fillStyle='#123956'; g.fillRect(0,0,1024,162);
    g.textAlign='center'; g.textBaseline='middle';
    g.font='bold 96px "Noto Sans TC",sans-serif'; g.fillStyle='#ffffff';
    g.fillText(t('12.10　世界人權日'),512,80,972);
    g.font='bold 64px "Noto Sans TC",sans-serif'; g.fillStyle='#123956';
    g.fillText(t('每個人都有平等的尊嚴與權利'),512,225,972);
    material.color.set('#ffffff');
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.42,.96),material);
  sign.position.set(x,base+.64,front+.08);
  sign.rotation.x=-.30;
  sign.raycast = () => {};
  group.add(sign);
}

const exhibits = {
  spring:['soochow','春季花展',spring],
  summer:['beach-island','夏日風箏',summer],
  autumn:['mall-island','秋收市集',art=>garland(art,false)],
  winter:['learning-island','冬季燈節',art=>garland(art,true)],
  rights:['soochow','世界人權日｜每個人都有平等的尊嚴與權利',rightsDay]
};

export function createSeasonalEvents() {
  const group = new THREE.Group();
  let active,finish;
  function update(now,night,choice) {
    const date = taipei.formatToParts(now);
    const m = +date.find(p=>p.type==='month').value, d = +date.find(p=>p.type==='day').value;
    const key=m===12&&d===10?'rights':viewingSeason(now,choice);
    if (active!==key) {
      for (const mesh of group.children) {
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
      group.clear();
      const [id,title,build] = exhibits[key], island = groundById.get(id);
      group.position.set(island.x,0,island.z);
      group.name=title;
      group.userData.area=id;
      const art=display(group);
      build(art,island);
      finish=art.finish();
      if(key==='summer'){
        // Keep the strings anchored to the rack and each tail attached.
        // Reuse the cloud wind clock, which freezes with reduced motion.
        finish.customProgramCacheKey=()=> 'summer-kites';
        finish.onBeforeCompile=shader=>{
          shader.uniforms.cloudDrift=cloudDrift;
          shader.vertexShader='uniform vec4 cloudDrift;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float lift=smoothstep(2.43,6.2,position.y);
            float gust=dot(cloudDrift.xy,vec2(.97,.68))+position.x*.41;
            transformed.xz+=lift*vec2(.25*sin(gust),.118*cos(1.5*gust));
            transformed.y+=.121*lift*sin(gust*.61);
          `);
        };
      }
      active=key;
    }
    if (active==='winter') finish.color.setScalar(night ? 3.8 : 1);
  }
  return {group,update};
}

import * as THREE from 'three';
import { stations } from './rail-data.js';

// A teaching cutaway with a continuous central aisle. The uploaded exterior
// stays on the line, and this room shares the existing cutaway controls.
const shapes = [new THREE.BoxGeometry(), new THREE.CylinderGeometry(.5,.5,1,12), new THREE.TorusGeometry(.075,.014,6,14)];
const coating = new THREE.MeshStandardMaterial({roughness:.57});
const glow = new THREE.MeshBasicMaterial({toneMapped:false});
const glass = new THREE.MeshStandardMaterial({roughness:.2,metalness:.18,transparent:true,opacity:.54,depthWrite:false});
const enamel = '#f4f2e8', rail = '#9db5bc', dark = '#234153', gold = '#f0b640';

function buildSection(name, build) {
  const group = new THREE.Group();
  group.name = name;
  const batches = new Map(), transform = new THREE.Object3D();
  function part(x,y,z,w,h,d,color,shape=0,mat=coating,angle=0) {
    const key = mat.id+':'+shape;
    if (!batches.has(key)) batches.set(key,{geometry:shapes[shape],mat,parts:[]});
    transform.position.set(x,y,z);
    transform.rotation.set(angle,0,0);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    batches.get(key).parts.push([transform.matrix.clone(), color]);
  }
  build(part);
  for (const {geometry,mat,parts} of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometry,mat,parts.length);
    parts.forEach(([matrix,tone],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(tone));
    });
    mesh.castShadow = mesh.receiveShadow = mat === coating;
    group.add(mesh);
  }
  return group;
}

export function trainCabin() {
  const room = buildSection('coastal-car-interior',part=>{
    part(0,-.18,0,10.6,.33,3.28,'#176c80');
    part(0,-.035,0,10.44,.07,3.14,'#99a7a4');
    for (const sign of [-1,1]) {
      const x = sign*5.15;
      part(x,1.02,0,.12,2.04,3.16,enamel);
      part(x-sign*.075,1.14,0,.04,1.8,1.13,dark);
      part(x-sign*.103,1.17,0,.03,1.63,.97,'#b5ced1');
      part(x-sign*.127,1.44,0,.03,.63,.72,'#30576a');
      for(const end of [-1,1]) part(x-sign*.09,.81,end*1.17,.1,1.52,.065,rail,1);
      for(const door of [-3,3]) {
        part(door,.012,sign*1.41,1.36,.022,.18,gold);
        for(let i=-5;i<=5;i++) part(door+i*.115,.03,sign*1.41,.038,.018,.122,'#603e1b');
      }
      // Low raised strips guide the eye along the aisle, never across a doorway.
      part(0,.008,sign*.73,10.12,.014,.031,'#f5e1a8');
      for(const dx of [-2.12,2.12,-3.85,3.85]) {
        part(dx,.99,sign*.99,.046,1.97,.046,rail,1);
        part(dx,.92,sign*.99,.054,.39,.054,gold,1);
      }
      for(let i=-5;i<6;i++) {
        const cx=i*.385;
        part(cx,1.91,sign*.94,.034,.2,.035,dark);
        part(cx,1.762,sign*.94,1,1,1,i%3===0?gold:enamel,2);
      }
      part(0,2,sign*.94,10.12,.052,.055,rail);
      for(const centre of [-4.46,0,4.46]) {
        if (sign>0 && centre>4) continue;
        const count=centre?3:10, width=count*.396;
        part(centre,.24,sign*1.237,width,.23,.50,'#697f86');
        for(let i=0;i<count;i++) {
          const sx=centre+(i-(count-1)/2)*.396;
          const fabric=centre<0?'#414775':i%2?'#408999':'#539ca6';
          part(sx,.406,sign*1.229,.378,.122,.49,fabric);
          part(sx,.703,sign*1.438,.378,.50,.12,fabric,0,coating,.09*sign);
          part(sx,.896,sign*1.37,.305,.065,.04,centre<0?'#edc078':'#9bd2ca');
        }
      }
    }
    // Mobility space beside the second doorway.
    part(4.45,.014,1.18,1.10,.026,.70,'#265c86');
    part(4.36,.033,1.235,2.09,2.09,1,enamel,2,coating,Math.PI/2);
    part(4.365,.038,.966,.115,.02,.115,enamel,1);
    part(4.36,.042,1.108,.052,.021,.188,enamel);
    part(4.46,.043,1.185,.223,.022,.049,enamel);
    part(4.55,.044,1.26,.052,.023,.177,enamel);
    part(4.598,.045,1.331,.13,.024,.051,enamel);
  });
  const cutWalls=[];
  for(const sign of [-1,1]){
    const wall=buildSection('carriage-wall',part=>{
      part(0,.49,sign*1.566,10.4,.98,.095,enamel);
      part(0,.27,sign*1.622,10.41,.3,.035,'#15899b');
      part(0,1.941,sign*1.566,10.4,.29,.095,enamel);
      for(const cx of [-4.45,-1.09,1.09,4.45]) {
        const width=Math.abs(cx)>4?1.36:2.14;
        part(cx,1.39,sign*1.566,width,.84,.05,'#87c4ce',0,glass);
        part(cx,1.392,sign*1.56,.067,.91,.125,'#506770');
        part(cx,1.90,sign*1.50,width*.73,.077,.043,'#fff4c2',0,glow);
      }
      for(const dx of [-3,3]) for(const side of [-1,1]){
        const x=dx+side*.39;
        part(x,.99,sign*1.544,.758,1.98,.14,'#abc2c8');
        part(x,1.323,sign*1.457,.616,.79,.039,dark);
        part(x,1.323,sign*1.428,.536,.715,.028,'#6096a5');
        part(dx+side*.041,1,sign*1.45,.045,1.967,.036,dark);
      }
      part(0,2.015,sign*1.49,3.66,.042,.032,'#187d75');
      for(const [i] of stations.entries()) part((i-4)*.435,2.014,sign*1.455,.09,.09,.045,i===0?gold:dark,0,glow);
    });
    room.add(wall);
    cutWalls.push({x:0,z:sign,group:wall});
  }
  Object.assign(room.userData,{cutWalls, size:[10.8,3.45], floorHeight:0,cutaway:'rail-cabin'});
  return room;
}

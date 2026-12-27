import * as THREE from 'three';
import { buildingAccess, placesById } from './places.js';
import { nightBatch } from './night-lighting.js';

const police = placesById.get('police'), fire = placesById.get('fire');
const west = police.local[0]+police.size[0]/2, east = fire.local[0]-fire.size[0]/2;
const span = east-west, center = (east+west)/2;
const y = buildingAccess(police,1).room[1];
export const civicSkywalkPlot = { local:[center,2.28], size:[span,1.37] };

const box = new THREE.BoxGeometry();
const steel = new THREE.MeshStandardMaterial({roughness:.55,metalness:.20});
const glass = new THREE.MeshStandardMaterial({roughness:.19,metalness:.17,
  transparent:true,opacity:.44,depthWrite:false});

function batch(parts,material) {
  const mesh=new THREE.InstancedMesh(box,material,parts.length);
  const obj=new THREE.Object3D(), color=new THREE.Color();
  parts.forEach(([x,y,z,w,h,d,paint,roll=0,pitch=0],i)=>{
    obj.position.set(x,y,z);
    obj.scale.set(w,h,d);
    obj.rotation.set(pitch,0,roll);
    obj.updateMatrix();
    mesh.setMatrixAt(i,obj.matrix);
    mesh.setColorAt(i,color.set(paint));
  });
  mesh.castShadow=mesh.receiveShadow=material===steel;
  return mesh;
}

// Join the blank second-storey side walls, behind the vehicle bays. All
// loads go back to the two buildings, leaving the service court unobstructed.
export function makeCivicSkywalk() {
  const root=new THREE.Group(), passage=new THREE.Group();
  root.name='警消聯合勤務連廊';
  root.position.set(center,y,civicSkywalkPlot.local[1]);
  // Both cutaways use the same existing hide/restore traversal.
  root.userData.exterior='police';
  passage.userData.exterior='fire';
  root.add(passage);
  const frame=[], glazing=[], lights=[];
  const graphite='#294e5c', cream='#f2e4c6', brass='#d89e50', blue='#76b5c1';
  const count=7, bay=span/count;
  frame.push([0,-.069,0,span,.104,1.17,graphite],[0,-.012,0,span,.024,1.12,'#ceb893']);
  glazing.push([0,1.08,0,span,.029,.39,blue]);
  for(const side of [-1,1]){
    // A pair of metal roof slopes flank a continuous glazed ridge light.
    frame.push([0,1.044,side*.405,span,.046,.438,'#397a80',0,side*.144],
      [0,1.08,side*.187,span,.061,.036,cream],
      [0,1.011,side*.621,span,.083,.058,graphite],
      [0,.016,side*.565,span,.085,.052,cream],
      [0,.296,side*.505,span,.035,.039,brass]);
    glazing.push([0,.51,side*.539,span,.96,.017,blue]);
    for(let i=0;i<count;i++){
      const x=(i+.5)*bay-span/2;
      const accent=i<2?'#4c7093':i>=count-2?'#c75f48':cream;
      frame.push([x,.927,side*.56,bay-.014,.101,.062,accent]);
      // Diagonal webs leave a clear central bay for the dispatch emblem.
      if(i!==3){
        frame.push([x,.48,side*.581,Math.hypot(bay,.822),.051,.048,cream,
          Math.atan2(.822,bay)*(i%2===0 ? 1 : -1)]);
      }else{
        frame.push([x,.50,side*.583,.49,.39,.045,graphite],
          [x,.50,side*.612,.31,.065,.02,cream],
          [x,.50,side*.616,.068,.285,.02,cream]);
      }
      lights.push({x,y:.864,z:side*.552,w:bay*.78,h:.036,d:.019,paint:'#ffe1a1'});
    }
    for(let i=0;i<=count;i++){
      const x=(i-count/2)*(span-.06)/count;
      frame.push([x,.498,side*.55,.049,1.022,.079,graphite],
        [x,1.072,side*.404,.025,.022,.431,'#82aaa4',0,side*.144]);
    }

    // Set each pair of sliding doors into a deep steel portal on the wall.
    const x=side*(span/2-.023);
    frame.push([x,.50,0,.056,1.01,1.08,graphite],
      [x-side*.05,.94,0,.078,.101,1.07,side<0?'#507197':'#b15643']);
    for(const hand of [-1,1]){
      frame.push([x-side*.041,.443,hand*.207,.047,.87,.399,'#a2baba'],
        [x-side*.067,.562,hand*.207,.017,.48,.310,'#375d6e'],
        [x-side*.056,.475,hand*.488,.093,.95,.084,cream]);
    }
  }
  for(let i=0;i<=count;i++){
    const x=(i-count/2)*(span-.06)/count;
    frame.push([x,1.087,0,.03,.029,.38,graphite],[x,-.128,0,.061,.038,1.16,'#647e80']);
  }
  passage.add(batch(frame,steel),batch(glazing,glass),nightBatch(lights));
  return root;
}

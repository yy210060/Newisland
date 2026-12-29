import {BoxGeometry, Color, Group, InstancedMesh, MeshStandardMaterial, Object3D} from 'three';
import {buildingAccess} from './places.js';

const box=new BoxGeometry();
const finish=new MeshStandardMaterial({roughness:.72,metalness:.07});
const glazing=new MeshStandardMaterial({color:'#a6dbdc',transparent:true,opacity:.23,depthWrite:false,roughness:.17,metalness:.26});
const basis=new Object3D(),tint=new Color();

function pieces(root,name,items,material=finish){
  const batch=new InstancedMesh(box,material,items.length);
  batch.name=name;
  batch.raycast=()=>{};
  items.forEach(([x,y,z,w,h,d,color,yaw=0,roll=0],i)=>{
    basis.position.set(x,y,z);
    basis.scale.set(w,h,d);
    basis.rotation.set(0,yaw,roll);
    basis.updateMatrix();
    batch.setMatrixAt(i,basis.matrix);
    batch.setColorAt(i,tint.set(color));
  });
  batch.computeBoundingSphere();
  root.add(batch);
  return batch;
}

// The facade's original pane centres include the raised terraces, balconies
// and door clearances. Place actual shelves and desks in a shallow glazed
// recess at those points. Leave the occupied-room silhouettes unobstructed.
export function windowRooms(exterior,place){
  const root=new Group(),furnishings=[],panes=[];
  const domestic=place.model==='housing'||place.model==='village-home';
  const study=['school','campus','office','police'].includes(place.id);
  for(const mesh of exterior.children){
    if(!mesh.userData.windowPanes)continue;
    const m=mesh.instanceMatrix.array;
    for(const index of mesh.userData.windowPanes){
      const i=16*index,w=m[i],h=m[i+5],d=m[i+10],x=m[i+12],y=m[i+13],z=m[i+14];
      if(w<.28||w>1.35||h<.29||d>.05||Math.abs(z-place.local[1])<.42)continue;
      const side=Math.sign(z-place.local[1]);
      const item=(u,v,depth,width,height,color)=>furnishings.push(
        [x+w*u,y+h*v,z+side*(d/2+depth),width*w,height*h,.011,color]);
      item(0,-.42,.012,.90,.08,'#ae805c');
      if(domestic){
        item(-.21,-.27,.026,.39,.21,'#bb8c70');
        item(-.21,-.14,.034,.35,.065,'#f2d8ad');
        item(.28,-.18,.017,.035,.44,'#8e6e4c');
        item(.28,.08,.028,.22,.13,'#eabf7d');
      }else{
        item(-.16,-.12,.019,.58,.08,'#be926e');
        for(const u of [-.39,.06])item(u,-.27,.018,.04,.26,'#845744');
        if(study){
          item(-.20,.065,.013,.32,.24,'#303e44');
          item(-.20,.07,.024,.27,.17,'#9fbebd');
        }else{
          for(let book=0;book<4;book++){
            const rise=.19+.06*((book+index)%3);
            item(-.35+book*.099,-.08+rise/2,.018,.085,rise,['#7eaaa4','#d0b48d','#84a575','#b0735f'][book]);
          }
        }
        item(.29,-.29,.02,.16,.19,'#b57056');
        item(.29,-.12,.013,.21,.22,'#56865d');
      }
      panes.push([x,y,z+side*(d/2+.047),w,.99*h,.005,'#d1edef']);
    }
  }
  if(!panes.length)return null;
  root.name='glazed-room-previews';
  pieces(root,'window-furnishings',furnishings);
  pieces(root,'window-glass',panes,glazing);
  exterior.add(root);
  return root;
}

const paint=['#e0aa6a','#569989','#bf7b61','#aa8ba6','#7faab7'];
const floorLight=['#ffcd91','#ffe7b8','#ffd8ae','#ffbc89','#d3edff'];
const smooth=t=>t*t*(3-2*t);

// The lift is open towards the south lobby and the east aisle. The car floor
// and rails travel as one assembly, aligned with the existing pedestrian graph.
function lift(room,place,from){
  const floor=room.userData.staffFloor, [x,y,z]=buildingAccess(place,floor).lift;
  const start=buildingAccess(place,from).lift[1];
  const car=new Group();
  car.name='mall-lift-car';
  car.position.set(x-place.local[0],start,z-place.local[1]);
  room.add(car);
  const steel='#3d6267',trim='#cca46e';
  const parts=[[0,-.023,0,1.01,.058,1.01,'#bd9b74'],[0,.51,-.487,1.01,.043,.048,trim],
    [-.487,.51,0,.048,.043,1.01,trim],[0,1.22,-.487,1.03,.052,.055,steel],
    [-.487,1.22,0,.055,.052,1.03,steel],[-.487,.73,-.24,.047,.26,.18,'#dec098']];
  for(const [u,v] of [[-.49,-.49],[.49,-.49],[-.49,.49]]){
    parts.push([u,.61,v,.049,1.22,.049,steel]);
  }
  for(let i=0;i<5;i++)parts.push([-.265+i*.134,1.142,-.46,.097,.054,.028,i===floor?'#ffcd72':'#50767e']);
  pieces(car,'mall-carriage',parts);
  pieces(car,'mall-car-glass',[[0,.59,-.487,.93,1.15,.022,'#b4e4ec'],[-.487,.59,0,.022,1.15,.93,'#b4e4ec']],glazing);
  const duration=.42+Math.abs(start-y)*.13;
  return elapsed=>{
    car.position.y=start+(y-start)*smooth(Math.min(1,elapsed/duration));
  };
}

export function roomFittings(room,place,from){
  const {size:[width,depth],floorHeight:y,staffFloor:floor,occupant}=room.userData;
  const wall=room.getObjectByName('cutaway-back');
  const home=!!occupant||['housing','village-home'].includes(place.model);
  const clinic=place.id==='hospital';
  const accent=place.id==='tower'?paint[floor]:home?'#c99077':clinic?'#75a195':'#4c8584';
  const back=-depth*.51;
  const lamp=room.children.find(m=>m.isPointLight);
  if(lamp){
    lamp.color.set(place.id==='tower'?floorLight[floor]:home?'#ffc98a':clinic?'#d8f3ff':'#ffdda0');
    lamp.intensity=place.id==='tower'?[17,13,15,9,12][floor]:home?10:14;
  }
  const blinds=[];
  for(const side of [-1,1]){
    const x=side*(occupant?1.92:width*.26);
    for(let n=0;n<5;n++)blinds.push([x,y+1.026-.052*n,back+.263,width*.182,.023,.042,n%2?'#ebdab1':accent]);
  }
  const shade=pieces(wall,'operable-blinds',blinds);
  const movingLift=place.id==='tower'?lift(room,place,from??(floor?0:1)):null;
  // Mount equipment above the back work area and leave the middle aisle clear.
  const shared=clinic||['police','fire','school','airport','office','campus'].includes(place.id);
  let rotor;
  if(!shared){
    const blades=[];
    for(let n=0;n<4;n++){
      const angle=n*Math.PI/2;
      blades.push([.223*Math.cos(angle),0,-.223*Math.sin(angle),.377,.028,.091,n%2?'#925e42':'#b1835d',angle]);
    }
    blades.push([0,-.015,0,.123,.083,.123,'#cba678']);
    rotor=pieces(room,'ceiling-fan',blades);
    rotor.position.set(width*.22,y+1.57,-depth*.15);
    pieces(room,'fan-bracket',[
      [width*.22,y+1.68,-depth*.15,.038,.216,.038,'#936d49'],
      [width*.22,y+1.78,-depth*.33,.05,.05,depth*.38,'#9c7147'],
      [width*.22,y+1.48,back+.026,.072,.639,.073,'#a67f54']]);
  }
  let indicator;
  if(shared){
    const clock=[[0,y+.912,back+.112,.418,.409,.039,'#2c4850'],[0,y+.912,back+.142,.367,.359,.026,'#f1e2c7']];
    for(let n=0;n<12;n++){
      const a=n*Math.PI/6;
      clock.push([.152*Math.cos(a),y+.912+.152*Math.sin(a),back+.159,.018,.018,.008,'#547475']);
    }
    clock.push([-.044,y+.947,back+.163,.117,.021,.009,'#233432',0,-.66],[.042,y+.967,back+.168,.146,.017,.008,'#233432',0,.917]);
    pieces(wall,'room-clock',clock);
    indicator=pieces(wall,'room-clock-second-hand',[[0,.059,0,.013,.163,.012,'#c05b41']]);
    indicator.position.set(0,y+.912,back+.183);
  }
  let last=-1;
  return (elapsed,seconds,night,still)=>{
    movingLift?.(still?Infinity:elapsed);
    const mode=room.userData.lighting;
    if(rotor)rotor.rotation.y=still||mode==='rest'?0:seconds*(home?1.67:2.13);
    if(indicator)indicator.rotation.z=still?0:-Math.floor(seconds)*Math.PI/30;
    const lift=night ? .72 : .20;
    const drop=mode==='open'?0:mode==='read'||mode==='rest'?1:still?lift:lift+.06*Math.sin(seconds*.6);
    if(Math.abs(last-drop)<.001)return;
    last=drop;
    for(let i=0;i<blinds.length;i++){
      const n=i%5;
      shade.instanceMatrix.array[i*16+13]=y+1.026-n*(.024+drop*.059);
    }
    shade.instanceMatrix.needsUpdate=true;
  };
}

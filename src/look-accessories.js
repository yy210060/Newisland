import {Color,CylinderGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,SphereGeometry,TorusGeometry,Uint16BufferAttribute} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lookTint} from './look-design.js';

const cropped=new WeakMap();
// Residents often dress for the weather together. Index the curved parts
// and reuse each identical assembly until its last wearer changes clothes.
const assemblies=new Map();
export function disposeAccessories(rig){
  for(const id of rig.accessories??[]){
    const entry=assemblies.get(id);
    if(entry&&--entry.users===0){
      assemblies.delete(id);
      entry.geometry.dispose();
    }
  }
}

// Keep lower curls, bangs and ponytails while fitting a hat to the crown.
// Never mutate the template shared by the map, wardrobe and visitor.
export function fittedHair(geometry,hat){
  if(hat==='none'||hat==='bow')return geometry;
  if(!cropped.has(geometry)){
    const fit=geometry.clone(),p=fit.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y<.892)continue;
      const radius=Math.hypot(p.getX(i),p.getZ(i)*1.08);
      const brim=.302-.068*Math.min(1,(y-.892)/.046)-.04*Math.max(0,Math.min(1,(y-.938)/.12));
      const shrink=radius>brim?brim/radius:1;
      p.setXYZ(i,p.getX(i)*shrink,y-.55*Math.max(0,y-.955),p.getZ(i)*shrink);
    }
    fit.computeVertexNormals();
    cropped.set(geometry,fit);
  }
  return cropped.get(geometry);
}

// Each assembly is one opaque draw, attached to the moving joint. Local
// coordinates use the authored skeleton's bind pose and anatomical scale.
export function addAccessories(rig,d,chair){
  const accent=lookTint('accent',d.accent),thread='#fff3d8',leather='#814a34',navy='#243449',brass='#efb557';
  const ink=new Color(),parts=[];
  let material;
  const sides=[-1,1];
  function place(shape,tint,x,y,z,rx=0,ry=0,rz=0){
    const g=shape;
    if(!g.index){
      const indices=new Uint16Array(g.attributes.position.count);
      for(let i=0;i<indices.length;i++)indices[i]=i;
      g.setIndex(new Uint16BufferAttribute(indices,1));
    }
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    g.deleteAttribute('uv');
    const colors=new Float32Array(g.attributes.position.count*3);
    ink.set(tint);
    for(let i=0;i<colors.length;i+=3)ink.toArray(colors,i);
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    parts.push(g);
  }
  function round(tint,x,y,z,w,h,depth,rz=0){
    place(new SphereGeometry(1,14,8).scale(w,h,depth),tint,x,y,z,0,0,rz);
  }
  function casework(tint,x,y,z,w,h,depth,rz=0){
    place(new RoundedBoxGeometry(w,h,depth,1,.012),tint,x,y,z,0,0,rz);
  }
  function attach(node,slot,id,draw){
    let shared=assemblies.get(id);
    if(!shared){
      draw();
      if(!parts.length)return;
      shared={geometry:mergeGeometries(parts),users:0};
      assemblies.set(id,shared);
      parts.length=0;
    }
    if(!material){
      material=new MeshStandardMaterial({vertexColors:true,roughness:.66});
      rig.materials.push(material);
    }
    const mesh=new Mesh(shared.geometry,material);
    mesh.name=slot;
    mesh.castShadow=mesh.receiveShadow=true;
    shared.users++;
    rig.accessories.push(id);
    node.add(mesh);
  }
  const shades=d.glasses==='shades',cardigan=d.top==='cardigan';
  if(d.hat!=='none'||d.earrings!=='none'||shades){
    attach(rig.head,'studio-headwear',[d.hat,d.earrings,shades,accent].join('/'),headwear);
  }
  if(d.bag!=='none'||cardigan){
    attach(rig.chest,'studio-bag',[d.bag,!!chair,cardigan,accent].join('/'),carry);
  }
  function headwear(){
    if(d.hat==='beanie'){
      // A turned cuff leaves room underneath for every style of fringe.
      round(accent,0,.339,-.012,.263,.174,.245);
      place(new TorusGeometry(.235,.045,10,26).scale(1,.938,1.08),accent,0,.318,-.01,Math.PI/2);
      round(accent,-.035,.529,-.033,.063,.064,.063);
      casework(thread,.074,.315,.243,.055,.057,.015);
      round(brass,.074,.315,.252,.012,.011,.005);
    }else if(d.hat==='beret'){
      round(accent,-.012,.378,-.018,.274,.121,.247,.145);
      round(accent,-.064,.492,-.026,.018,.032,.018,-.26);
      round(brass,.147,.385,.188,.028,.028,.015);
    }else if(d.hat==='bucket'){
      place(new CylinderGeometry(.219,.248,.146,24).scale(1,1,.94),accent,0,.399,-.007);
      place(new CylinderGeometry(.246,.331,.054,26).scale(1,1,.925),accent,0,.315,-.007);
      place(new CylinderGeometry(.247,.253,.03,24).scale(1,1,.943),thread,0,.355,-.007);
    }else if(d.hat==='cap'){
      round(accent,0,.345,-.013,.269,.165,.239);
      round(accent,0,.322,.188,.199,.021,.168);
      round(brass,0,.504,-.01,.023,.015,.023);
      round(thread,0,.41,.204,.044,.04,.014);
      round(accent,0,.41,.217,.024,.023,.008);
    }else if(d.hat==='bow'){
      for(const side of sides)round(accent,.161+side*.052,.376+side*.012,.161,.058,.051,.031,side*.43);
      round(thread,.161,.376,.174,.028,.031,.029);
    }
    for(const side of sides){
      if(d.earrings==='stud')round(thread,side*.22,.12,.044,.022,.022,.022);
      if(d.earrings==='hoop')place(new TorusGeometry(.038,.009,6,16),brass,side*.216,.108,.044,0,side*.48);
      if(d.glasses==='shades')round(navy,side*.09,.163,.218,.071,.054,.016);
    }
  }
  function carry(){
    if(d.bag==='pack'){
      // The straps loop over the backrest instead of going through it.
      const back=chair?-.146:0;
      casework(accent,0,-.034,back-.182,.249,.276,.127);
      casework(leather,0,-.102,back-.25,.207,.101,.038);
      casework(thread,0,-.081,back-.273,.154,.009,.005);
      casework(accent,0,.041,back-.241,.224,.092,.051);
      round(brass,0,.018,back-.269,.015,.015,.008);
      for(const side of sides){
        round(leather,.094*side,.085,back*.5,.024,.039,.181-back*.5);
        casework(leather,.096*side,.012,.128,.029,.192,.034,side*.06);
        casework(brass,.096*side,.017,.149,.032,.022,.013);
      }
    }else if(d.bag==='satchel'){
      const shift=chair?.028:0;
      casework(leather,0,.018,.169,.031,.298,.019,-.8);
      casework(leather,.095,.101,.084,.029,.03,.175);
      casework(accent,-.068,-.036+shift,.19,.189,.115,.065);
      casework(thread,-.068,-.019+shift,.226,.175,.063,.019);
      round(brass,-.068,-.04+shift,.238,.013,.013,.007);
    }else if(d.bag==='camera'){
      for(const side of sides)casework(leather,side*.068,.063,.159,.014,.166,.013,-side*.32);
      casework(navy,0,-.028,.19,.168,.096,.075);
      casework(accent,0,.004,.19,.174,.028,.077);
      casework(navy,.045,.028,.19,.038,.021,.054);
      place(new CylinderGeometry(.041,.041,.062,16),navy,0,-.025,.249,Math.PI/2);
      place(new CylinderGeometry(.036,.036,.019,16),brass,0,-.025,.277,Math.PI/2);
      round('#2b5161',0,-.025,.285,.029,.029,.011);
    }
    if(d.top==='cardigan'){
      casework(thread,0,-.014,.166,.028,.218,.015);
      for(let i=0;i<3;i++)round(brass,0,.032-.054*i,.177,.012,.012,.007);
    }
  }
}

import {Color, InstancedMesh, MeshStandardMaterial, Object3D, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const book='#225257',linen='#ffefd3',stitch='#f7d8a4',quilt='#558780',binding='#d1a263';
const hands=[new Vector3(),new Vector3()],elbows=[new Vector3(.32,-1,-.25),new Vector3(-.32,-1,-.25)];

// Only allocated when the visitor actually uses an object. In the visitor's
// frame, +Z points at the furniture, or at the pillow of a bed.
export function roomAvatar(group){
  const prop=new InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.18),new MeshStandardMaterial({roughness:.85}),22);
  const piece=new Object3D(),ink=new Color();
  prop.name='home-held-item';
  prop.frustumCulled=false;
  prop.raycast=()=>{};
  group.add(prop);
  let last;
  function part(x,y,z,w,h,d,color,ry=0,rz=0){
    piece.position.set(x,y,z);piece.rotation.set(0,ry,rz);piece.scale.set(w,h,d);
    piece.updateMatrix();
    prop.setMatrixAt(prop.count,piece.matrix);
    prop.setColorAt(prop.count++,ink.set(color));
  }
  function geometry(action){
    if(last===action)return;
    last=action;prop.count=0;prop.rotation.set(0,0,0);prop.position.set(0,0,0);
    if(action==='sleep'){
      // A folded turnover, padded channels and two rows of stitching.
      part(0,.184,-.352,.975,.355,1.234,quilt);
      for(let i=-3;i<=3;i++){
        const dy=.105-.011*i*i;
        part(i*.13,.302+dy,-.343,.147,.102,1.124,quilt);
        part(i*.13,.363+dy,.098,.122,.016,.016,binding);
      }
      part(0,.39,.205,.944,.181,.179,linen);
      part(0,.452,.14,.89,.042,.046,stitch);
      part(0,.111,.642,.87,.196,.652,linen);
    }else if(action==='read'){
      for(const sign of [-1,1]){
        part(sign*.076,0,0,.157,.165,.021,book,-sign*.35);
        part(sign*.073,0,-.014,.139,.149,.016,linen,-sign*.35);
        for(let j=0;j<4;j++)part(sign*.072,.049-.026*j,-.024,.093,.005,.003,binding,-sign*.35);
      }
      part(0,0,0,.018,.177,.021,binding);
      prop.rotation.x=-.61;
    }else if(action==='meal'){
      part(0,0,0,.07,.085,.074,book);
      part(0,.043,0,.072,.009,.076,linen);
      part(0,.049,0,.058,.005,.063,quilt);
    }else if(action==='plant'){
      part(0,0,0,.1,.096,.08,binding);
      part(0,.044,0,.112,.03,.088,stitch);
      part(-.062,.012,.055,.034,.035,.148,quilt,-.78);
    }
    prop.instanceMatrix.needsUpdate=true;
    if(prop.instanceColor)prop.instanceColor.needsUpdate=true;
  }
  function enact(action,rig,arms,shoulder,time,reduced){
    geometry(action);
    prop.visible=prop.count>0;
    const pulse=reduced?0:Math.sin(time*1.47);
    if(action==='sleep'){
      // Match the neck to the fold even when the player chose a different height.
      rig.model.position.z=rig.pose?-.51:.38-.76*rig.model.scale.x;
      rig.model.position.y=rig.pose?.304:.229;
      if(!rig.pose){
        rig.model.rotateY(-.41);
        for(const [i,leg] of rig.legs.entries()){
          leg.solve(i?-.074:.066,.202,-.008,.19);
          arms[i].solve(i?-.101:.055,.48,.077,null,elbows[i]);
        }
      }
      prop.scale.y=1+.012*pulse;
      return;
    }
    prop.scale.y=1;
    const anchor=group.worldToLocal(shoulder.getWorldPosition(hands[0]));
    const height=anchor.y,z=anchor.z;
    for(let i=0;i<2;i++){
      if(i&&action!=='read'&&action!=='computer')continue;
      const hand=hands[i],side=i?-1:1;
      const reach=Math.max(0,pulse);
      const key=reduced?0:Math.sin(time*7+Math.PI*i);
      if(action==='read')hand.set(side*.129,height-.126+.01*pulse,z+.24);
      if(action==='meal')hand.set(.12-.062*reach,height-.145+.183*reach,z+.23-.064*reach);
      if(action==='plant')hand.set(.159-.06*reach,height-.054+.09*reach,z+.261);
      if(action==='computer')hand.set(side*.104+.022*key,height-.117+.019*key,z+.255);
      rig.model.worldToLocal(group.localToWorld(hand));
      arms[i].solve(hand.x,hand.y,hand.z,null,elbows[i]);
    }
    if(prop.visible){
      group.worldToLocal(rig.grip.getWorldPosition(prop.position));
      if(action==='read'){prop.position.x=0;prop.position.y+=.039;}
      else if(action==='meal'){prop.position.x-=.048;prop.position.y+=.025;}
      else {prop.position.x-=.065;prop.rotation.x=.27+.22*pulse;}
    }
  }
  return {enact,hide(){prop.visible=false;},dispose(){
    prop.removeFromParent();prop.geometry.dispose();prop.material.dispose();prop.dispose();
  }};
}

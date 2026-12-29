import {BoxGeometry,Color,InstancedMesh,Matrix4,MeshStandardMaterial} from 'three';

// A single low-cost silhouette keeps the cottage on the coast even before
// a close visit has requested the articulated interior and the carer.
export function cottageOutline(){
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),24);
  const m=new Matrix4(),tint=new Color();
  mesh.count=0;
  function box(x,y,z,w,h,d,color){
    mesh.setMatrixAt(mesh.count,m.makeScale(w,h,d).setPosition(x,y,z));
    mesh.setColorAt(mesh.count++,tint.set(color));
  }
  box(0,.76,.54,2.35,1.52,2.83,'#23746e');
  box(-1.7,.76,1.17,1.04,1.52,1.61,'#c27c45');
  box(-.52,.84,1.968,3.34,.79,.044,'#aad7db');
  box(-.52,.41,1.98,3.34,.071,.063,'#f6cc8b');
  for(let i=0;i<16;i++){
    const main=i<11;
    box(main?(i-5)*.216:-1.29-(i-11)*.207,1.57,main?.54:1.17,
      main?.216:.207,.197,main?2.88:1.64,i%2?'#ffefc6':'#369d94');
  }
  box(-1.94,.246,-2.14,1.37,.31,.45,'#a96842');
  box(1.76,.159,-.28,.39,.33,1.3,'#bf7444');
  box(1.76,.456,-.28,.32,.32,1.28,'#83aa57');
  mesh.name='garden-cottage-outline';
  mesh.receiveShadow=true;
  mesh.raycast=()=>{};
  return mesh;
}

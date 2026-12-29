import {BoxGeometry,Color,DynamicDrawUsage,InstancedMesh,Matrix4,MeshStandardMaterial,Object3D} from 'three';

// Hand-held objects use the wrist of the current rig. Share one lazy batch
// between shops and homes, and never add raycast targets or saved items.
export function residentProps(group,capacity){
  let mesh;
  const local=new Object3D(),hand=new Object3D(),transform=new Matrix4(),paint=new Color();
  function part(color,x,y,z,w,h,d,angle=0){
    local.position.set(x,y,z);
    local.scale.set(w,h,d);
    local.rotation.set(0,0,angle);
    local.updateMatrix();
    mesh.setColorAt(mesh.count,paint.set(color));
    mesh.setMatrixAt(mesh.count++,transform.multiplyMatrices(hand.matrix,local.matrix));
  }
  function show(item,point,angle,size,phase){
    if(!mesh){
      mesh=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial({roughness:.77}),capacity*8);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.name='resident-hand-props';
      mesh.frustumCulled=false;
      mesh.raycast=()=>{};
      mesh.count=0;
      group.add(mesh);
    }
    hand.position.copy(point);
    hand.rotation.set(0,angle,0);
    hand.scale.setScalar(size);
    hand.updateMatrix();
    if(item==='tote'){
      for(const side of [-1,1])part('#85442c',.015,-.041,side*.041,.018,.094,.018);
      part('#eda456',.021,-.152,0,.121,.16,.19);
      part('#9c512e',.021,-.07,0,.096,.009,.164);
      part('#fff0d3',.021,-.139,0,.126,.04,.197);
      part('#277a77',.021,-.137,0,.128,.054,.054);
    }else if(item==='plant'){
      // Tilt a small watering can above the pot and return it upright.
      hand.rotation.x=.18+.57*phase;
      hand.updateMatrix();
      part('#2c8c86',-.044,.016,.081,.12,.11,.134);
      part('#da9947',-.044,.076,.081,.124,.015,.144);
      part('#2c8c86',-.044,.061,.214,.033,.036,.146);
      part('#efb452',-.044,.061,.289,.068,.052,.024);
      part('#2c8c86',-.044,.015,-.009,.019,.023,.091);
    }else if(item==='cloth'){
      part('#e5b768',0,-.02,.018,.107,.024,.124);
      part('#eae8ce',0,-.014,.057,.116,.023,.026);
    }else{
      part('#357780',-.036,.041,.018,.106,.145,.04,-.19);
      part('#fff1d7',-.036,.084,.018,.092,.026,.044,-.19);
      part('#e4b964',-.036,.027,.018,.062,.035,.047,-.19);
    }
  }
  return {
    start(){if(mesh)mesh.count=0;},
    show,
    finish(){
      if(!mesh)return;
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    }
  };
}

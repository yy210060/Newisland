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
    if(item==='spoon'){
      // The bowl clears the table edge and angles up towards the mouth.
      hand.rotation.set(-.06-1.24*phase,angle-.37,0,'YXZ');
      hand.updateMatrix();
      part('#864c30',0,0,.025,.019,.016,.153);
      part('#d6dedc',0,0,.122,.046,.013,.062);
      part('#e6ad55',0,.009,.126,.032,.019,.034);
    }else if(item==='folder'){
      hand.rotation.set(-.27,angle-.24,.04,'YXZ');
      hand.updateMatrix();
      part('#215666',-.05,.04,.02,.192,.241,.023);
      part('#fdf4d9',-.051,.04,.006,.175,.218,.008);
      for(let i=0;i<3;i++)part('#709295',-.055,.102-i*.034,0,.11,.006,.005);
      part('#e8ab63',-.05,.153,0,.07,.028,.014);
    }else if(item==='tea'){
      hand.rotation.set(-.6*phase,angle,0,'YXZ');
      hand.updateMatrix();
      part('#357165',-.025,.027,.024,.088,.123,.088);
      part('#fff3d7',-.025,.094,.024,.101,.018,.101);
      part('#d5ac59',-.025,.034,.024,.091,.023,.091);
    }else if(item==='rice'){
      for(let i=0;i<4;i++)part('#fff5dc',-.036,.015+i*.03,.006,.142-.027*i,.033,.08);
      part('#203e35',-.036,.009,.006,.071,.086,.091);
      part('#f79461',-.036,.12,.006,.046,.026,.043);
    }else if(item==='card'){
      hand.rotation.set(.19+.94*phase,angle,.09,'YXZ');
      hand.updateMatrix();
      part('#286768',-.022,.021,.026,.112,.073,.013);
      part('#ffdf95',-.022,.033,.034,.109,.012,.006);
      part('#ffdf95',-.055,.013,.034,.022,.017,.006);
    }else if(item==='tote'){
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

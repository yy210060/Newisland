import { BoxGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The case, glass and three rows of route colours share one draw call. The
// origin is the wrist. -Z faces the passenger, +Z faces the platform.
function handset(){
  const pieces=[];
  function layer(x,y,z,w,h,d,paint){
    const geo=new BoxGeometry(w,h,d);
    geo.translate(x,y,z);
    const a=[],c=new Color(paint);
    for(let i=0;i<geo.attributes.position.count;i++)a.push(c.r,c.g,c.b);
    geo.setAttribute('color',new Float32BufferAttribute(a,3));
    pieces.push(geo);
  }
  layer(-.029,.061,.018,.088,.169,.017,'#233744');
  layer(-.029,.062,.008,.077,.145,.004,'#e9fff5');
  layer(-.029,.113,.005,.07,.030,.003,'#378779');
  for(let i=0;i<3;i++)layer(-.032,.075-i*.033,.005,.057,.011,.003,i===0?'#ed8456':'#355665');
  layer(-.049,.119,.029,.027,.026,.007,'#859599');
  layer(-.049,.119,.034,.018,.018,.006,'#132028');
  return mergeGeometries(pieces);
}

export function handsets(group) {
  const items=[];
  let geometry,material,used=0;
  const start=()=>{
    while(used)items[--used].visible=false;
  };
  function show(hand,yaw,size,amount){
    if(!amount)return;
    let phone=items[used];
    if(!phone){
      geometry??=handset();
      material??=new MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.16});
      phone=new Mesh(geometry,material);
      phone.name='commuter-phone';
      phone.raycast=()=>{};
      group.add(phone);
      items.push(phone);
    }
    used++;
    phone.visible=true;
    phone.position.copy(hand);
    phone.rotation.set(.42*amount,yaw,.12,'YXZ');
    phone.scale.setScalar(size);
  }
  return {start,show};
}

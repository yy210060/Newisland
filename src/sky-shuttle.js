import { BoxGeometry, SphereGeometry, TorusGeometry, InstancedMesh, MeshStandardMaterial,
  Object3D, Group, Color } from 'three';

// Compact two-seat sightseeing shuttle. Assemble the shared model only for
// a real ride. Inactive frames upload no transforms or instance buffers.
function build(){
  const craft=new Group();
  craft.name='ridge-shuttle';
  const transform=new Object3D(), color=new Color();
  const material=new MeshStandardMaterial({roughness:.47,metalness:.14});
  function parts(shape,items){
    const mesh=new InstancedMesh(shape,material,items.length);
    for(const [i,[x,y,z,w,h,d,tint,pitch=0]] of items.entries()){
      transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.rotation.x=pitch;
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      mesh.setColorAt(i,color.set(tint));
    }
    mesh.castShadow=true;
    mesh.raycast=()=>{};
    craft.add(mesh);
  }
  const ink='#243e4b',cream='#fff1cc',body='#ed9738';
  const hull=[[0,.32,0,.85,.52,1.48,body],[0,.475,.023,.84,.18,1.41,cream],
    [0,.53,.087,.791,.56,1.143,ink],[0,.758,.043,.542,.143,.817,cream]];
  const bars=[[0,.58,0,.041,.402,1.19,body],[0,.603,-.636,.056,.546,.235,body,-.27]];
  const fans=[];
  for(const sign of [-1,1]){
    bars.push([sign*.257,.052,0,.06,.06,1.09,ink]);
    for(const s of [-1,1]){
      bars.push([sign*.255,.134,.28*s,.06,.228,.063,ink],[sign*.442,.363,.48*s,.65,.058,.13,cream]);
      fans.push([sign*.682,.396,.48*s,.463,.463,.393,ink,Math.PI/2]);
      hull.push([sign*.682,.396,.48*s,.356,.034,.356,'#637782'],[sign*.682,.419,.48*s,.085,.056,.085,body]);
    }
    hull.push([sign*.18,.355,.681,.086,.089,.07,cream]);
  }
  parts(new SphereGeometry(.5,14,9),hull);
  parts(new TorusGeometry(.43,.063,6,18),fans);
  parts(new BoxGeometry(),bars);
  return craft;
}

export function scenicShuttle(group){
  // Reuse one craft per concurrent party. Both passengers share a booking.
  const fleet=[],seen=new Set();
  return (meetings,inside)=>{
    seen.clear();
    for(const craft of fleet)craft.visible=false;
    if(inside)return;
    for(const {shuttle} of meetings.values()){
      if(!shuttle || seen.has(shuttle))continue;
      const index=seen.size;
      seen.add(shuttle);
      if(!fleet[index]){
        const craft=index?fleet[0].clone():build();
        for(const mesh of craft.children)mesh.raycast=()=>{};
        fleet.push(craft);
        group.add(craft);
      }
      const craft=fleet[index];
      craft.visible=true;
      craft.position.copy(shuttle.position);
      craft.rotation.y=shuttle.heading;
    }
  };
}

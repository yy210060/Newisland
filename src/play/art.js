import {BoxGeometry,CanvasTexture,Color,CylinderGeometry,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,SphereGeometry,SRGBColorSpace,Vector3} from 'three';

const up=new Vector3(0,1,0);
// Each layer owns its resources. One primitive can represent hundreds of parts.
export function art(group){
  const materials=new Map(),cylinders=new Map();
  let cube,sphere;
  function part(g,x,y,z,w,h,d,paint){
    let mat=materials.get(paint);
    if(!mat)materials.set(paint,mat=new MeshStandardMaterial({color:paint,roughness:.76}));
    const mesh=new Mesh(g,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  function box(x,y,z,w,h,d,paint,ry=0){
    const m=part(cube??=new BoxGeometry(),x,y,z,w,h,d,paint);m.rotation.y=ry;return m;
  }
  function cyl(x,y,z,r,h,paint,n=16){
    if(!cylinders.has(n))cylinders.set(n,new CylinderGeometry(1,1,1,n));
    return part(cylinders.get(n),x,y,z,r,h,r,paint);
  }
  function ball(x,y,z,r,paint){
    return part(sphere??=new SphereGeometry(1,16,10),x,y,z,r,r,r,paint);
  }
  function bar(a,b,r,paint){
    const dir=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const m=cyl((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,dir.length(),paint,8);
    m.quaternion.setFromUnitVectors(up,dir.normalize());
    return m;
  }
  function label(text,x,y,z,w,h,bg='#133f46',fg='#fff1cd'){
    const mat=new MeshBasicMaterial({color:bg,toneMapped:false});
    if(typeof document!=='undefined'){
      const canvas=document.createElement('canvas');
      canvas.width=Math.min(1024,Math.max(128,Math.round(128*w/h)));canvas.height=128;
      const c=canvas.getContext('2d');
      c.fillStyle=new Color(bg).getStyle();c.fillRect(0,0,canvas.width,128);
      c.fillStyle=new Color(fg).getStyle();c.textAlign='center';c.textBaseline='middle';
      c.font='bold 79px system-ui, sans-serif';c.fillText(text,canvas.width/2,66,canvas.width*.93);
      mat.color.set(0xffffff);mat.map=new CanvasTexture(canvas);mat.map.colorSpace=SRGBColorSpace;
    }
    const m=new Mesh(new PlaneGeometry(w,h),mat);m.position.set(x,y,z);
    group.add(m);return m;
  }
  return {box,cyl,ball,bar,label};
}

export function batch(group){
  const types=new Map();
  for(const m of group.children){
    if(!m.isMesh||m.isInstancedMesh||!m.material?.isMeshStandardMaterial||m.material.map||m.material.transparent||!m.visible)continue;
    const g=m.geometry;
    if(!types.has(g))types.set(g,[]);
    types.get(g).push(m);
  }
  for(const [g,list] of types){
    if(list.length<2)continue;
    const draw=new InstancedMesh(g,new MeshStandardMaterial({roughness:.76}),list.length);
    draw.receiveShadow=true;
    list.forEach((m,i)=>{
      m.updateMatrix();
      draw.setMatrixAt(i,m.matrix);draw.setColorAt(i,m.material.color);
      group.remove(m);
    });
    group.add(draw);
  }
  return group;
}
export function releaseArt(group){
  const owned=new Set();
  group.traverse(m=>{
    if(m.isInstancedMesh)owned.add(m);
    if(m.geometry)owned.add(m.geometry);
    if(!m.material)return;
    for(const mat of [m.material].flat()){
      if(mat.map)owned.add(mat.map);
      owned.add(mat);
    }
  });
  group.removeFromParent();group.clear();
  for(const item of owned)item.dispose();
}

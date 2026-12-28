import {DataTexture, LinearFilter, Matrix4, RedFormat, Vector3} from 'three';

// The water looks up the actual positions of permanent light fittings. Bake
// once, on the first night frame, after Three has updated world transforms.
// Cover the offshore village as well as the main islands at .75 units/texel.
export function waterLights(scene) {
  const width=384,height=512;
  const bytes=new Uint8Array(width*height);
  const pose=new Matrix4(), point=new Vector3();
  scene.traverse(batch=>{
    if(!batch.isInstancedMesh || !batch.userData.nightLight || batch.userData.units) return;
    const rail=batch.parent.children.some(node=>node.name.startsWith('bridge-deck:'));
    if(!rail && !batch.userData.windowPanes) return;
    let owner=batch.parent;
    while(owner && !owner.userData.area) owner=owner.parent;
    if(!rail && (!owner || owner.userData.area==='transitional-justice'))return;
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,pose);
      point.setFromMatrixPosition(pose).applyMatrix4(batch.matrixWorld);
      if(point.y<1.65 || point.y>9)continue;
      const u=(point.x+144)/.75-.5, v=(point.z+240)/.75-.5;
      const gain=rail?138:point.y>3.2?54:215;
      for(let y=Math.ceil(v-3);y<=v+3;y++)for(let x=Math.ceil(u-3);x<=u+3;x++){
        if(x<=0 || x>=width-1 || y<=0 || y>=height-1) continue;
        const w=Math.max(0,1-((u-x)**2+(v-y)**2)/8);
        const k=x+y*width;
        bytes[k]=Math.max(bytes[k],gain*w*w*w);
      }
    }
  });
  const texture=new DataTexture(bytes,width,height,RedFormat);
  texture.minFilter=texture.magFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

import { BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';

// Fold the two sides over the midrib so that the leaf catches sunlight as it tumbles.
function leafGeometry(){
  const mesh=new BufferGeometry(), vertices=[], colors=[];
  const tip=[0,.031,.171], base=[0,.013,-.124], vein=[0,.026,0];
  function face(a,b,c,tint){
    vertices.push(...a,...b,...c);
    for(let n=0;n<3;n++)colors.push(...tint);
  }
  for(const side of [-1,1]){
    const wing=[.096*side,-.026,-.019], shoulder=[.069*side,-.013,.075];
    face(base,wing,vein,[.77,.155,.03]);
    face(vein,wing,shoulder,[1,.37,.032]);
    face(vein,shoulder,tip,[1,.64,.10]);
  }
  face([-.007,.022,-.089],[.007,.022,-.089],[0,.005,-.205],[.32,.136,.048]);
  mesh.setAttribute('position',new Float32BufferAttribute(vertices,3));
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();
  return mesh;
}

// One lazy batch for all play bouts. Never add a new picking surface.
export function driftingLeaves(group,capacity) {
  let mesh;
  const part=new Object3D();
  return {
    start(){if(mesh)mesh.count=0;},
    show(leaf) {
      if(!mesh){
        mesh=new InstancedMesh(leafGeometry(),new MeshStandardMaterial({vertexColors:true,side:DoubleSide}),capacity);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.name='pets-fallen-leaves';
        mesh.frustumCulled=false;
        mesh.raycast=()=>{};
        group.add(mesh);
        mesh.count=0;
      }
      part.position.copy(leaf.point);
      part.rotation.set(.57*Math.cos(leaf.spin*1.7),leaf.spin,.91*Math.sin(leaf.spin*.68));
      part.scale.setScalar(leaf.weight);
      part.updateMatrix();
      mesh.setMatrixAt(mesh.count++,part.matrix);
    },
    finish(){
      if(!mesh)return;
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

import {Box3,Frustum,Matrix4,Vector3} from 'three';
import {prepareOrientation} from './block-orientation.js';
import {occludedInstances} from './block-occlusion.js';

// Compact only the rendering copy. Original picking IDs, shadow casters,
// animated objects and the room-cutaway graph stay completely independent.
// The atlas layer must move with its matrix and paint at every permutation.
export function compactBlocks(hidden){
  const saved=[];
  for(const [mesh,mask] of hidden){
    const first=mask.indexOf(1);
    if(first===-1)continue;
    const streams=[mesh.instanceMatrix,mesh.instanceColor,
      ...Object.values(mesh.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)].filter(Boolean);
    const count=mesh.count;
    const snapshots=streams.map(a=>a.array.slice(first*a.itemSize));
    let dest=first;
    for(let i=first+1;i<count;i++){
      if(mask[i])continue;
      for(const {array,itemSize} of streams)
        array.copyWithin(dest*itemSize,i*itemSize,(i+1)*itemSize);
      dest++;
    }
    mesh.count=dest;
    for(const stream of streams)stream.needsUpdate=true;
    saved.push({mesh,count,first,streams,snapshots});
  }
  return ()=>{
    for(const {mesh,count,first,streams,snapshots} of saved){
      mesh.count=count;
      for(let i=0;i<streams.length;i++){
        const stream=streams[i];
        stream.array.set(snapshots[i],first*stream.itemSize);
        stream.needsUpdate=true;
      }
    }
  };
}

// A cell straddling the viewport can include hundreds of buildings on a
// different island. Reject only complete boxes outside the padded frustum.
// Do not pay for per-instance work on fully visible or fully clipped cells.
function* clipEdges(hidden,projection){
  const volume=new Frustum().setFromProjectionMatrix(projection);
  for(const plane of volume.planes)plane.constant+=1;
  const matrix=new Matrix4(),extent=new Box3(),local=new Box3();
  for(const [mesh,mask] of hidden){
    const sphere=mesh.boundingSphere;
    if(!sphere||!volume.intersectsSphere(sphere)||
       volume.planes.every(p=>p.distanceToPoint(sphere.center)>=sphere.radius))continue;
    const offset=mesh.geometry.getAttribute('groveOffset');
    local.setFromBufferAttribute(mesh.geometry.attributes.position);
    // Summer broadens leafy crowns by 4.9%. Pad the fully grown plant
    // before its transform, then keep the wind margin in world units.
    if(offset)local.expandByScalar(.04);
    for(let i=0;i<mesh.count;i++){
      if(i%128===0)yield;
      if(mask[i])continue;
      mesh.getMatrixAt(i,matrix);
      if(offset){
        matrix.elements[12]+=offset.getX(i);
        matrix.elements[13]+=offset.getY(i);
        matrix.elements[14]+=offset.getZ(i);
      }
      extent.copy(local).applyMatrix4(matrix.premultiply(mesh.matrixWorld));
      if(offset)extent.expandByScalar(.55);
      if(!volume.intersectsBox(extent))mask[i]=1;
    }
  }
}

// Only a stationary orthographic overview can share one occlusion solution.
// On a turn, lens change or cutaway restore the full draw BEFORE rendering.
// Never wait on a GPU query or apply a partially prepared visibility set.
export function overviewVisibility(blocks,invalidate,enqueue){
  const back=new Vector3(),position=new Vector3(),projection=new Matrix4();
  // The silhouette changes with every gust. Only clip complete plant
  // bounds at the viewport edge, never test them as rigid faces or walls.
  const rigid=blocks.children.filter(m=>!m.userData.grove);
  const groves=blocks.children.filter(m=>m.userData.grove);
  const batches=rigid.filter(m=>m.isInstancedMesh);
  let state,queued=false,orient;
  function* scan(direction,near,view){
    // The normals and bounds are independent of the view. Build them once
    // from the complete copies, before the first instance permutation.
    if(!orient)orient=yield* prepareOrientation(rigid);
    const hidden=yield* occludedInstances(batches,direction,near-1);
    for(const grove of groves)hidden.set(grove,new Uint8Array(grove.count));
    yield* clipEdges(hidden,view);
    return hidden;
  }
  function prepare(deadline){
    queued=false;
    if(!state||state.restore)return;
    const start=performance.now();
    const budget=deadline&&!deadline.didTimeout?Math.min(3,Math.max(1,deadline.timeRemaining()-1)):3;
    do{
      const result=state.work.next();
      if(result.done){
        const restoreFaces=orient(state.back);
        const restoreInstances=compactBlocks(result.value);
        state.restore=()=>{restoreInstances();restoreFaces();};
        state.work=null;
        invalidate();
        return;
      }
    }while(performance.now()-start<budget);
    queued=true;
    enqueue(prepare);
  }
  return camera=>{
    const active=camera?.isOrthographicCamera && camera.getWorldDirection(back).negate().y>.1;
    if(active){
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(state?.view.equals(projection))return;
    }
    state?.restore?.();
    state=null;
    if(!active)return;
    const view=projection.clone(),direction=back.clone();
    const near=camera.getWorldPosition(position).dot(back)-camera.near;
    state={view,back:direction,work:scan(direction,near,view)};
    if(!queued){
      queued=true;
      enqueue(prepare);
    }
  };
}

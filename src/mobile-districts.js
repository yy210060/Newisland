import { Box3, Matrix4, Sphere } from 'three';
import { overviewBlocks, usesNativeFrustum } from './overview-blocks.js';
import { overviewVisibility } from './overview-visibility.js';
import { mobileGroundView } from './mobile-ground.js';

const sphere=new Sphere(),matrix=new Matrix4(),extent=new Box3();
const bounds=new WeakMap();

// Three normally surrounds the entire instance batch with one sphere.
// Long facades and scattered planters can straddle a corner of the screen
// even though all their parts are outside. Only check these smaller boxes
// for partially visible spheres, also during the independent shadow pass.
function partitions(mesh){
  const groups=[];
  const geometry=mesh.geometry;
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    extent.copy(geometry.boundingBox).applyMatrix4(matrix);
    if(i%5===0)groups.push(new Box3());
    groups[groups.length-1].union(extent);
  }
  // Leave room for wind-driven foliage and the canopy fabric.
  for(const box of groups)box.expandByScalar(mesh.userData.districtBatch);
  const entry={groups,geometry,count:mesh.count,version:mesh.instanceMatrix.version};
  bounds.set(mesh,entry);
  return entry;
}

function intersects(frustum){
  sphere.copy(this.boundingSphere).applyMatrix4(this.matrixWorld);
  let partial=false;
  for(const plane of frustum.planes){
    const distance=plane.distanceToPoint(sphere.center);
    if(distance < -sphere.radius)return false;
    if(distance < sphere.radius)partial=true;
  }
  if(!partial)return true;
  let entry=bounds.get(this);
  if(!entry || entry.geometry!==this.geometry || entry.version!==this.instanceMatrix.version ||
     entry.count!==this.count)entry=partitions(this);
  for(const box of entry.groups){
    if(frustum.intersectsBox(extent.copy(box).applyMatrix4(this.matrixWorld)))return true;
  }
  return false;
}

const idle=callback=>globalThis.requestIdleCallback
  ? globalThis.requestIdleCallback(callback,{timeout:500}) : setTimeout(callback,16);

export function mobileDistricts(landmarks,grounds,invalidate,enqueue=idle){
  let active='original',far=false,queued=false,remaining=0,collected=false;
  let city,visibility;
  function districtVisibility(frustum) {
    if (city?.blocks.visible && city.sources.has(this)) return false;
    return intersects.call(this,frustum);
  }
  const districts=[],surfaces=[];
  function collect(){
    collected=true;
    landmarks.traverse(mesh=>{
      if(mesh.isInstancedMesh&&mesh.userData.districtBatch&&mesh.boundingSphere&&
         usesNativeFrustum(mesh))districts.push(mesh);
    });
    for(const group of grounds.values()){
      const mesh=group.children[0];
      if(mesh?.geometry.userData.tidalStart!=null)surfaces.push({mesh,full:mesh.geometry});
    }
    remaining=surfaces.length;
  }
  function select(){
    for(const {mesh,full,overview} of surfaces)mesh.geometry=far&&overview?overview:full;
  }
  function prepare(deadline){
    queued=false;
    if(!far)return;
    const start=performance.now();
    do{
      const record=surfaces[--remaining];
      record.overview=mobileGroundView(record.full);
    }while(remaining&&performance.now()-start<3&&(!deadline||deadline.timeRemaining()>2));
    if(remaining){
      queued=true;
      enqueue(prepare);
    }else{
      select();
      invalidate();
    }
  }
  return (handset,scale,force=false,wholeCity=false,desktopBatches=false,camera=null)=>{
    // Called after districtDetail has selected the distant shapes. Do not
    // keep using this copy when a cutaway switches off the district batches.
    const overviewCity=wholeCity && (handset||desktopBatches) && !force && scale < 1.30;
    if (overviewCity && !city) {
      city=overviewBlocks(landmarks,districtVisibility,!!camera);
      visibility=overviewVisibility(city.blocks,invalidate,enqueue);
    }
    if (city) {
      city.blocks.visible=overviewCity;
      visibility(overviewCity?camera:null);
    }
    const enabled=handset&&!force;
    const overview=enabled&&scale<(far?1.52:1.30);
    // Desktop opts into the exact same static draws only. Keep its original
    // terrain and native frustum handling for all non-packed geometry.
    const mode=enabled?'handset':overviewCity?'packed':'original';
    if(mode===active&&overview===far)return;
    if(!collected)collect();
    if(active!==mode){
      active=mode;
      for(const mesh of districts){
        const needed=enabled||(overviewCity&&city.sources.has(mesh));
        if(needed&&usesNativeFrustum(mesh))mesh.intersectsFrustum=districtVisibility;
        if(!needed&&mesh.intersectsFrustum===districtVisibility)delete mesh.intersectsFrustum;
      }
    }
    far=overview;
    if(remaining&&!queued&&far){
      queued=true;
      enqueue(prepare);
    }
    // Commit the complete set at once, never change the geometry while
    // zoomed in, in an exhibit or after switching back to desktop.
    if(!far||!remaining)select();
  };
}

import { InstancedMesh, Matrix4, Frustum, Sphere, Vector3, DynamicDrawUsage } from 'three';
import { uprightView } from './map-undersides.js';

// The primary meshes remain complete at all times for camera collisions,
// picking and the light schedule. A child inherits its parent's day/night
// visibility even when the parent itself fails the renderer's frustum test.
export function lampView(fixtures) {
  const volume=new Frustum(), projection=new Matrix4(), last=new Matrix4();
  const direction=new Vector3(), matrix=new Matrix4();
  const rows=fixtures.filter(mesh=>mesh.count).map(source=>{
    const shape=source.geometry, capless=uprightView(source,shape);
    if(!shape.boundingSphere)shape.computeBoundingSphere();
    const bounds=Array.from({length:source.count},(_,i)=>{
      source.getMatrixAt(i,matrix);
      return new Sphere().copy(shape.boundingSphere).applyMatrix4(matrix);
    });
    const view=new InstancedMesh(shape,source.material,source.count);
    view.instanceMatrix.setUsage(DynamicDrawUsage);
    view.name='street-lamp-view';
    view.userData.walkLeaf=true;
    view.frustumCulled=false;
    view.visible=false;
    view.raycast=()=>{};
    source.add(view);
    const test=source.intersectsFrustum;
    source.intersectsFrustum=function(frustum){
      return !view.visible && test.call(this,frustum);
    };
    return {source,view,shape,capless,bounds,ids:new Int32Array(source.count).fill(-1)};
  });

  let active=false, overhead=false;
  return (camera,wide=false)=>{
    if(!camera){
      if(active)for(const {view} of rows)view.visible=false;
      active=false;
      return;
    }
    // Street lights are fixed in world coordinates. Skip the scan for a
    // stationary camera, and avoid another upload while the same lights fit.
    const top=wide && camera.isOrthographicCamera && camera.getWorldDirection(direction).y<-.1;
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(active && last.equals(projection) && overhead===top)return;
    active=true;
    overhead=top;
    last.copy(projection);
    volume.setFromProjectionMatrix(projection);
    for(const plane of volume.planes)plane.constant+=.05;
    for(const {view,source,bounds,shape,capless,ids} of rows){
      view.visible=true;
      view.geometry=top?capless:shape;
      let count=0,changed=false;
      for(let i=0;i<bounds.length;i++){
        if(!volume.intersectsSphere(bounds[i]))continue;
        if(ids[count]!==i){
          source.getMatrixAt(i,matrix);
          view.setMatrixAt(count,matrix);
          ids[count]=i;
          changed=true;
        }
        count++;
      }
      view.count=count;
      if(changed)view.instanceMatrix.needsUpdate=true;
    }
  };
}

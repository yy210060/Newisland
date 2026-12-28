import {Sphere,Vector3} from 'three';

// A distant edge of Tideport may peek into a narrow viewport while both
// exhibits are still offscreen. Use padded bounds for the exhibits themselves.
// Explicit trips prefetch both before the camera moves, even in still mode.
export function viewAssets(entries){
  const waiting=entries.map(([mount,load,radius])=>({
    bounds:new Sphere(mount.getWorldPosition(new Vector3()),radius),load
  }));
  function request(frustum){
    for(let i=waiting.length-1;i>=0;i--){
      const item=waiting[i];
      if(frustum&&!frustum.intersectsSphere(item.bounds))continue;
      waiting.splice(i,1);
      item.load().catch(()=>{ /* Optional display. The rest of the port remains usable. */ });
    }
  }
  return {request,get pending(){return waiting.length>0;}};
}

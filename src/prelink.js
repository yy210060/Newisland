import {skipDarkLamps} from './stable-lights.js';
import {Group} from 'three';

// Queue programs before uploading the many city meshes. Use the actual
// materials and lights. Never detach a mesh from its owner or duplicate
// geometry. A single representative leaf suffices per shared material.
export function programQueue(renderer,scene,camera){
  const queued=new WeakSet();
  let enabled=typeof renderer.compile==='function';
  return (...groups)=>{
    if(!enabled)return;
    const batch=new Group();
    for(const group of groups)group.traverseVisible(object=>{
      if(!object.isMesh||object.children.length||!object.material||object.material.visible===false)return;
      if(queued.has(object.material)||object.count===0)return;
      queued.add(object.material);
      skipDarkLamps(object.material);
      batch.children.push(object);
    });
    if(!batch.children.length)return;
    try{
      renderer.compile(batch,camera,scene);
      renderer.getContext().flush();
    }catch{
      // Some drivers reject speculative linking. The normal draw will
      // prepare missing programs as needed, including on the first frame.
      enabled=false;
    }
  };
}

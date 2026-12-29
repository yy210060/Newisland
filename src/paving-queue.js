import {Frustum,Matrix4,Sphere,Vector3} from 'three';

function later(work) {
  if (globalThis.requestIdleCallback) requestIdleCallback(work,{timeout:450});
  else setTimeout(work,24);
}

// A hidden plot can wait until after the first picture. Recheck the actual
// projection (including free flight and pinch zoom) before EVERY draw until
// the backlog drains. A direct visit or cutaway always bypasses the queue.
export function pavingQueue(finish,enqueue=later) {
  const waiting=new Map(), view=new Frustum(), projection=new Matrix4();
  let complete=false;
  function ensure(id) {
    const task=waiting.get(id);
    if (!task) return;
    task.paint();
    waiting.delete(id);
  }
  function next() {
    if (waiting.size) ensure(waiting.keys().next().value);
    if (waiting.size) enqueue(next);
    else if (!complete) {
      complete=true;
      finish();
    }
  }
  return {
    add({id,x,z,radius,along},paint) {
      const limit=radius*Math.max(1,along??1)*1.25+2;
      waiting.set(id,{paint,bounds:new Sphere(new Vector3(x,1,z),limit)});
    },
    ensure,
    beforeDraw(camera) {
      if (!waiting.size) return;
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for (const [id,task] of waiting) if (view.intersectsSphere(task.bounds)) ensure(id);
    },
    afterDraw() {
      performance.mark('islands:offscreen-paving',{detail:{remaining:waiting.size}});
      if (waiting.size) enqueue(next);
      else next();
    }
  };
}

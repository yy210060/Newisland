// Keep the original runs on their local model, independent of the batches
// used for rendering. The coordinate arrays are collected only for fixed
// balustrades, never for moving doors, lights or decorative understructure.
export const railRuns = new WeakMap();

export function recordRail(owner, a, b, width=.06, rise=0) {
  let runs=railRuns.get(owner);
  if (!runs) railRuns.set(owner,runs=[]);
  const x=a.x??a[0], y=a.y??a[1], z=a.z??a[2];
  const u=b.x??b[0], v=b.y??b[1], w=b.z??b[2];
  runs.push([x,y+rise,z,u,v+rise,w,width]);
}

export function attachRails(model, builder) {
  const runs=railRuns.get(builder);
  if (runs) railRuns.set(model,runs);
  return model;
}

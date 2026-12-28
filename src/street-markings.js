// Work in the coordinates of each actual street, not in camera pixels.
// A walkway that ends on a road centre line is a platform approach, not
// a through crossing. Short parallel stretches must stay unpainted too.
export function crossingSites({vehicle, walks}) {
  if (!vehicle || vehicle.service) return [];
  const sites = [];
  const road = vehicle.line;
  for (const walk of walks) for (const line of walk.lines) {
    let before = 0;
    const lengths = line.map(([x,z],i) => i ? Math.hypot(x-line[i-1][0],z-line[i-1][1]) : 0);
    const total = lengths.reduce((sum,v) => sum+v,0);
    for (let j=1; j<line.length; j++) {
      const [a,b] = line[j-1], u = line[j][0]-a, v = line[j][1]-b;
      before += lengths[j-1];
      for (let i=1; i<road.length; i++) {
        const [x,z] = road[i-1], dx = road[i][0]-x, dz = road[i][1]-z;
        const det = dx*v - dz*u;
        if (Math.abs(det) < .0001 || Math.abs(det) < .36*Math.hypot(dx,dz)*lengths[j]) continue;
        const along = ((a-x)*v - (b-z)*u)/det;
        const step = ((a-x)*dz - (b-z)*dx)/det;
        if (along<0 || along>1 || step<0 || step>1) continue;
        const run = before + step*lengths[j];
        if (Math.min(run,total-run) < vehicle.width/2) continue;
        const cx = x+along*dx, cz = z+along*dz;
        if (sites.some(s=>Math.hypot(s.x-cx,s.z-cz)<2)) continue;
        sites.push({x:cx,z:cz,angle:Math.atan2(dz,dx),width:Math.min(walk.width,1.18),span:vehicle.width-.35});
      }
    }
  }
  return sites;
}

// White paint uses the common area of the stripe and tyre channels.
// Clear the original markings across the crossing before stamping the
// bars, so the centre stripe does not show through between them.
export function roadPaint(vehicle,sites,stops) {
  const bends=[];
  const road=vehicle.line;
  // The coastal ring has several tight corners. Mark the outside edge
  // only, leaving the central lane and both passenger stops clear.
  for (let i=3; i<road.length-3; i++) {
    const [x,z]=road[i], [ax,az]=road[i-3], [bx,bz]=road[i+3];
    const dx=x-ax, dz=z-az, ex=bx-x, ez=bz-z;
    const turn=(dx*ez-dz*ex)/(Math.hypot(dx,dz)*Math.hypot(ex,ez)||1);
    if (Math.abs(turn)<.135 || sites.some(s=>Math.hypot(s.x-x,s.z-z)<1.83) ||
      stops.some(stop=>Math.hypot(stop.x-x,stop.z-z)<2.65) ||
      bends.some(p=>Math.hypot(p.x-x,p.z-z)<1.38)) continue;
    bends.push({x,z,side:-Math.sign(turn),angle:Math.atan2(bz-az,bx-ax)});
  }
  return ctx=>{
    for (const {x,z,angle,width,span} of sites) {
      ctx.save();
      ctx.translate(x,z);
      ctx.rotate(angle);
      ctx.globalCompositeOperation='destination-out';
      ctx.fillRect(-width*.77,-vehicle.width*.5,width*1.54,vehicle.width);
      ctx.globalCompositeOperation='source-over';
      for(let i=-2;i<=2;i++)ctx.fillRect(-width/2,(i-.28)*span/5,width,span*.112);
      ctx.restore();
    }
    for(const {x,z,side,angle} of bends){
      ctx.save();
      ctx.translate(x,z);
      ctx.rotate(angle);
      for(const offset of [-.31,0,.31])
        ctx.fillRect(offset-.101,side*(vehicle.width*.5-.157)-.046,.202,.092);
      ctx.restore();
    }
  };
}

// The exhibition is a separate visitor destination, outside the eleven-stop
// course, the resident graph and the protected memorial zone.
export const observatory = Object.freeze({
  id:'observatory',name:'世界人權觀測島',x:44,z:-90,radius:12,along:1,
  seed:137,color:'#67e2cf',labelZ:9.3
});
export const globeLanding = {x:observatory.x,y:1.7,z:observatory.z+9.6,area:observatory.id,heading:0,pitch:.54};
export function onObservatory(x,z) {
  const u=x-observatory.x,v=z-observatory.z;
  return v>=.6 && (v>=5.55 || Math.abs(u)<=5) && u*u+v*v<=11.25**2;
}

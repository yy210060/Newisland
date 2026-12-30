// Local ridge endpoints, horizontal radius and rise. The zero-slope skirts
// stop before the ring paths, courts and motor approaches.
const ridges={
  soochow:[[-7.5,-12.5,-4.75,-13.75,2.55,1.47],[12,-8,14.75,-3.75,2.36,1.16],[-6.75,13.75,-3,14.25,2.28,.82],[-13.25,-2.75,-13,-2,2.1,.77]],
  gender:[[4.5,-2.75,3.75,-1,1.55,.53],[-11,-2.5,-10.5,-.75,1.76,.87]],
  justice:[[-10.75,2,-9.5,4.75,1.55,.9],[5.5,-9,2.5,-9.5,1.53,.78]],
  migration:[[-1.5,-10.25,-1,-10,1.98,.74],[9,6,8.5,6.3,1.82,.54],[-9.75,2.25,-9.5,2,1.73,.61]],
  disability:[[2.5,-2.75,.5,-.5,2.01,.46],[2.5,-2.75,4.5,-.75,1.85,.36],[6,8.5,5.4,8.1,1.75,.6]],
  children:[[-9.25,-5.75,-7.5,-6.75,1.68,.77],[3,11,2.6,10.5,2.03,.83],[-2,-.75,-1.75,-3.75,1.38,.49]],
  expression:[[10.25,-4.5,10,-4,3.1,1.58],[-3,-2.75,-2.25,.75,1.55,.64],[-11.25,-3,-11,-3,1.93,.95]],
  labor:[[-2.75,9.75,-.75,10.5,1.84,.84],[-1.25,-2.5,-1.25,-2,2.14,.56],[9.5,-5.5,9,-5,1.87,.89]],
  indigenous:[[11.5,-2.25,11.25,-4.25,1.92,1.31],[-9.25,-6,-10.5,-4.25,1.73,1.13],[-5.5,-8.5,-4.5,-9.25,1.5,.84]],
  housing:[[-2,-2.5,-1.5,-.25,1.94,.72],[-10.25,2,-8.5,5.25,1.1,.58]],
  environment:[[-8.75,-6.5,-8.5,-6.5,1.6,.95],[-7.75,6.25,-7.5,6,1.39,.65],[-1.25,10,-1,10,1.5,.73]],
  plaza:[[-13.25,2.25,-13,2,2.66,1.21],[7.75,-10.25,7.5,-10,2.51,1.35],[2.75,11.5,2,11,2.22,.82]],
  'care-island':[[12.5,-8,14,-5.75,2.37,1.11],[-4,13.75,-1.5,13,2.18,.89],[-13.75,-2.75,-13.5,-2.5,2.55,1.04]],
  'learning-island':[[-15.25,2.5,-13,4.25,2.46,1.38],[4.25,-5,3.25,-2.25,2.25,.79],[8.25,-11.75,8,-11,2.63,1.32]],
  'leisure-island':[[-4.75,.75,-6.75,1,2.12,.85],[-3,-13.5,-3.5,-13,2.58,1.52],[11.5,7.75,11,7.5,2.55,1.31],[-8.25,10.75,-8,10,2.29,.96]],
  'civic-services-island':[[-14.75,3.75,-14,4,2.5,.95],[8,-12.25,8,-12,2.49,1.25],[1.75,-6.7,2.5,-7,2.42,1.05],[-2.5,-4.25,-2,-4,2.38,.78]],
  'mall-island':[[14,-8.75,16,-3,2.54,1.41],[-15.75,-3.25,-13.5,-8.25,2.36,1.09],[-7,-4.25,-7,-3.75,2.85,.68],[-8.75,12,-8,11.75,2.48,.99]],
  'housing-services-island':[[.75,-2.25,3,-2.25,2.37,.81],[-14,-2,-14.5,1.5,2.1,1.32],[-14.5,1.5,-13.5,3.75,2.05,.84],[-2.75,11.5,-2.35,11.25,2.16,.78]]
};
// Outer banks move with the expanded shoreline. Keep the inland
// mounds at the original courtyard centres, clear of the new ring roads.
const bankScale={
 soochow:1.14,gender:1.08,justice:1.17,migration:1.15,children:1.08,expression:1.10,
 labor:1.11,indigenous:1.10,housing:1.17,environment:1.11,plaza:1.12,
 'care-island':1.13,'learning-island':1.15,'leisure-island':1.15,
 'housing-services-island':1.25,'mall-island':1.17,'civic-services-island':1.12
};
for(const [id,k] of Object.entries(bankScale)){
 for(const bank of ridges[id]){
   if(Math.hypot(bank[0],bank[1])<8.5)continue;
   for(let i=0;i<4;i++)bank[i]*=k;
 }
}
export const hasRelief=id=>!!ridges[id];
export const ridgesFor = id => ridges[id] ?? [];
// Compute the two staggered summits once. Most samples in the ground
// texture lie outside every bank, so reject those before projecting.
const profiles = Object.fromEntries(Object.entries(ridges).map(([id,rows]) => [id,
  rows.map(([a,b,u,v,r,h]) => {
    const dx=u-a, dz=v-b, length=Math.hypot(dx,dz);
    const hand=Math.sin(2*a+b)>0 ? 1 : -1;
    const summit = (along,across) => [a+(dx*along-dz*across)/length, b+(dz*along+dx*across)/length];
    return {a,b,dx,dz,h,rr:r*r,span:dx*dx+dz*dz,
      x0:Math.min(a,u)-r,x1:Math.max(a,u)+r,z0:Math.min(b,v)-r,z1:Math.max(b,v)+r,
      peak:summit(length*.17-r*.08,r*.14*hand),
      spur:summit(length*.81+r*.16,-r*.23*hand)};
  })
]));

export function relief(id,x,z){
  const ranges=profiles[id];
  if(!ranges)return 0;
  let height=0;
  for(const row of ranges){
    if(x<row.x0 || x>row.x1 || z<row.z0 || z>row.z1)continue;
    const {a,b,dx,dz,rr,h,span}=row;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/span));
    const d=((x-a-t*dx)**2+(z-b-t*dz)**2)/rr;
    if(d>=1)continue;
    const crown=h*(1-d)**2*(1-.27*t+.08*Math.sin(x*1.8+z));
    // Compact support keeps the old skirt and street heights intact.
    const peak=((x-row.peak[0])**2+(z-row.peak[1])**2)/(rr*.56);
    const spur=((x-row.spur[0])**2+(z-row.spur[1])**2)/(rr*.38);
    const profile=.38*Math.max(0,1-peak)**2+.29*Math.max(0,1-spur)**2;
    height=Math.hypot(height,crown*(1+profile));
  }
  // Cut a level notch in the western ridge for the courthouse circuit.
  // The inset spans the neighbouring half-unit terrain vertices, too.
  if(id==='justice' && x<-7.5 && height) {
    const edge=Math.max(0,Math.abs(z-3.74)-.76,Math.abs(x+10.26)-1.05);
    const t=Math.min(1,edge/.85);
    height*=t*t*(3-2*t);
  }
  if(id==='disability' && height) {
    // Ease the eastern ridge into the automatic entrance and bus stop.
    // Extend the flat plane by one terrain cell beyond the boarding path.
    const edge=Math.max(.94-x,x-5.93,-4.94-z,z+.56);
    const t=Math.min(1,Math.max(0,edge/1.03));
    height*=t*t*(3-2*t);
  }
  if((id==='learning-island'||id==='care-island')&&x<-10){
    // Level the western curb for the station path, feather back into the mound.
    const edge=Math.min(1,Math.max(0,(Math.abs(z)-1.68)/1.04));
    height*=edge*edge*(3-2*edge);
  }
  if(id==='civic-services-island'){
    // Cut the south face back at the public stair and ramp.
    const edge=Math.max(-1.95-x,x-4.42,z+4.25,-6.05-z);
    const fade=Math.min(1,Math.max(0,1-edge/1.54));
    if(x>=-2.15 && x<=4.72 && z>=-6.15) return Math.min(.43,height+.43*fade)*Math.min(1,Math.max(0,(-z-3.88)*2.4));
    height=Math.max(height,.43*fade*fade*(3-2*fade));
  }
  return height;
}

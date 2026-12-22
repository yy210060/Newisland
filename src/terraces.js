// Coordinates are local to each island. Both routes start at the entrance
// and rejoin on the same paved apron, below the last riser.
export const terraces = {
  campus:{island:'soochow',lot:[0,-1,12.3,6.25],x:0,door:2.29,top:3.32,bottom:5.80,
    width:2.48,rise:.44,steps:5,first:1.94,last:4.65,runZ:2.77,gap:1.23,
    wall:'#ad7760',cap:'#ebc99c',rail:'#396a63'},
  'justice-portico':{island:'justice',lot:[-.5,-2.35,7.48,4.65],x:-.5,door:.35,top:1.03,bottom:2.54,
    width:1.55,rise:.24,steps:3,first:.82,last:2.28,runZ:.61,gap:.98,
    wall:'#99878a',cap:'#e6dccc',rail:'#425871'},
  'villa-east':{island:'housing-services-island',lot:[4.1,2.65,4.98,4.02],x:2.72,door:4.74,top:5.68,bottom:7.35,
    width:1.46,rise:.34,steps:4,first:4.10,last:6.18,runZ:5.22,gap:1.18,
    wall:'#8c9482',cap:'#dfd6b5',rail:'#39706b'}
};
export const terraceBase=1.65;
export const levelFor=id=>terraces[id]?.rise??0;
export function entranceLine(t,ramp) {
  const {x,door,top,bottom,rise,steps,first,last,runZ,gap}=t;
  const y=terraceBase+rise, low=terraceBase;
  const path=[[x,y,door]];
  if(ramp) {
    const mid=y-rise/2;
    path.push([x,y,runZ],[first,y,runZ],[last,mid,runZ],[last+.52,mid,runZ],
      [last+.52,mid,runZ+gap],[last,mid,runZ+gap],[first,low,runZ+gap],
      [first-.33,low,runZ+gap],[first-.33,low,bottom],[x,low,bottom]);
  } else {
    path.push([x,y,top]);
    const run=(bottom-.32-top)/steps;
    for(let i=0;i<steps;i++){
      const h=y-(i+1)*rise/steps;
      path.push([x,h,top+(i+.30)*run],[x,h,top+(i+1)*run]);
    }
    path.push([x,low,bottom]);
  }
  return path;
}
export function treadHeight(t,z) {
  const n=Math.floor((z-t.top)*t.steps/(t.bottom-.32-t.top))+1;
  return terraceBase+t.rise*(1-Math.min(t.steps,Math.max(0,n))/t.steps);
}

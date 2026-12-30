// Coordinates are local to each island. Both routes start at the entrance
// and rejoin on the same paved apron, below the last riser.
export const terraces = {
  // A via list starts the paved path at the foot of the terrace, with
  // optional bends before the first existing street node.
  // The school walkway turns west, clear of the reserved lane to the south.
  school:{island:'learning-island',style:'school',lot:[-2.47,-4.125,6.48,2.35],
    x:-3.524,door:-2.76,lobbyZ:-3.02,top:-1.92,bottom:-.72,via:[[-5.78,-.72]],
    width:1.40,rise:.34,steps:3,first:-1.98,last:.08,runZ:-2.41,gap:1.12,
    wall:'#98654b',cap:'#e6c89b',rail:'#315b64'},
  hospital:{island:'care-island',style:'hospital',lot:[-1,-3.49,8.27,3.8],
    x:-3.4,door:-1.49,lobbyZ:-1.95,top:-.33,bottom:1.91,via:[],
    width:1.92,rise:.54,steps:6,first:-1.56,last:1.78,runZ:-.93,gap:1.50,
    wall:'#779997',cap:'#e0e6dd',rail:'#245860'},
  garden:{island:'leisure-island',style:'reading',lot:[3.5,-1.8,4.84,3.4],
    x:2.12,door:.04,top:1.18,bottom:3.23,via:[],
    width:1.54,rise:.42,steps:5,first:3.75,last:6.35,runZ:.58,gap:1.42,
    wall:'#876348',cap:'#dab886',rail:'#3d6051'},
  campus:{island:'soochow',lot:[0,-1,12.3,6.25],x:0,door:2.29,top:3.32,bottom:5.80,
    width:2.48,rise:.44,steps:5,first:2.06,last:4.75,runZ:2.81,gap:1.50,
    wall:'#ad7760',cap:'#ebc99c',rail:'#396a63'},
  'justice-portico':{island:'justice',lot:[-.5,-2.35,7.48,4.65],x:-.5,door:.35,top:1.13,bottom:2.54,
    width:1.55,rise:.24,steps:3,first:1.09,last:2.55,runZ:.61,gap:1.26,
    wall:'#99878a',cap:'#e6dccc',rail:'#425871'},
  'villa-east':{island:'housing-services-island',lot:[4.1,2.65,4.98,4.02],x:2.72,door:4.74,top:5.68,bottom:7.35,
    width:1.46,rise:.34,steps:4,first:4.27,last:6.35,runZ:5.23,gap:1.36,
    wall:'#8c9482',cap:'#dfd6b5',rail:'#39706b'}
};
// The switchback platform is wider than the original 1.06-unit
// slab. Its centre and both rail returns move with the outside edge.
export const turnWidth=1.38;
export const terraceBase=1.65;
export const levelFor=id=>terraces[id]?.rise??0;
// Landing to street, shared by the walking graph, lane mask and clearances.
export function terraceExit(t) {
  return [[t.x,t.bottom], ...(t.via ?? [])];
}

export function entranceLine(t,ramp) {
  const {x,door,top,bottom,rise,steps,first,last,runZ,gap}=t;
  const y=terraceBase+rise, low=terraceBase;
  const path=[[x,y,door]];
  if(ramp) {
    const mid=y-rise/2;
    path.push([x,y,runZ],[first,y,runZ],[last,mid,runZ],[last+turnWidth/2,mid,runZ],
      [last+turnWidth/2,mid,runZ+gap],[last,mid,runZ+gap],[first,low,runZ+gap],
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

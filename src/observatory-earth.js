// Natural Earth 1:110m land, public domain. TopoJSON distributed by world-atlas 2.
// https://github.com/topojson/world-atlas/blob/master/README.md
// Render a border-free geographic chart in one equirectangular projection.
// It is shared between the gallery sphere and the interactive orthographic map.
import topology from './observatory-land.json' with {type:'json'};

function continents(width){
  const {scale,translate}=topology.transform;
  const arcs=topology.arcs.map(arc=>{
    let a=0,b=0;
    return arc.map(([x,y])=>[
      ((a+=x)*scale[0]+translate[0]+180)*width/360,
      (90-(b+=y)*scale[1]-translate[1])*width/360
    ]);
  });
  const path=new Path2D();
  for(const geom of topology.objects.land.geometries){
    for(const polygon of geom.arcs)for(const ring of polygon){
      let start=true;
      for(const idx of ring){
        const points=idx<0?[...arcs[~idx]].reverse():arcs[idx];
        for(const [x,y] of points){
          if(start)path.moveTo(x,y);else path.lineTo(x,y);
          start=false;
        }
      }
      path.closePath();
    }
  }
  return path;
}
let texture;
export function earthChart(){
  if(texture)return texture;
  const canvas=document.createElement('canvas');
  const w=canvas.width=1536,h=canvas.height=w/2;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const coast=continents(w);
  function band(colors){
    const g=ctx.createLinearGradient(0,0,0,h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  ctx.fillStyle=band(['#266187','#104568','#116d86','#124267','#336e93']);
  ctx.fillRect(0,0,w,h);
  ctx.lineJoin='round';
  for(const [size,color] of [[25,'#75ffe710'],[11,'#66ffe324'],[5,'#79f9ec4f']]){
    ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke(coast);
  }
  ctx.fillStyle=band(['#f3f5e9','#90c1ad','#91cdb3','#dfc783','#68c3a2','#a8c79c','#82bca8','#e8e2c8','#eff7ff']);
  ctx.fill(coast,'evenodd');
  ctx.strokeStyle='#fcf8c2';ctx.lineWidth=1.15;ctx.stroke(coast);
  ctx.lineWidth=.85;
  for(let x=0;x<w;x+=w/24){
    ctx.strokeStyle=x===w/4?'#c5ffff60':'#c5ffff30';
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);
    if(x<h){ctx.moveTo(0,x);ctx.lineTo(w,x);}
    ctx.stroke();
  }
  texture=canvas;
  return canvas;
}

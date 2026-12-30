import {parkOrigin} from './play/site.js';
import {observatory} from './observatory-site.js';
import {Vector3} from 'three';
import {groundById,ranges} from './islands.js';
import {islandTopOutline} from './terrain.js';
import {streetLayout} from './street-layout.js';
import {places,placesById,buildingAccess} from './places.js';
import {interiorShell} from './interior-art.js';
import {bayBounds,legs} from './west-bay.js';
import {walkStops} from './walk-stops.js';
import {railPoint} from './rail-geometry.js';
import {forestAlignment} from './forest-alignment.js';
import {verandaSite} from './cat-routine.js';
import {readLocal,storeLocal} from './ui.js';
import {english,t} from './language.js';

const pref='atlas-walk-minimap';
const rides={bus:'西灣 B1 公車',train:'環島列車',forest:'阿里山列車',cable:'烏來纜車'};
const compass=english?['north','northeast','east','southeast','south','southwest','west','northwest']:
  ['北','東北','東','東南','南','西南','西','西北'];
export const headingName=yaw=>compass[Math.round(yaw*4/Math.PI+8)%8];

// Use the actual observer, including the detached anchor of a skipped wait.
// Keep the street marker on the feet in both first and third person.
export function observer(mode,anchor,view,walker,out){
  if(mode==='walk'){
    out.copy(walker.feet);
    return walker.heading;
  }
  if(!anchor || !rides[mode])return;
  out.setFromMatrixPosition(anchor.matrixWorld);
  const m=view.matrixWorld.elements;
  return Math.atan2(-m[8],m[10]);
}

function line(path,points,x=0,z=0){
  points.forEach((p,i)=>path[i?'lineTo':'moveTo'](x+(p.x??p[0]),z+(p.z??p[1])));
}

// Only rasterize the visitor's neighbourhood. Overscan gives the compositor
// room to pan the tile for many strides without another drawing pass.
function chart(ctx,ribbons){
  const roads=new Path2D(),rails=new Path2D(),land=new Map();
  for(const points of ribbons)line(roads,points);
  line(rails,Array.from({length:241},(_,i)=>railPoint(i/240)));
  const forest=ranges.find(r=>r.profile==='tashan');
  line(rails,forestAlignment.getSpacedPoints(96),forest.x,forest.z);
  const valley=ranges.find(r=>r.profile==='shamao');
  line(rails,[[-7.66,2.72],[9.35,2.72]],valley.x,valley.z);
  for(const points of legs)line(rails,points);
  const {west,north,east,south}=bayBounds;
  const hall=new Path2D();
  hall.roundRect(west,north,east-west,south-north,1);
  const {center,entry}=verandaSite();
  const bank=new Path2D();
  bank.roundRect(center.x-3.5,center.z-3.2,5.8,6.4,1.4);
  line(roads,[[.3,entry],[.3,0]],center.x,center.z);
  const stadium=new Path2D(),track=new Path2D(),courts=new Path2D();
  stadium.roundRect(parkOrigin.x-13,parkOrigin.z-16,26,32,2);
  track.roundRect(parkOrigin.x-10.3,parkOrigin.z-13,13,26,6.5);
  for(const z of [-10.35,0,10.35])courts.rect(parkOrigin.x+5.5,parkOrigin.z+z-4,6.4,8);
  const quay=new Path2D();
  quay.arc(observatory.x,observatory.z,observatory.radius,0,Math.PI*2);
  const regions=[...groundById.values(),...ranges];
  function district(g){
    if(land.has(g))return land.get(g);
    const rim=new Path2D(),paths=new Path2D();
    line(rim,islandTopOutline(g));
    rim.closePath();
    if(g.id && g.biome!=='memorial'){
      for(const {line:segment,reserved} of streetLayout(g).protectedRoutes)
        if(!reserved)line(paths,segment,g.x,g.z);
    }
    const data={rim,paths};
    land.set(g,data);
    return data;
  }
  function stroke(path,width,color){
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(path);
  }
  function fill(path,color){ctx.fillStyle=color;ctx.fill(path);}
  function dot(x,z,r,paint){
    ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);
    ctx.fillStyle=paint;ctx.fill();
  }
  return (x,z,width,inside,contrast)=>{
    const ink=contrast?'#081e32':'#214964',paper=contrast?'#fff':'#fffae9';
    const road=contrast?ink:'#588278';
    const size=ctx.canvas.width,k=size/width;
    ctx.setTransform(k,0,0,k,size/2-x*k,size/2-z*k);
    ctx.fillStyle=contrast?'#dee9f1':'#317790';
    ctx.fillRect(x-width/2,z-width/2,width,width);
    ctx.lineJoin=ctx.lineCap='round';
    const visible=(p,r)=>Math.abs(p.x-x)<width/2+r&&Math.abs(p.z-z)<width/2+r;
    const nearby=regions.filter(g=>visible(g,g.radius*Math.max(1,g.along)*1.2)).map(district);
    const ground=contrast?'#fff':'#cbe2b7';
    for(const {rim} of [...nearby,{rim:hall},{rim:bank},{rim:quay},{rim:stadium}]){
      if(contrast)stroke(rim,.72,ink);
      else {stroke(rim,2.4,'#79c4c9');stroke(rim,.85,paper);}
      fill(rim,ground);
    }
    if(visible(parkOrigin,22)){
      stroke(track,3.4,contrast?ink:'#b15a45');stroke(track,.22,paper);
      stroke(courts,.48,ink);fill(courts,contrast?paper:'#74c4cb');
    }
    if(visible(observatory,12)){
      const {x:u,z:v}=observatory;
      ctx.fillStyle=contrast?'#fff':'#c8966d';
      ctx.beginPath();ctx.arc(u,v,11.5,Math.PI,2*Math.PI);ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=.48;ctx.stroke();
      dot(u,v+2.8,2.15,ink);dot(u,v+2.8,1.6,paper);dot(u,v+2.8,1,contrast?ink:'#137473');
    }
    stroke(rails,1.55,ink);
    ctx.setLineDash([1.4,1.35]);stroke(rails,.78,paper);ctx.setLineDash([]);
    const paths=[roads,...nearby.map(n=>n.paths)];
    for(const path of paths)stroke(path,contrast?.96:1.54,road);
    if(!contrast)for(const path of paths)stroke(path,.94,paper);
    for(const p of places){
      const g=groundById.get(p.island);
      if(!g || !visible(g,g.radius+3) || !p.interior)continue;
      const {local:[u,v],size:[w,d]}=interiorShell(p);
      const left=g.x+u-w/2,top=g.z+v-d/2;
      ctx.fillStyle=contrast?'#fff':'#d0945d';
      ctx.fillRect(left,top,w,d);
      ctx.lineWidth=.36;ctx.strokeStyle=ink;ctx.strokeRect(left,top,w,d);
      if(inside===p.id){
        // Close scale while indoors. The break in the wall and green
        // threshold show the same exit that takes you back to the street.
        ctx.fillStyle=paper;ctx.fillRect(left+.18,top+.18,w-.36,d-.36);
        const [u]=buildingAccess(p).door;
        ctx.fillStyle=contrast?ink:'#006653';
        ctx.fillRect(g.x+u-.69,top+d-.21,1.38,.76);
        ctx.fillStyle=paper;ctx.fillRect(g.x+u-.48,top+d-.26,.96,.57);
      }
    }
    for(const {point:p,kind} of walkStops){
      if(!visible(p,2))continue;
      dot(p.x,p.z,1.65,ink);dot(p.x,p.z,1.18,paper);
      if(kind==='train')dot(p.x,p.z,.71,ink);
      else {ctx.fillStyle=contrast?ink:'#ad4526';ctx.fillRect(p.x-.7,p.z-.7,1.4,1.4);}
    }
  };
}

export function walkMinimap(tray,walker,ribbons,room,on){
  const button=document.createElement('button');
  button.id='walk-minimap';
  button.type='button';
  button.innerHTML=`<span id="walk-chart" aria-hidden="true">
    <canvas width="480" height="480"></canvas>
    <svg class="walk-fix" viewBox="0 0 64 64" fill="none">
      <path fill="#ffee9b" opacity=".46" d="M32 32 13 7Q32 -6 51 7Z"/>
      <path stroke="#153546" stroke-width="6" stroke-linejoin="round" d="M32 22 39 40 32 37 25 40Z"/>
      <path fill="currentColor" stroke="white" stroke-width="2.5" stroke-linejoin="round" d="M32 22 39 40 32 37 25 40Z"/>
    </svg>
    <b>N</b><i></i>
  </span><svg class="walk-folded" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
    <path d="M2 5 9 2 15 5 22 2V19L15 22 9 19 2 22ZM9 2V19M15 5V22"/>
  </svg>`;
  const panel=button.firstElementChild,canvas=panel.firstElementChild,fix=canvas.nextElementSibling;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)return ()=>{};
  const bar=tray.querySelector('.walk-bar'),pad=tray.querySelector('#walk-pad');
  const p=new Vector3();
  let paint,x,z,width,contrast,inside,lastX,lastZ,lastAngle,label,opened=readLocal(pref,true);
  button.setAttribute('aria-controls',panel.id);
  bar.after(button);
  function layout(){
    const box=tray.getBoundingClientRect(),top=bar.getBoundingClientRect(),bottom=pad.getBoundingClientRect();
    const size=Math.min(166,Math.max(110,box.width*.28));
    const y=top.left-box.left>=size+18?top.top:top.bottom+7;
    button.style.top=(y-box.top)+'px';
    button.style.setProperty('--mini-size',Math.max(44,Math.min(size,(bottom.height?bottom.top:box.bottom)-y-10))+'px');
  }
  const observerSize=new ResizeObserver(layout);
  for(const el of [tray,bar,pad])observerSize.observe(el);
  function render(){
    panel.hidden=!opened;
    button.lastElementChild.toggleAttribute('hidden',opened);
    button.setAttribute('aria-expanded',String(opened));
    button.title=opened?(english?'Collapse minimap':'收合小地圖'):(english?'Show minimap':'展開小地圖');
    button.setAttribute('aria-label',button.title);
    label=undefined;
  }
  render();
  on(button,'click',()=>{
    opened=!opened;
    storeLocal(pref,opened);
    render();
    if(opened)draw();
  });
  let angle,mode,bearing;
  function draw(){
    if(angle===undefined)return;
    const active=mode==='walk'?room():null;
    const high=document.documentElement.classList.contains('high-contrast');
    const span=active?18:mode==='walk'?57:82;
    const extent=span*1.5;
    if(!paint || width!==extent || inside!==active || contrast!==high ||
        Math.max(Math.abs(x-p.x),Math.abs(z-p.z))>=span*.24){
      x=p.x;z=p.z;width=extent;inside=active;contrast=high;
      paint??=chart(ctx,ribbons);
      paint(x,z,width,inside,contrast);
      lastX=undefined;
    }
    if(lastX!==p.x||lastZ!==p.z){
      canvas.style.transform='translate('+100*(x-p.x)/width+'%,'+100*(z-p.z)/width+'%)';
      lastX=p.x;lastZ=p.z;
    }
    if(lastAngle!==angle){
      fix.style.transform='rotate('+angle+'rad)';
      lastAngle=angle;
    }
    const site=rides[mode]??placesById.get(inside)?.name??groundById.get(walker.area)?.name??
      (walker.area===observatory.id?observatory.name:walker.area==='west-bay'?'西灣轉運中心':'九份豎崎路');
    const facing=headingName(angle);
    if(site!==label||bearing!==facing){
      label=site;bearing=facing;
      button.setAttribute('aria-label',button.title+' · '+t(site)+(english?', facing '+facing+' · North up':'，面向'+facing+'，上方為北'));
    }
  }
  walker.updateMap=(shot,anchor,view)=>{
    mode=shot;
    angle=observer(shot,anchor,view,walker,p);
    if(opened)draw();
  };
  return ()=>{
    delete walker.updateMap;
    observerSize.disconnect();
    button.remove();
    canvas.width=canvas.height=0;
  };
}

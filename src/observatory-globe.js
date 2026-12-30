import {earthChart} from './observatory-earth.js';

const rad=Math.PI/180;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const longitude=n=>((n+180)%360+360)%360-180;
export function project({lat,lon},latitude,meridian){
  const a=lat*rad,b=(lon-meridian)*rad,c=latitude*rad;
  const x=Math.cos(a)*Math.sin(b),w=Math.cos(a)*Math.cos(b),v=Math.sin(a);
  return {x,y:w*Math.sin(c)-v*Math.cos(c),z:w*Math.cos(c)+v*Math.sin(c)};
}

// One bounded canvas, no second WebGL context. Precompute the lighting
// and limb for each scan line. A resting globe never requests another frame.
function sphere(size){
  const surface=document.createElement('canvas');
  surface.width=surface.height=size;
  const ctx=surface.getContext('2d'),image=ctx.createImageData(size,size);
  const r=size/2;
  const lines=[];
  for(let j=0;j<size;j++){
    const v=(r-.5-j)/r,edge=Math.sqrt(1-v*v)*r;
    const left=Math.ceil(r-.5-edge),right=Math.min(size-1,Math.floor(r-.5+edge));
    const line=[];
    for(let i=left;i<=right;i++){
      const x=(i+.5-r)/r,z=Math.sqrt(Math.max(0,1-x*x-v*v));
      const light=.54+.56*Math.max(0,.75*z-.53*x+.36*v);
      const rim=clamp((1-z)**4,0,1);
      line.push(x,z,light,rim);
    }
    lines.push({v,start:(j*size+left)*4,line:new Float32Array(line)});
  }
  return (texture,lat,lon)=>{
    const {data:tex,width:w,height:h}=texture;
    const m=rad*lon,s=Math.sin(lat*rad),c=Math.cos(lat*rad);
    for(const {v,start,line} of lines){
      let p=start;
      for(let i=0;i<line.length;i+=4){
        const x=line[i],z=line[i+1],light=line[i+2],rim=line[i+3];
        const phi=Math.asin(clamp(s*z+c*v,-1,1));
        const lambda=m+Math.atan2(x,c*z-s*v);
        const row=Math.min(h-1,Math.floor((.5-phi/Math.PI)*h));
        const col=Math.floor((1.5+lambda/(2*Math.PI))*w)%w;
        const k=(row*w+col)*4;
        image.data[p++]=tex[k]*light+rim*63;
        image.data[p++]=tex[k+1]*light+rim*135;
        image.data[p++]=tex[k+2]*light+rim*164;
        image.data[p++]=255;
      }
    }
    ctx.putImageData(image,0,0);
    return surface;
  };
}

export function globeControls(root,items,chosen,select,reduceMotion,colors){
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return {center(){},dispose(){}};
  const chart=earthChart();
  const texture=chart.getContext('2d').getImageData(0,0,chart.width,chart.height);
  const coarse=sphere(168);
  let sharp,lat=chosen.lat,lon=chosen.lon,zoom=1,width,height,scale;
  let active=chosen,flight,frame=0,positions=[];
  const pointers=new Map(),setup=new AbortController();
  const listen=(el,type,fn,props)=>el.addEventListener(type,fn,{...props,signal:setup.signal});
  const note=root.querySelector('.geo-readout');
  function draw(moving=false){
    if(!width||!height)return;
    const radius=Math.min(width,height)*.427*zoom;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(width/2,height/2);
    const halo=ctx.createRadialGradient(0,0,radius*.95,0,0,1.27*radius);
    halo.addColorStop(0,'#62e6eb96');halo.addColorStop(.32,'#43bcbc35');halo.addColorStop(1,'#3dc7dc00');
    ctx.fillStyle=halo;
    ctx.fillRect(-radius*1.3,-radius*1.3,radius*2.6,radius*2.6);
    const paint=moving?coarse:(sharp??=sphere(width<400?400:540));
    ctx.drawImage(paint(texture,lat,lon),-radius,-radius,2*radius,2*radius);
    ctx.strokeStyle='#9fe6e2';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
    positions=[];
    for(const story of items){
      const p=project(story,lat,lon);
      const x=p.x*radius,y=p.y*radius;
      if(p.z<.015||Math.abs(x)>width/2-3||Math.abs(y)>height/2-3)continue;
      positions.push({story,x,y});
    }
    // Keep labels off one another on the Pearl River Delta and around Japan.
    // Each leader ends on the true location even when pins are only pixels apart.
    ctx.font='bold 12px system-ui, sans-serif';
    const ordered=[...positions].sort((a,b)=>a.x-b.x);
    const perSide=Math.ceil(ordered.length/2);
    const showNames=width>=255&&height>=185;
    if(showNames)for(const side of [-1,1]){
      const group=(side===-1?ordered.slice(0,perSide):ordered.slice(perSide)).sort((a,b)=>a.y-b.y);
      for(const [i,p] of group.entries()){
        const w=Math.ceil(ctx.measureText(p.story.name).width)+14;
        const px=side<0?-width/2+9:width/2-w-9;
        const py=(i-(group.length-1)/2)*Math.min(39,(height-50)/group.length);
        if(Math.abs(p.x-(px+w/2))<w*.5+3 && Math.abs(p.y-py)<13)continue;
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(px+w/2,py);
        ctx.strokeStyle='#edffff99';ctx.lineWidth=.85;ctx.stroke();
        ctx.beginPath();ctx.roundRect(px,py-11,w,22,6);
        ctx.fillStyle=p.story===active?'#ffdd8c':'#0a2433ed';ctx.fill();
        ctx.strokeStyle=p.story===active?'#ffefb7':'#b4eadc70';ctx.stroke();
        ctx.fillStyle=p.story===active?'#183643':'#fff';
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(p.story.name,px+w/2,py);
        p.box={x:px,y:py-13,w,h:26};
      }
    }
    for(const {story,x,y} of positions){
      if(story===active){
        ctx.strokeStyle='#ffdf8a';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.stroke();
      }
      ctx.beginPath();ctx.arc(x,y,4.8,0,Math.PI*2);
      ctx.strokeStyle='#061e31';ctx.lineWidth=2.5;ctx.stroke();
      ctx.fillStyle=colors[story.category];ctx.fill();
    }
    ctx.restore();
    note.textContent=Math.abs(lat).toFixed(1)+'°'+(lat<0?'S':'N')+'   '+Math.abs(lon).toFixed(1)+'°'+(lon<0?'W':'E');
  }
  function refresh(){
    const box=canvas.getBoundingClientRect();
    width=box.width;height=box.height;scale=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    draw();
  }
  function redraw(){
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function tick(time){
    frame=0;
    if(flight){
      const a=clamp((time-flight.start)/640,0,1),ease=a*a*(3-2*a);
      lon=longitude(flight.lon+ease*flight.delta);
      lat=flight.lat+(active.lat-flight.lat)*ease;
      if(a===1)flight=null;else redraw();
    }
    const moving=!!(flight||pointers.size);
    draw(moving);
  }
  function center(item){
    active=item;
    const delta=longitude(active.lon-lon);
    flight=null;
    if(reduceMotion()){lat=item.lat;lon=item.lon;}
    else flight={lat,lon,delta,start:performance.now()};
    redraw();
  }
  function adjust(dx,dy,factor=1){
    flight=null;
    lat=clamp(lat+dy,-89,89);
    lon=longitude(lon+dx);
    zoom=clamp(zoom*factor,.75,3.5);
    redraw();
  }
  function hit(e){
    const box=canvas.getBoundingClientRect();
    const x=e.clientX-box.left-width/2,y=e.clientY-box.top-height/2;
    let best=17,target;
    for(const p of positions){
      const distance=Math.hypot(x-p.x,y-p.y);
      if(distance<best){target=p.story;best=distance;}
    }
    if(!target)target=positions.find(({box:b})=>b&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)?.story;
    if(target)select(target);
  }
  function gap(){
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    flight=null;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
    if(pointers.size>1)for(const p of pointers.values())p.moved=10;
  });
  listen(canvas,'pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const last=pointers.size===2?gap():0;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;p.moved+=Math.hypot(dx,dy);
    const unit=140/(Math.min(width,height)*zoom);
    if(last)adjust(0,0,gap()/last);
    else if(p.moved>4)adjust(-dx*unit,dy*unit);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    pointers.delete(e.pointerId);
    if(type==='pointerup'&&p.moved<=4)hit(e);
    redraw();
  });
  listen(canvas,'wheel',e=>{e.preventDefault();adjust(0,0,Math.exp(-e.deltaY*.0018));},{passive:false});
  listen(canvas,'keydown',e=>{
    const steps={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,10],ArrowDown:[0,-10],'+':[0,0,1.25],'=':[0,0,1.25],'-':[0,0,.8]};
    if(e.key==='Home'){zoom=1;center(active);}
    else if(Object.hasOwn(steps,e.key))adjust(...steps[e.key]);
    else return;
    e.preventDefault();e.stopPropagation();
  });
  listen(root,'click',e=>{
    const cmd=e.target.closest('[data-geo]')?.dataset.geo;
    if(!cmd)return;
    if(cmd==='center'){zoom=1;center(active);}
    else adjust(0,0,cmd==='in'?1.25:.8);
  });
  const observer=new ResizeObserver(refresh);
  observer.observe(canvas);
  refresh();
  const dispose=()=>{
    observer.disconnect();setup.abort();cancelAnimationFrame(frame);
    pointers.clear();
    canvas.width=canvas.height=0;
  };
  return {center,dispose};
}

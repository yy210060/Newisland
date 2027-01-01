import {Box3, Matrix4, Sphere, Vector3} from 'three';

// The archipelago extends north past Red Tile Village. A small buffer of open
// sea on every side lets the camera turn back without reaching the ocean rim.
const west=-192, east=192, north=-264, south=176, ceiling=84, minimum=3.4;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const fields=new WeakMap();

// A conservative height field keeps the camera above solid scenery. Build it
// only for people who fly, never during ordinary map startup or on each frame.
// Include all instances, even ones hidden by the map's current detail level.
export function flightClearance(roots){
  const scale=2, width=(east-west)*scale+1, height=(south-north)*scale+1;
  const tops=new Float32Array(width*height);
  const local=new Matrix4(), world=new Matrix4(), box=new Box3();
  const a=new Vector3(),b=new Vector3(),c=new Vector3();
  function mark(x0,z0,x1,z1,y){
    const top=y+.55;
    if(top<=minimum)return;
    const left=Math.max(0,Math.floor((x0-west-.38)*scale));
    const right=Math.min(width-1,Math.floor((x1-west+.38)*scale));
    const first=Math.max(0,Math.floor((z0-north-.38)*scale));
    const last=Math.min(height-1,Math.floor((z1-north+.38)*scale));
    for(let row=first*width;row<=last*width;row+=width){
      for(let i=row+left;i<=row+right;i++)if(tops[i]<top)tops[i]=top;
    }
  }
  function include(geometry,matrix){
    box.copy(geometry.boundingBox).applyMatrix4(matrix);
    const {min,max}=box;
    if(max.y+.55<=minimum)return;
    // A single rail mesh wraps around the town. Its bounding box would
    // occupy the entire map. Resolve broad meshes and ridges by face instead.
    if((max.x-min.x)*(max.z-min.z)<=64){
      mark(min.x,min.z,max.x,max.z,max.y);
      return;
    }
    const {index,attributes:{position}}=geometry;
    const count=index?.count??position.count;
    function vertex(v,i){
      return v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(matrix);
    }
    for(let i=0;i+2<count;i+=3){
      vertex(a,i);vertex(b,i+1);vertex(c,i+2);
      mark(Math.min(a.x,b.x,c.x),Math.min(a.z,b.z,c.z),
        Math.max(a.x,b.x,c.x),Math.max(a.z,b.z,c.z),Math.max(a.y,b.y,c.y));
    }
  }
  // Index coarse districts first. A flight starting over campus should not
  // stall while transforming every tree on a mountain a hundred units away.
  const columns=Math.ceil((east-west+1)/16), rows=Math.ceil((south-north+1)/16);
  const column=x=>clamp(Math.floor((x-west)/16),0,columns-1);
  const row=z=>clamp(Math.floor((z-north)/16),0,rows-1);
  const pending=[],sphere=new Sphere(),done=new WeakSet();
  for(const root of roots){
    root.updateWorldMatrix(true,true);
    root.traverse(mesh=>{
      // Rendering copies can carry local planting offsets or clipped lamp
      // lists. Only the complete, original collision shapes belong here.
      if(mesh.parent?.name==='overview-blocks'||mesh.name==='street-lamp-view')return;
      if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.material?.visible===false)return;
      if(!mesh.geometry.attributes.position)return;
      const source=mesh.isInstancedMesh?mesh:mesh.geometry;
      if(!source.boundingSphere)source.computeBoundingSphere();
      sphere.copy(source.boundingSphere).applyMatrix4(mesh.matrixWorld);
      const {x,y,z}=sphere.center, r=sphere.radius+.9;
      if(y+r<minimum)return;
      const lastRow=row(z+r),lastCol=column(x+r);
      for(let j=row(z-r);j<=lastRow;j++)for(let i=column(x-r);i<=lastCol;i++)
        (pending[j*columns+i]??=[]).push(mesh);
    });
  }
  function bake(key){
    for(const mesh of pending[key]){
      if(done.has(mesh))continue;
      done.add(mesh);
      const geometry=mesh.geometry;
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      if(mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,local);
          include(geometry,world.multiplyMatrices(mesh.matrixWorld,local));
        }
      }else include(geometry,mesh.matrixWorld);
    }
    pending[key]=null;
  }
  return (x,z)=>{
    const key=row(z)*columns+column(x);
    if(pending[key])bake(key);
    return Math.max(minimum,tops[Math.floor((z-north)*scale)*width+Math.floor((x-west)*scale)]||0);
  };
}

const degree=Math.PI/180;
const keys={
  w:'forward',s:'back',a:'left',d:'right',q:'descend',e:'climb',
  arrowleft:'turnLeft',arrowright:'turnRight',arrowup:'lookUp',arrowdown:'lookDown',shift:'fast'
};

// No independent animation loop. The world's frame clock drives this pilot
// even when background activity is paused. Movement never changes OrbitControls.
export function flightPilot({focus=new Vector3(),direction=new Vector3(0,0,1),floor=()=>minimum,reduced=false}={}){
  const position=new Vector3(),velocity=new Vector3(),target=new Vector3();
  const held=new Set();
  const initialYaw=Math.atan2(-direction.x,direction.z);
  const start=new Vector3(clamp(focus.x-Math.sin(initialYaw)*18,west,east),
    Math.max(14,focus.y+12),clamp(focus.z+Math.cos(initialYaw)*18,north,south));
  start.y=Math.min(ceiling,Math.max(start.y,floor(start.x,start.z)+2));
  let yaw,pitch,goalYaw,goalPitch;
  function stop(){
    held.clear();
    velocity.set(0,0,0);
    goalYaw=yaw;
    goalPitch=pitch;
  }
  function reset(){
    position.copy(start);
    yaw=initialYaw;
    pitch=clamp(Math.atan2(focus.y-start.y,18),-1.4,1.4);
    stop();
  }
  reset();
  function turn(dx,dy){
    goalYaw+=dx*degree;
    goalPitch=clamp(goalPitch+dy*degree,-1.48,1.39);
    if(reduced){yaw=goalYaw;pitch=goalPitch;}
  }
  const axis=(plus,minus)=>Number(held.has(plus))-Number(held.has(minus));
  function advance(dt){
    const across=axis('right','left'),forward=axis('forward','back');
    turn(axis('turnRight','turnLeft')*dt*78,axis('lookUp','lookDown')*dt*60);
    const ease=reduced?1:-Math.expm1(-dt*13);
    yaw+=(goalYaw-yaw)*ease;
    pitch+=(goalPitch-pitch)*ease;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    target.set(forward*sin+across*cos,axis('climb','descend')*.75,across*sin-forward*cos);
    const speed=held.has('fast')&&!reduced?26:reduced?6:10;
    target.multiplyScalar(speed/Math.max(1,target.length()));
    velocity.lerp(target,reduced?1:-Math.expm1(-dt*(target.lengthSq()?7:10)));
    // Sliding along an unobstructed axis leaves a way out at walls. A low
    // eye cannot cross even a thin lamp post between two slow render frames.
    const nextX=clamp(position.x+velocity.x*dt,west,east);
    const nextZ=clamp(position.z+velocity.z*dt,north,south);
    if(floor(nextX,position.z)<=position.y)position.x=nextX;
    else velocity.x=0;
    if(floor(position.x,nextZ)<=position.y)position.z=nextZ;
    else velocity.z=0;
    const bottom=floor(position.x,position.z);
    position.y=clamp(position.y+velocity.y*dt,bottom,ceiling);
    if(position.y===bottom||position.y===ceiling)velocity.y=0;
  }
  function step(seconds,reduce=reduced){
    reduced=reduce;
    if(!held.size&&velocity.lengthSq()<1e-5&&Math.abs(yaw-goalYaw)+Math.abs(pitch-goalPitch)<1e-5)return false;
    const dt=clamp(seconds,0,.08);
    const segments=Math.ceil(dt*100);
    for(let i=0;i<segments;i++)advance(dt/segments);
    return true;
  }
  // A tap shorter than a rendered frame still moves exactly once. Assistive
  // devices can activate the same native buttons without a drag or key hold.
  function tap(action){
    if(held.has(action))return;
    held.add(action);
    step(.075);
    held.delete(action);
    if(reduced)velocity.set(0,0,0);
  }
  function aim(view,look,aspect){
    view.position.copy(position);
    const horizontal=Math.cos(pitch);
    look.set(Math.sin(yaw)*horizontal,Math.sin(pitch),-Math.cos(yaw)*horizontal)
      .multiplyScalar(clamp((position.y-1.7)/Math.max(.1,-Math.sin(pitch)),3,38)).add(position);
    if(view.fov!==58||view.aspect!==aspect){
      view.fov=58;
      view.aspect=aspect;
      view.updateProjectionMatrix();
    }
    view.lookAt(look);
  }
  return {position,held,reset,stop,turn,aim,tap,step};
}

const actions=[
  ['climb','升高','Ascend','E','M4 19h16M12 15V4m-5 5 5-5 5 5'],
  ['forward','向前飛','Fly forward','W','M12 20V4m-7 7 7-7 7 7'],
  ['descend','降低','Descend','Q','M4 19h16M12 3v12m-5-5 5 5 5-5'],
  ['left','向左平移','Move left','A','M20 12H4m7-7-7 7 7 7'],
  ['back','向後飛','Fly backward','S','M12 4v16m-7-7 7 7 7-7'],
  ['right','向右平移','Move right','D','M4 12h16m-7-7 7 7-7 7'],
  ['turnLeft','向左看','Look left','ArrowLeft','M5 11a8 8 0 1 1 3 8M4 4v8h8'],
  ['turnRight','向右看','Look right','ArrowRight','M19 11a8 8 0 1 0-3 8M20 4v8h-8'],
  ['lookUp','抬頭','Look up','ArrowUp','M4 15l8-8 8 8M4 20l8-8 8 8'],
  ['lookDown','低頭','Look down','ArrowDown','M4 4l8 8 8-8M4 9l8 8 8-8']
];

export function createFlight({map,scene,solids=[scene],focus,direction,invalidate,reduced=false,english=false}){
  const canvas=map.querySelector('#viewport canvas');
  const owner=canvas.ownerDocument,controller=new AbortController();
  const on=(element,type,listener)=>element.addEventListener(type,listener,{signal:controller.signal});
  let floor=fields.get(scene);
  if(!floor){
    floor=flightClearance(solids);
    fields.set(scene,floor);
  }
  const pilot=flightPilot({focus,direction,floor,reduced});
  const panel=owner.createElement('div');
  panel.className='flight-controls';
  panel.role='group';
  panel.setAttribute('aria-label',english?'Free flight controls':'自由飛行控制');
  const help=english?'WASD to fly, Q and E to descend and climb. Look around with the arrow keys or drag. Hold Shift to fly faster. Home to reset.':'WASD 飛行，Q 下降、E 上升。拖曳或用方向鍵環視，按住 Shift 加速，Home 回到起點。';
  const previous=canvas.getAttribute('aria-describedby');
  canvas.setAttribute('aria-describedby','flight-help');
  const buttons=actions.map(([action,zh,en,key,path])=>{
    const title=(english?en:zh)+' ('+key+')';
    return '<button type="button" data-flight="'+action+'" aria-keyshortcuts="'+key+'" aria-label="'+title+'" title="'+title+'"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg></button>';
  });
  panel.innerHTML='<div>'+buttons.slice(0,6).join('')+'</div><p id="flight-help">'+help+'</p><div>'+buttons.slice(6).join('')+'</div>';
  canvas.parentElement.append(panel);
  const held=new Map();
  let drag;
  function press(id,action){
    if(held.has(id))return;
    held.set(id,{action,moved:false});
    pilot.held.add(action);
    invalidate();
  }
  function release(id,cancel=false){
    const item=held.get(id);
    if(!item)return;
    held.delete(id);
    for(const other of held.values())if(other.action===item.action)return;
    pilot.held.delete(item.action);
    if(!cancel&&!item.moved&&item.action!=='fast')pilot.tap(item.action);
    invalidate();
  }
  function stop(){
    drag=null;
    held.clear();
    pilot.stop();
  }
  function reset(){
    stop();
    pilot.reset();
    invalidate();
  }
  on(map,'keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||!event.target.matches('canvas,button'))return;
    if(event.key==='Home'){event.preventDefault();reset();return;}
    const key=event.key.toLowerCase();
    if(!Object.hasOwn(keys,key))return;
    if(key!=='shift')event.preventDefault();
    press(key,keys[key]);
  });
  on(owner.defaultView,'keyup',e=>release(e.key.toLowerCase()));
  on(owner.defaultView,'blur',stop);
  on(owner,'visibilitychange',stop);
  on(map,'focusout',event=>{if(!map.contains(event.relatedTarget))stop();});
  on(canvas,'pointerdown',e=>{
    if(e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,unit:126/clamp(canvas.clientWidth,280,780)};
  });
  on(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    pilot.turn((drag.x-e.clientX)*drag.unit,(e.clientY-drag.y)*drag.unit*.8);
    drag.x=e.clientX;drag.y=e.clientY;
    invalidate();
  });
  for(const button of panel.querySelectorAll('button')){
    on(button,'pointerdown',event=>{
      if(event.button!==0)return;
      button.setPointerCapture(event.pointerId);
      press(event.pointerId,button.dataset.flight);
    });
    on(button,'contextmenu',event=>event.preventDefault());
    on(button,'click',event=>{
      if(event.detail===0){pilot.tap(button.dataset.flight);invalidate();}
    });
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(map,type,event=>{
    if(drag?.id===event.pointerId)drag=null;
    release(event.pointerId,type!=='pointerup');
  });
  return {
    aim:pilot.aim,reset,
    step(dt,reducedMotion){
      if(dt>0)for(const action of held.values())action.moved=true;
      return pilot.step(dt,reducedMotion);
    },
    dispose(){
      stop();
      controller.abort();
      panel.remove();
      if(previous===null)canvas.removeAttribute('aria-describedby');
      else canvas.setAttribute('aria-describedby',previous);
    }
  };
}

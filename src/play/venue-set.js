import {BackSide,BufferGeometry,Color,Float32BufferAttribute,Group,MathUtils,Mesh,MeshBasicMaterial,SphereGeometry} from 'three';
import {art,batch} from './art.js';

export const cream='#fff0ca',timber='#965337',honey='#e9ad62',ink='#243c4d',green='#337c76',red='#d9523e',gold='#ffcf57',sky='#81cee1';
export const clamp=MathUtils.clamp;
export const wrap=(n,max)=>(n+max)%max;
export function part(parent,name,x=0,y=0,z=0){
  const g=new Group();
  parent.add(g);g.name=name;g.position.set(x,y,z);
  return g;
}
export function plant(a,x,z,y=0){
  a.cyl(x,y+.18,z,.22,.36,'#b75c40');
  a.cyl(x,y+.34,z,.244,.09,'#e18960');
  for(let i=0;i<7;i++){
    const f=i*2.4;
    const leaf=a.ball(x+.12*Math.sin(f),y+.59+i*.04,z+.15*Math.cos(f),.17,i%2?'#317060':'#62924b');
    leaf.scale.set(.09,.297,.102);
    leaf.rotation.z=Math.sin(f)*.68;
  }
}
export function windowPane(a,x,y,z,w,h,night){
  a.box(x,y,z,w+.18,h+.18,.12,timber);
  a.box(x,y,z+.08,w,h,.06,night?'#294465':sky);
  for(let i=0;i<7;i++){
    const r=.19+(i%3)*.1;
    a.box(x+w*(i-3)/8,y-h*.45+r*.45,z+.12,w/7,r,.04,night?'#1d354b':'#519993');
  }
  a.box(x,y,z+.16,.06,h,.06,cream);
  a.box(x,y+.12,z+.16,w,.06,.06,cream);
  a.box(x,y-h*.5,z+.15,w+.2,.10,.29,honey);
}
export function bookcase(a,x,z,rows=4){
  const colors=[green,honey,'#8a4964',red,'#516790',cream];
  a.box(x,rows*.26,z,1.9,rows*.52,.45,timber);
  for(let j=0;j<rows;j++){
    a.box(x,.07+j*.52,z+.025,1.92,.09,.56,honey);
    for(let i=0;i<10;i++){
      const h=.22+.06*((i*3+j)%4);
      const xx=x+(i-4.5)*.17;
      a.box(xx,.12+j*.52+h*.5,z+.14,.15,h,.29,colors[(i+j*2)%colors.length]);
      a.box(xx,.20+j*.52,z+.29,.125,.021,.02,cream);
    }
  }
}
// One vertex-coloured dome and one shared contact-shadow layer per cutaway.
// Neither needs a texture download, shadow map or extra light.
function backdrop(ctx){
  const dusk=ctx.id==='lookout',dark=ctx.weather?.night||ctx.id==='cinema';
  const horizon=new Color(dusk?'#ffc07f':dark?'#493e54':'#7caeb2');
  const zenith=new Color(dusk?'#77548d':dark?'#121629':'#405271');
  const nadir=new Color(dusk?'#d77e83':dark?'#121a2b':'#29445a');
  const geo=new SphereGeometry(52,24,28),p=geo.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/52;
    const c=horizon.clone().lerp(y>0?zenith:nadir,Math.min(1,Math.abs(y)*(dusk?1.68:1.05)));
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  const dome=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,side:BackSide,depthWrite:false}));
  dome.renderOrder=-10;
  ctx.group.add(dome);
}
function contactShadows(parent,patches){
  if(!patches.length)return;
  const positions=[],colors=[],indices=[];
  for(const [x,z,w,d,y=.006,opacity=.32] of patches){
    const start=positions.length/3;
    for(let k=0;k<3;k++)for(let i=0;i<24;i++){
      const f=i*Math.PI/12;
      const falloff=n=>Math.sign(n)*Math.pow(Math.abs(n),.54)*[0,.73,1][k];
      positions.push(x+falloff(Math.cos(f))*w*.5,y,z+falloff(Math.sin(f))*d*.5);
      colors.push(.036,.016,.027,[opacity,opacity*.8,0][k]);
      if(k>0){
        const a=start+24*(k-1)+i,b=start+24*(k-1)+(i+1)%24;
        indices.push(a,b,a+24,b,b+24,a+24);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,4));
  geo.setIndex(indices);
  parent.add(new Mesh(geo,new MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true})));
}
export function stage(ctx){
  backdrop(ctx);
  const patches=[];
  const shadow=(...args)=>patches.push(args);
  const decor=part(ctx.group,'venue-interior'),a=art(decor);
  const text=(zh,en)=>ctx.en?en:zh;
  const state={time:0,age:0,turn:0,forward:0,action:false,alt:false,submit:false};
  let next=0,lastX=0,lastZ=0,feedback='',expires=0;
  function init(dt,input={}){
    state.time+=dt;
    state.age+=dt;
    const x=Math.abs(input.x)>.45 ? Math.sign(input.x) : 0;
    const z=Math.abs(input.z)>.45 ? Math.sign(input.z) : 0;
    state.turn=state.forward=0;
    if(x!==lastX || z!==lastZ || state.time>=next){
      state.turn=x;state.forward=z;next=state.time+.23;
    }
    lastX=x;lastZ=z;
    state.action=!!input.a;state.alt=!!input.b;state.submit=!!input.jump;
    return state;
  }
  function change(){state.age=0;}
  function note(t,d=1.15){feedback=t;expires=state.time+d;}
  function say(t){ctx.status(expires>state.time?feedback:t);}
  function room(wall='#efd6b7',floor='#c07a51'){
    a.box(0,-.21,0,8.5,.4,6.6,timber);
    const wood=new Color(floor),light=wood.clone().lerp(new Color(cream),.14).getHex();
    for(let j=0;j<12;j++){
      const z=-2.97+j*.54;
      a.box(0,-.025,z,8.4,.05,.531,j%2?floor:light);
      for(let k=0;k<2;k++)a.box(-3.81+k*3.85+j%4*.88,.002,z,.012,.003,.53,timber);
    }
    for(const y of [-.31,-.066])a.box(0,y,3.3,8.44,.026,.014,honey);
    for(const x of [-4.1,4.1])a.box(x,-.19,3.296,.18,.37,.056,honey);
    a.box(0,1.85,-3.18,8.45,3.7,.17,wall);
    for(const x of [-4.1,4.1]){
      a.box(x,.43,0,.18,.86,6.42,wall);
      a.box(x,.91,0,.23,.13,6.43,honey);
      a.box(x,.09,0,.24,.17,6.45,timber);
      for(let i=0;i<7;i++)a.box(x,.49,i-2.92,.22,.707,.064,honey);
      shadow(x-.14*Math.sign(x),0,.5,6.6);
      a.box(x,1.84,-3,.21,3.67,.26,timber);
    }
    shadow(0,-2.95,8.37,.64);
    for(const y of [.15,3.59])a.box(0,y,-3.04,8.35,.21,.14,timber);
  }
  function labels(options,xs,z=-.62,y=1.35,w=1.8){
    options.forEach((name,i)=>a.label(name,xs[i],y,z,w,.36,ink,cream));
  }
  function cursor(){
    const group=part(ctx.group,'selection');
    const mark=art(group);
    mark.cyl(0,.025,0,.49,.035,gold,32);
    mark.cyl(0,.046,0,.41,.03,'#906135',32);
    return group;
  }
  function aim(view,focus,aspect,first){
    const dist=Math.max(8.883,10.996/Math.max(.32,aspect));
    view.fov=49;
    view.position.set((aspect<1 ? .063:.107)*dist,1+.51*dist,.895*dist);
    focus.set(0,1,0);
    if(first){view.position.set(0,2.68,4.88);focus.set(0,1.12,-.66);view.fov=clamp(Math.atan(.78/aspect)*360/Math.PI,46,104);}
  }
  return {decor,a,text,init,state,change,note,say,room,labels,cursor,aim,shadow,done(){contactShadows(decor,patches);batch(decor);}};
}

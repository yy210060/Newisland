import * as T from 'three';
import {nightBatch} from '../night-lighting.js';

import {pitchX,goalHalf,goalBar,goalZ,courtX,courts,nets,rimHeight,rimEnd,lamps} from './block.js';
export {pitchX,goalHalf,goalBar,goalZ,courtX,courts,nets,rimHeight,rimEnd,parkBlocked} from './block.js';

const tau=Math.PI*2;
// One circuit represents the 100 m junior course. Equal fractions of the
// circuit keep the inside and outside lanes on the same race clock.
export function trackPoint(lane,metres){
  const r=4.72+(lane+.5)*.6;
  let s=(T.MathUtils.euclideanModulo(metres,100)*.01*(26+tau*r)+1)%(26+tau*r);
  if(s<13)return {x:pitchX-r,z:6.5-s,yaw:Math.PI};
  s-=13;
  if(s<Math.PI*r)return {x:pitchX-r*Math.cos(s/r),z:-6.5-r*Math.sin(s/r),yaw:Math.PI-s/r};
  s-=Math.PI*r;
  if(s<13)return {x:pitchX+r,z:-6.5+s,yaw:0};
  const a=(s-13)/r;
  return {x:pitchX+r*Math.cos(a),z:6.5+r*Math.sin(a),yaw:-a};
}

function outline(){
  const s=new T.Shape();
  s.moveTo(-11.5,-16);s.lineTo(11.5,-16);s.quadraticCurveTo(13,-16,13,-14.5);
  s.lineTo(13,14.5);s.quadraticCurveTo(13,16,11.5,16);
  s.lineTo(-11.5,16);s.quadraticCurveTo(-13,16,-13,14.5);
  s.lineTo(-13,-14.5);s.quadraticCurveTo(-13,-16,-11.5,-16);
  return s;
}

// One mipmapped atlas. All markings live in the playing surface itself,
// including the arcs where the track meets the straightaway.
function paving(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  const k=48;
  canvas.width=26*k;canvas.height=32*k;
  const c=canvas.getContext('2d');
  if(!c)return null;
  c.scale(k,k);c.translate(13,16);
  function fill(x,z,w,d,color){c.fillStyle=color;c.fillRect(x,z,w,d);}
  function draw(width=.044,color='#fff7da'){c.lineWidth=width;c.strokeStyle=color;c.stroke();}
  function line(x,z,u,v,width,color){c.beginPath();c.moveTo(x,z);c.lineTo(u,v);draw(width,color);}
  function circle(x,z,r,width,color){c.beginPath();c.arc(x,z,r,0,tau);draw(width,color);}
  function frame(x,z,w,d,width,color){c.beginPath();c.rect(x,z,w,d);draw(width,color);}
  function text(s,x,z,h,color){c.fillStyle=color;c.font='900 '+h+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,z);}
  fill(-13,-16,26,32,'#d8c9ad');
  for(let i=-16;i<=16;i++){
    line(i,-16,i,16,.019,'#b9ae9a');line(-13,i,13,i,.019,'#b9ae9a');
  }
  c.save();c.translate(pitchX,0);
  function loop(r){
    c.beginPath();c.arc(0,-6.5,r,Math.PI,tau);
    c.arc(0,6.5,r,0,Math.PI);c.closePath();
  }
  loop(8.42);c.fillStyle='#445465';c.fill();
  for(let i=5;i>=0;i--){
    loop(4.72+.6*(i+1));c.fillStyle=i%2?'#c45940':'#d76547';c.fill();draw(.033);
  }
  c.save();loop(4.72);c.clip();
  for(let j=-12;j<12;j++)fill(-5,j,10,1,j%2?'#388958':'#45985e');
  for(let i=-92;i<=92;i++)line(i*.05,-12,i*.05,12,.008,'#ffffff15');
  c.restore();loop(4.72);draw();
  line(-8.32,5.5,-4.72,5.5,.073);
  for(let i=0;i<6;i++){
    const x=5.02+i*.6;
    text(i+1,-x,5.96,.44,'#fff9d9');
    for(const s of [-1,1])for(const h of [-1,1])line(x*s-.17,4.3*h,x*s+.17,4.3*h,.075,'#f7c66f');
  }
  frame(-4.3,-goalZ,8.6,goalZ*2,.065);line(-4.3,0,4.3,0);circle(0,0,1.53);circle(0,0,.086,.13);
  for(const side of [-1,1]){
    frame(-2.92,side*goalZ,5.84,-side*2.57);frame(-1.86,side*goalZ,3.72,-side*.92);
    circle(0,side*6.45,.064,.094);
    c.beginPath();c.arc(0,side*6.45,1.27,side>0?-2.54:.60,side>0?-.60:2.54);draw();
    text('S C U',0,side*9.51,.69,'#e4f2bb');
  }
  c.restore();
  for(const [id,z] of Object.entries(courts)){
    c.save();c.translate(courtX,z);
    const hoop=id==='basketball', volley=id==='volleyball';
    fill(-3.51,-4.82,7.02,9.64,hoop?'#0c536b':volley?'#128886':'#225970');
    fill(-3.1,-4.4,6.2,8.8,hoop?'#3386a9':volley?'#ee9461':'#358576');
    for(const s of [-1,1]){
      if(hoop){
        fill(-1.21,s*4.4,2.42,-s*2.44,'#df7341');
        frame(-1.21,s*4.4,2.42,-s*2.44);
        circle(0,s*1.96,1.21);
        c.beginPath();c.arc(0,s*rimEnd,2.77,s>0?Math.PI:0,s>0?tau:Math.PI);draw(.051);
        for(const x of [-2.77,2.77])line(x,s*rimEnd,x,s*4.4,.051);
      }else{
        line(-3.1,s*1.38,3.1,s*1.38,.058);
        if(!volley){
          line(s*2.62,-4.4,s*2.62,4.4);
          line(-3.1,s*3.78,3.1,s*3.78);line(0,s*1.38,0,s*4.4);
        }
      }
    }
    line(-3.1,0,3.1,0);frame(-3.1,-4.4,6.2,8.8,.067);
    if(hoop)circle(0,0,.66);
    c.restore();
  }
  // Level roll-in viewing place. Paint the symbol directly on the deck.
  fill(1.94,-15.73,2.74,2.78,'#2867a2');
  c.save();c.translate(3.31,-14.34);
  const white='#f9fcff';
  circle(-.15,-.67,.115,.19,white);
  c.beginPath();c.arc(-.21,.24,.52,.50,4.4);draw(.12,white);
  c.lineCap='round';line(-.13,-.45,-.02,.14,.17,white);
  line(-.1,-.18,.36,-.18,.12,white);line(-.02,.14,.42,.14,.17,white);
  line(.42,.14,.64,.66,.16,white);line(.64,.66,.81,.60,.14,white);
  c.restore();
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

function sportsNet(name,grid,color){
  const positions=[];
  for(const [x,y,z,w,h,d,cols,rows] of grid){
    if(name.startsWith('goal')&&!d){
      // A backing mesh with intermediate vertices can yield to the ball
      // while the frame and bound side panels remain fixed.
      for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
        const a=x+i*w/cols,b=y+j*h/rows;
        if(i<cols)positions.push(a,b,z,a+w/cols,b,z);
        if(j<rows)positions.push(a,b,z,a,b+h/rows,z);
      }
    }else{
      for(let i=0;i<=cols;i++){
        const t=i/cols;positions.push(x+w*t,y,z+d*t,x+w*t,y+h,z+d*t);
      }
      for(let j=0;j<=rows;j++){
        const v=y+j*h/rows;positions.push(x,v,z,x+w,v,z+d);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mesh=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:true,opacity:.57,depthWrite:false}));
  mesh.name=name;
  return mesh;
}

export function makePark(){
  const group=new T.Group();
  group.name='sports-park';
  const floor=new T.ShapeGeometry(outline(),8).rotateX(-Math.PI/2);
  const {position,uv}=floor.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/26+.5,.5-position.getZ(i)/32);
  const map=paving();
  const surface=new T.Mesh(floor,new T.MeshStandardMaterial({color:map?'#ffffff':'#5a9d78',map,roughness:.93}));
  surface.name='sports-surface';surface.receiveShadow=true;group.add(surface);
  const plate=new T.ExtrudeGeometry(outline(),{depth:1.76,curveSegments:8,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-1.765,0);
  const wall=new T.Mesh(plate,new T.MeshStandardMaterial({color:'#536971',roughness:.88}));
  group.add(wall);
  const batches=new Map(),piece=new T.Object3D(),lights=[];
  const box=new T.BoxGeometry(),post=new T.CylinderGeometry(1,1,1,10);
  const hoop=new T.TorusGeometry(.32,.033,6,28).rotateX(Math.PI/2);
  function part(x,y,z,w,h,d,tone,geo=box,tilt=0){
    piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.rotation.x=tilt;piece.updateMatrix();
    if(!batches.has(geo))batches.set(geo,[]);
    batches.get(geo).push([piece.matrix.clone(),tone]);
  }
  const navy='#174056',teal='#047885',gold='#fbbc4f',cream='#fff2d4',wood='#ce8850';
  for(const [x,z] of lamps){
    part(x,.23,z,.17,.46,.17,navy,post);
    part(x,2.43,z,.068,4.86,.068,'#738d91',post);
    const side=x<0?1:-1;
    part(x+side*.23,4.79,z,.52,.07,.085,navy);
    for(const y of [4.67,4.98])for(const dz of [-.37,0,.37]){
      const px=x+.44*side;
      part(px,y,z+dz,.17,.28,.33,navy);
      part(px+.092*side,y,z+dz,.027,.21,.263,cream);
      lights.push({x:px+.112*side,y,z:z+dz,w:.02,h:.22,d:.275,paint:'#fff4d2'});
    }
  }
  for(const s of [-1,1]){
    const x=pitchX-goalHalf,z=goalZ*s,back=z+.7*s;
    group.add(sportsNet('goal-net-'+s,[[x,.02,back,goalHalf*2,goalBar,0,22,10],
      [x,.02,z,0,goalBar,.7*s,5,10],[x+goalHalf*2,.02,z,0,goalBar,.7*s,5,10]],'#fffde1'));
    for(const side of [-1,1]){
      const at=pitchX+side*goalHalf;
      part(at,goalBar/2,z,.045,goalBar,.045,cream,post);
      part(at,goalBar/2,back,.024,goalBar,.024,navy,post);
      part(at,goalBar,z+.35*s,.045,.055,.74,cream);
    }
    part(pitchX,goalBar,z,goalHalf*2+.09,.09,.09,cream);
    part(pitchX,goalBar,back,goalHalf*2,.046,.046,navy);
    const rimZ=courts.basketball+rimEnd*s;
    part(courtX,1.03,courts.basketball+s*4.31,.14,2.06,.14,navy);
    part(courtX,.49,courts.basketball+s*4.31,.27,.98,.27,teal);
    part(courtX,2.03,rimZ+.55*s,.125,.119,.43,navy);
    part(courtX,2.11,rimZ+.35*s,1.38,.87,.07,cream);
    for(const side of [-1,1]){
      part(courtX+side*.237,2.04,rimZ+.31*s,.033,.354,.021,navy);
      part(courtX,2.04+side*.162,rimZ+.31*s,.49,.027,.021,navy);
    }
    part(courtX,rimHeight,rimZ,1,1,1,'#ef5b29',hoop);
    for(let k=0;k<12;k++){
      const a=tau*k/12;
      part(courtX+.24*Math.cos(a),rimHeight-.126,rimZ+.24*Math.sin(a),.019,.26,.019,cream);
    }
  }
  for(const [id,h] of Object.entries(nets)){
    const z=courts[id],bottom=id==='volleyball'?.84:.74;
    for(const sign of [-1,1]){
      const x=courtX+sign*3.23;
      part(x,(h+.14)*.5,z,.056,h+.14,.056,navy,post);
      part(x,.345,z,.098,.69,.098,gold,post);
    }
    group.add(sportsNet('sports-net-'+id,[[courtX-3.23,bottom,z,6.46,h-bottom,0,48,5]],'#203d46'));
    part(courtX,h,z,6.46,.057,.046,cream);part(courtX,bottom,z,6.46,.032,.032,cream);
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const z=(13.85+j*.70)*s;
      part(-10.76,.08+j*.115,z,3.37,.16+j*.23,.696,'#a6a89a');
      for(let i=0;i<6;i++){
        if(s<0&&j===0&&i>3)continue;
        const x=-12.16+i*.56,y=.28+j*.23;
        part(x,y,z,.47,.22,.43,navy);
        part(x,y+.124,z,.483,.062,.457,i%3===1?gold:teal);
        part(x,y+.265,z+.2*s,.47,.27,.072,i%3===1?gold:teal);
      }
    }
    for(const x of [-12.37,-9.18])part(x,1.22,s*15.66,.084,2.44,.084,navy);
    part(-10.76,2.35,s*14.66,3.74,.103,2.40,navy,box,-s*.09);
    for(let j=0;j<6;j++)part(-12.29+j*.61,2.422,s*14.66,.568,.066,2.36,j%2?teal:'#1b9194',box,-s*.09);
    part(-10.76,2.24,s*13.45,3.74,.134,.104,gold);
  }
  // Roofed lockers and showers at the south entrance, plus a level
  // wheelchair viewing bay with an open side on the north promenade.
  part(3.1,.93,14.53,3.86,1.86,2.46,cream);
  part(3.1,1.93,14.53,4.08,.15,2.72,navy);
  for(let j=0;j<14;j++)part(1.28+.28*j,2.028,14.53,.238,.056,2.62,j%2?wood:'#ba7948');
  for(let i=0;i<4;i++){
    part(1.77+.88*i,.784,13.282,.777,1.554,.057,i===0?teal:navy);
    part(2.02+.88*i,.87,13.233,.068,.17,.053,gold);
    for(let k=0;k<3;k++)part(1.77+.88*i,1.23+.07*k,13.247,.46,.029,.031,cream);
  }
  for(const x of [2.02,4.6])part(x,.355,-14.4,.06,.71,2.5,teal);
  part(3.31,.38,-15.61,2.64,.76,.074,teal);
  for(const [geo,parts] of batches){
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.72}),parts.length);
    for(const [i,[matrix,tint]] of parts.entries()){
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(tint));
    }
    mesh.receiveShadow=mesh.castShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  group.add(nightBatch(lights));
  return group;
}

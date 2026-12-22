import * as THREE from 'three';
import {terraceBase as base} from './terraces.js';

// One instance batch per terrace, including retaining walls, stairs,
// two sloping decks, their flat landings and handrails.
export function terraceArt(t) {
  const parts=[], obj=new THREE.Object3D();
  const {x,top,bottom,width,rise,steps,first,last,runZ,gap,wall,cap,rail}=t;
  const high=base+rise,mid=base+rise/2,low=base+.004;
  function block(px,y,z,w,h,d,c,angle=0,tilt=0){
    obj.position.set(px,y,z);
    obj.scale.set(w,h,d);
    obj.rotation.set(tilt,0,angle);
    obj.updateMatrix();
    parts.push([obj.matrix.clone(),c]);
  }
  function plinth(px,z,w,d,h,paint=cap){
    block(px,(base+h)/2-.065,z,w,h-base+.09,d,wall);
    block(px,h-.026,z,w+.018,.052,d+.018,paint);
  }
  const [lx,lz,w,d]=t.lot;
  plinth(lx,lz,w,d,high-.024);
  const back=lz+d/2;
  const left=x-width/2-.18;
  plinth((left+first)/2,(back+top)/2,first-left,top-back+.02,high);
  // Stone courses wrap the garden level under the raised building.
  for(let j=1;j<rise/.18;j++){
    block(lx,base+j*.18,lz,w+.024,.018,d+.024,'#c3b4a1');
  }
  if(t.garden){
    // Stagger the joints on the low stone parapet along the back of the garden.
    for(let j=0;j<3;j++){
      for(let i=0;i<11;i++){
        const u=lx+(i-5)*.55+(j%2?.12:0);
        block(u,high+.06+.128*j,lz-.83,.541,.121,.21,['#948875','#b7a689','#a59f8c'][(i+j)%3]);
      }
    }
    block(lx+.06,high+.397,lz-.83,6.26,.066,.26,cap);
    for(const side of [-1,1]){
      block(lx+side*2.9,high+.085,lz,.39,.23,1.52,wall);
      block(lx+side*2.9,high+.24,lz,.35,.16,1.45,'#628660');
    }
    for(let i=-4;i<=4;i++)block(lx+i*.54,high-.019,lz-.09,.525,.049,1.45,i%2?'#d7c9ad':'#ddceb2');
  }
  const step=(bottom-.32-top)/steps;
  for(let i=0;i<steps;i++){
    const h=high-rise*(i+1)/steps;
    plinth(x,top+(i+.5)*step,width,step,h+.004);
    block(x,h+.009,top+(i+1)*step-.035,width-.05,.012,.058,'#fff1c8');
  }
  // Contrasting ribbed warning strips on the two level approaches.
  for(const [z,y] of [[top-.14,high],[bottom-.17,low]]){
    for(let i=-1;i<=1;i++)block(x,y+.007,z+i*.05,width-.17,.012,.032,'#bd8741');
  }
  const rampWidth=gap-.075;
  const length=last-first,center=(first+last)/2;
  const pitch=Math.atan2(rise/2,length);
  plinth(last+.53,runZ+gap/2,1.06,gap+rampWidth,mid);
  plinth(first-.31,(runZ+gap+bottom)/2,.62,bottom-runZ-gap+rampWidth,low);
  plinth((x-width/2+first-.64)/2,bottom,first-.64-x+width/2,.63,low);
  for(const lane of [0,1]){
    const z=runZ+lane*gap, slope=lane?pitch:-pitch;
    const h=lane?(low+mid)/2:(high+mid)/2;
    block(center,h-.048,z,Math.hypot(length,rise/2),.098,rampWidth,cap,slope);
    for(let i=0;i<20;i++){
      const u=(i+.5)/20;
      const level=lane?low+u*rise/2:high-u*rise/2;
      block(first+length*u,(base+level)/2-.07,z,length/20+.002,level-base+.04,rampWidth-.04,wall);
    }
    for(const side of [-1,1]){
      const edge=z+side*(rampWidth/2-.035);
      for(const [dy,size] of [[.035,.065],[.31,.029],[.53,.045]])
        block(center,h+dy,edge,Math.hypot(length,rise/2),size,.044,rail,slope);
      for(let j=0;j<=4;j++){
        const u=j/4;
        block(first+u*length,h+.27+(u-.5)*length*Math.tan(slope),edge,.038,.54,.038,rail);
      }
    }
  }
  for(const side of [-1,1]){
    const z=runZ+gap/2+side*(gap+rampWidth-.07)/2;
    block(last+.52,mid+.53,z,1.05,.045,.045,rail);
    block(last+1.04,mid+.27,z,.05,.54,.05,rail);
    const px=x+side*(width/2-.05);
    const span=steps*step;
    block(px,mid+.54,top+span/2,.05,.048,Math.hypot(span,rise),rail,0,Math.atan2(rise,span));
    for(const u of [0,.5,1])block(px,high+.25-u*rise,top+span*u,.04,.59,.04,rail);
  }
  block(last+1.04,mid+.53,runZ+gap/2,.05,.045,gap+rampWidth,rail);
  // Low planted stone ledges frame the stairs on the free side.
  for(let j=0;j<steps-1;j++){
    const h=high-rise*j/steps;
    const px=left-.22,z=top+(j+.5)*step;
    plinth(px,z,.51,step,h);
    block(px,h+.073,z,.41,.15,step,j%2?'#64936b':'#78a56c');
  }
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.84}),parts.length);
  parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new THREE.Color(c));});
  mesh.name='階地花園・樓梯與折返坡道';
  mesh.receiveShadow=mesh.castShadow=true;
  return mesh;
}

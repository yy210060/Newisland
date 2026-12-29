import {
  BoxGeometry, CanvasTexture, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, Vector3
} from 'three';
import {memorialId} from './memorial.js';
import {groundById,links} from './islands.js';
import {islandTopOutline} from './terrain.js';

// The two shorelines meet the walks obliquely. Follow the actual edge at
// either side of the deck rather than planting one post beyond the kerb.
function entrance(area, [start,bend]){
  const forward=bend.clone().sub(start).setY(0).normalize();
  const right=new Vector3(forward.z,0,-forward.x);
  const outline=islandTopOutline(groundById.get(area));
  function post(offset){
    const p=start.clone().addScaledVector(right,offset);
    let run=Infinity;
    for(let i=0;i<outline.length;i++){
      const a=outline[i], b=outline[(i+1)%outline.length];
      const u=(a.x-p.x)*right.x+(a.z-p.z)*right.z;
      const v=(b.x-p.x)*right.x+(b.z-p.z)*right.z;
      if(u*v>0 || u===v)continue;
      const hit=a.clone().lerp(b,u/(u-v)).sub(p).dot(forward);
      if(hit>0)run=Math.min(run,hit);
    }
    return p.addScaledVector(forward,Number.isFinite(run)?Math.max(0,run-.32):.58);
  }
  const left=post(-.66),other=post(.66);
  const tangent=other.clone().sub(left).normalize();
  const axis=new Vector3(-tangent.z,0,tangent.x);
  return {area,position:left.clone().lerp(other,.5),axis,half:left.distanceTo(other)/2};
}

const signText=['請於此停步','Please stop here'];
let face;
function plaque(){
  if(face)return face;
  face=new MeshBasicMaterial({color:'#163b3d',toneMapped:false});
  if(typeof document==='undefined')return face;
  const canvas=document.createElement('canvas');
  canvas.width=800;canvas.height=320;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return face;
  ctx.fillStyle='#163b3d';
  ctx.fillRect(0,0,800,320);
  ctx.strokeStyle=ctx.fillStyle='#f6d69b';
  ctx.lineWidth=5;
  ctx.strokeRect(14,14,772,292);
  ctx.lineWidth=12;
  ctx.beginPath();ctx.arc(109,160,56,0,Math.PI*2);ctx.stroke();
  ctx.fillRect(75,153,68,14);
  ctx.fillStyle='#fff9e8';
  ctx.textAlign='center';
  ctx.font='700 105px "Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif';
  ctx.fillText(signText[0],481,157,551);
  ctx.font='600 63px system-ui,sans-serif';
  ctx.fillText(signText[1],481,249,542);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  face.color.set(0xffffff);
  face.map=map;
  return face;
}

const block=new BoxGeometry(), trim=new MeshStandardMaterial({roughness:.73,metalness:.12});
const panel=new PlaneGeometry(1.36,.544);
function build(gate){
  const group=new Group(),part=new Object3D(),tint=new Color();
  group.name='memorial-gate-'+gate.area;
  group.userData.island=memorialId;
  group.position.copy(gate.position);
  // The front of the plaque faces back along the incoming pavement.
  group.rotation.y=Math.atan2(-gate.axis.x,-gate.axis.z);
  const bars=new InstancedMesh(block,trim,32);
  bars.count=0;
  bars.castShadow=bars.receiveShadow=true;
  function box(x,y,z,w,h,d,color){
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.updateMatrix();
    bars.setMatrixAt(bars.count,part.matrix);
    bars.setColorAt(bars.count++,tint.set(color));
  }
  const stone='#d5c8ad',green='#204447',brass='#d6a964',width=2*gate.half;
  for(const side of [-1,1]){
    const x=side*gate.half;
    box(x,.112,0,.203,.25,.247,stone);
    box(x,.26,0,.221,.053,.259,brass);
    box(x,.596,0,.115,.624,.128,green);
    box(x,.872,0,.147,.042,.154,brass);
    box(x,.949,0,.155,.109,.168,stone);
    box(x,1.022,0,.18,.037,.19,brass);
    box(side*.47,1.015,0,.06,.5,.07,green);
  }
  box(0,.189,0,width,.09,.092,green);
  box(0,.749,0,width,.105,.127,green);
  box(0,.813,0,width,.025,.142,brass);
  for(let i=-4;i<=4;i++)box(i*width/10,.452,0,.046,.51,.048,green);
  box(0,1.155,.057,1.405,.586,.091,green);
  box(0,1.457,.057,1.434,.028,.12,brass);
  const sign=new Mesh(panel,plaque());
  sign.name='memorial-stop-sign';
  sign.userData.label=signText.join(' / ');
  sign.position.set(0,1.155,.106);
  group.add(bars,sign);
  return group;
}

export function memorialAccess(bridgePath){
  const gates=links.filter(([a,b])=>a===memorialId||b===memorialId).map(([a,b])=>{
    const line=bridgePath(a,b);
    return a===memorialId?entrance(b,line.reverse()):entrance(a,line);
  });
  function nearMemorialGate({x,y,z}){
    return gates.find(({axis,position:p})=>{
      const dx=x-p.x,dz=z-p.z;
      const depth=dx*axis.x+dz*axis.z;
      return Math.abs(y-p.y)<.65 && depth>=-3.4 && depth<=.35 &&
        Math.abs(dx*axis.z-dz*axis.x)<1.75;
    });
  }
  function memorialBlocked(x,z){
    for(const {axis,position:p,half} of gates){
      const dx=x-p.x,dz=z-p.z;
      if(Math.abs(dx*axis.x+dz*axis.z)<.36 &&
        Math.abs(dx*axis.z-dz*axis.x)<half+.24)return true;
    }
    return false;
  }
  function makeMemorialGates(){
    const group=new Group();
    group.name='memorial-entrances';
    for(const gate of gates)group.add(build(gate));
    return group;
  }
  return {memorialGates:gates,nearMemorialGate,memorialBlocked,makeMemorialGates};
}

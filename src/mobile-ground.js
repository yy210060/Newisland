import { BufferGeometry, BufferAttribute } from 'three';

// Collapse a short edge only inside a level, closed fan. Keep every edge on
// the shoreline, hole rims and changes of grade, and reject folded faces.
export function mobileGroundView(geometry) {
  const {position,normal}=geometry.attributes;
  const p=position.array,n=normal.array,index=geometry.index.array;
  const start=geometry.groups[1].start, end=index.length;
  const first=new Int32Array(position.count).fill(-1);
  const next=new Int32Array(end-start);
  const map=new Uint32Array(position.count);
  const locked=new Uint8Array(position.count);
  const level=Math.fround(1.65);
  for(let i=0;i<position.count;i++){
    map[i]=i;
    locked[i]=Number(p[i*3+1]!==level||n[i*3]!==0||n[i*3+2]!==0);
  }
  // Build incident face lists. A vertex belongs to a slope even when the
  // sampled normal at the precise bank foot still points straight upwards.
  for(let k=start;k<end;k+=3){
    const a=index[k],b=index[k+1],c=index[k+2];
    if(p[a*3+1]!==level || p[b*3+1]!==level || p[c*3+1]!==level){
      locked[a]=locked[b]=locked[c]=1;
      continue;
    }
    next[k-start]=first[a];first[a]=k;
    next[k+1-start]=first[b];first[b]=k+1;
    next[k+2-start]=first[c];first[c]=k+2;
  }
  const outs=new Uint32Array(36),ins=new Uint32Array(36);
  for(let v=0;v<first.length;v++){
    if(locked[v]||first[v]===-1)continue;
    let edges=0;
    for(let k=first[v];k!==-1&&edges<outs.length;k=next[k-start]){
      const j=k%3;
      outs[edges]=index[k+(j===2?-2:1)];
      ins[edges++]=index[k+(j===0?2:-1)];
    }
    if(edges<3||edges===outs.length)continue;
    let best=v,distance=1.02,closed=true;
    const x=p[v*3],z=p[v*3+2];
    for(let i=0;i<edges;i++){
      let rev=0;
      while(rev<edges&&ins[rev]!==outs[i])rev++;
      if(rev===edges){closed=false;break;}
      const to=map[outs[i]];
      if(n[to*3]||n[to*3+2])continue;
      const dx=x-p[to*3],dz=z-p[to*3+2],dist=dx*dx+dz*dz;
      if(dist<distance){best=to;distance=dist;}
    }
    if(!closed||best===v)continue;
    let valid=true;
    for(let i=0;i<edges;i++){
      const b=map[outs[i]],c=map[ins[i]];
      if(best===b||best===c||b===c)continue;
      const bx=p[b*3]-p[best*3],bz=p[b*3+2]-p[best*3+2];
      const cx=p[c*3]-p[best*3],cz=p[c*3+2]-p[best*3+2];
      if(bz*cx-bx*cz<=1e-8){valid=false;break;}
    }
    if(valid){map[v]=best;locked[best]=1;}
  }
  const slim=new index.constructor(index.length);
  slim.set(index.subarray(0,start));
  let count=start;
  for(let k=start;k<end;k+=3){
    const a=map[index[k]],b=map[index[k+1]],c=map[index[k+2]];
    if(a===b||a===c||b===c)continue;
    slim[count++]=a;slim[count++]=b;slim[count++]=c;
  }
  if(count>=index.length*.95)return geometry;
  const view=new BufferGeometry();
  for(const name in geometry.attributes)view.setAttribute(name,geometry.attributes[name]);
  view.setIndex(new BufferAttribute(slim.slice(0,count),1));
  view.addGroup(0,start,0);
  view.addGroup(start,count-start,1);
  view.userData={...geometry.userData};
  geometry.addEventListener('dispose',()=>view.dispose());
  return view;
}

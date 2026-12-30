import {Box3, MathUtils, Matrix4, Ray, Sphere, Vector3} from 'three';

// Only index the static map once the visitor actually looks over their
// character's shoulder. A campus visit need not unpack village windows.
const cell = n => Math.floor(n/5);
const key = (i,j) => i+j*65536;
function occluders(roots) {
  const pending=new Map(), bins=new Map(), loaded=new WeakSet();
  const sphere=new Sphere(), box=new Box3(), matrix=new Matrix4();
  function insert(map,minX,minZ,maxX,maxZ,record) {
    for(let j=cell(minZ);j<=cell(maxZ);j++)for(let i=cell(minX);i<=cell(maxX);i++){
      const id=key(i,j);
      if(!map.has(id))map.set(id,[]);
      map.get(id).push(record);
    }
  }
  function gather(node){
    // The original instances are retained for picking. The two alternate
    // render batches repeat those same shapes at different viewing scales.
    if(node.name==='district-drawing'||node.name==='overview-blocks'||node.userData.walkLeaf)return;
    if(node.isMesh && !node.isSkinnedMesh && !node.userData.nightLight &&
       node.material?.visible!==false && !node.material?.transparent && node.geometry.attributes.position){
      const data=node.isInstancedMesh?node:node.geometry;
      if(!data.boundingSphere)data.computeBoundingSphere();
      sphere.copy(data.boundingSphere).applyMatrix4(node.matrixWorld);
      const {center:{x,z},radius:r}=sphere;
      if(Number.isFinite(r)&&r>0)insert(pending,x-r,z-r,x+r,z+r,node);
    }
    for(const child of node.children)gather(child);
  }
  for(const root of roots){
    root.updateWorldMatrix(true,true);
    gather(root);
  }

  const a=new Vector3(), b=new Vector3(), c=new Vector3();
  function vertex(out,g,i){
    return out.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i);
  }
  function add(record) {
    // Keep the same geometry as the transformed bounds. Opening a walk
    // from the overview may switch the display mesh's level of detail
    // after this first frame, before the next turn tests these objects.
    record.geometry=record.mesh.geometry;
    const {min,max}=record.box;
    insert(bins,min.x,min.z,max.x,max.z,record);
  }
  function unpack(mesh){
    if(loaded.has(mesh))return;
    loaded.add(mesh);
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    for(let n=0;n<(mesh.isInstancedMesh?mesh.count:1);n++){
      if(mesh.isInstancedMesh)mesh.getMatrixAt(n,matrix).premultiply(mesh.matrixWorld);
      else matrix.copy(mesh.matrixWorld);
      box.copy(g.boundingBox).applyMatrix4(matrix);
      const {min,max}=box;
      if(box.isEmpty() || Math.max(max.x-min.x,max.y-min.y,max.z-min.z)<.05)continue;

      // A merged gate, ridge or tube can wrap open space. In particular
      // the railway's TubeGeometry bounds contain the entire archipelago.
      // Keep only solid boxes on the cheap path for standalone meshes.
      if(!mesh.isInstancedMesh && g.type!=='BoxGeometry'){
        const count=(g.index??g.attributes.position).count;
        for(let start=0;start<count;start+=192){
          const end=Math.min(start+192,count);
          box.makeEmpty();
          for(let i=start;i<end;i++)box.expandByPoint(vertex(a,g,i));
          add({mesh,box:box.clone().applyMatrix4(matrix),start,end});
        }
      }else{
        // Resolve the actual local box on rotated fences and building wings.
        const m=matrix.elements;
        const inverse=m[1]||m[2]||m[4]||m[6]||m[8]||m[9]?matrix.clone().invert():null;
        add({mesh,box:box.clone(),inverse});
      }
    }
  }
  const ray=new Ray(), local=new Ray(), hit=new Vector3(), offset=new Vector3();
  const corridor=new Box3();
  let frame=0;
  function intersect(record,limit){
    if(!ray.intersectsBox(record.box))return limit;
    const {mesh,inverse,start,end,geometry:g}=record;
    if(start!==undefined){
      const world=mesh.matrixWorld;
      for(let i=start;i+2<end;i+=3){
        vertex(a,g,i).applyMatrix4(world);
        vertex(b,g,i+1).applyMatrix4(world);
        vertex(c,g,i+2).applyMatrix4(world);
        if(ray.intersectTriangle(a,b,c,false,hit))limit=Math.min(limit,ray.origin.distanceTo(hit));
      }
      return limit;
    }
    const beam=inverse?local.copy(ray).applyMatrix4(inverse):ray;
    const solid=inverse?g.boundingBox:record.box;
    if(solid.containsPoint(beam.origin))return 0;
    if(beam.intersectBox(solid,hit)){
      if(!inverse)return Math.min(limit,ray.origin.distanceTo(hit));
      // Ratio in local space equals ratio in world space. Avoid an extra
      // inverse for each ray that encounters a rotated building facade.
      const localLength=a.copy(ray.direction).add(ray.origin).applyMatrix4(inverse).distanceTo(beam.origin);
      if(localLength>0)return Math.min(limit,beam.origin.distanceTo(hit)/localLength);
    }
    return limit;
  }
  return (anchor,direction,reach,heading,margin)=>{
    frame++;
    ray.set(anchor,direction);
    ray.at(reach+margin,hit);
    corridor.makeEmpty().expandByPoint(anchor).expandByPoint(hit).expandByScalar(margin);
    const {min,max}=corridor;
    // Sample the centre and both shoulders. A narrow post should not enter
    // the lens just because its centre misses the middle ray by a few cm.
    let distance=reach+margin;
    offset.set(Math.cos(heading)*margin,0,Math.sin(heading)*margin);
    for(let j=cell(min.z);j<=cell(max.z);j++)for(let i=cell(min.x);i<=cell(max.x);i++){
      const id=key(i,j), batch=pending.get(id);
      if(batch){for(const part of batch)unpack(part);pending.delete(id);}
      const candidates=bins.get(id);
      if(!candidates)continue;
      scan: for(const record of candidates){
        if(record.frame===frame||!corridor.intersectsBox(record.box))continue;
        record.frame=frame;
        for(let node=record.mesh;node;node=node.parent)if(!node.visible)continue scan;
        ray.origin.copy(anchor);
        distance=intersect(record,distance);
        ray.origin.add(offset);
        distance=intersect(record,distance);
        ray.origin.addScaledVector(offset,-2);
        distance=intersect(record,distance);
        ray.origin.copy(anchor).y+=margin*.65;
        distance=intersect(record,distance);
        ray.origin.y-=margin*1.3;
        distance=intersect(record,distance);
        if(distance<.7)return 0;
      }
    }
    return Math.max(0,distance-margin);
  };
}

// Stop at the exact value once the remaining change is subpixel. Otherwise
// a stationary camera keeps invalidating its projection long after entry.
function follow(value,target,rate,dt){
  return !dt || value===undefined || Math.abs(value-target)<.0001
    ? target : MathUtils.damp(value,target,rate,dt);
}

export function createWalkCamera(solids=[],floor,indoors,roomClip) {
  const anchor=new Vector3(),direction=new Vector3(),end=new Vector3();
  let clip,reach,room,shoulder,hidden=false;
  function reset(){reach=room=shoulder=undefined;hidden=false;}
  function aim(view,focus,aspect,feet,heading,pitch,third,dt=1/60,reduced=false){
    const frame=!reduced && dt>0 && dt<.25?dt:0;
    const ratio=aspect>0&&Number.isFinite(aspect)?aspect:1;
    const narrow=1-MathUtils.smoothstep(ratio,.56,1.5);
    const dx=Math.sin(heading), dz=-Math.cos(heading);
    const tilt=MathUtils.clamp(pitch,-1.3,1.3);
    anchor.copy(feet);
    anchor.y+=1.05;
    let distance=0;
    if(!third)reset();
    else{
      clip??=occluders(solids);
      // Ease the desired composition before testing the current room's
      // walls. Never interpolate two camera points across a door jamb.
      room=follow(room,MathUtils.clamp(indoors?.(feet)??0,0,1),14,frame);
      const arm=3.08+.25*narrow-room*(.83+.12*narrow);
      const rise=MathUtils.clamp(.34-tilt-.028*room,-.21,1.34);
      direction.set(-dx*Math.cos(rise),Math.sin(rise),-dz*Math.cos(rise));
      end.copy(anchor).addScaledVector(direction,arm);
      const surface=floor?.(end.x,end.z,feet.y);
      if(Number.isFinite(surface)&&end.y<surface+.22){
        const y=Math.min(.96,(surface+.22-anchor.y)/arm);
        const length=Math.sqrt(1-y*y);
        direction.set(-dx*length,y,-dz*length);
      }
      const available=clip(anchor,direction,roomClip?.(anchor,direction,arm)??arm,heading,.12);
      // Retract immediately, ease back only when the entire view is clear.
      // One extra handspan on release avoids flashing in and out at corners.
      reach=available<reach?available:follow(reach,available,9,frame);
      // Fold in before the lens reaches the avatar. A sudden obstruction
      // can shorten the arm immediately while the lens and pitch keep
      // easing. On release both stay within the newly tested corridor.
      const clearance=MathUtils.smoothstep(reach,.60,1.38);
      shoulder=follow(shoulder,clearance,16,frame);
      distance=reach*Math.min(shoulder,clearance);
      hidden=distance<(hidden?1.15:.95);
    }
    const visible=third&&!hidden;
    view.position.copy(anchor);
    if(third)view.position.addScaledVector(direction,distance);
    if(shoulder===1 && distance>0){
      focus.copy(anchor);
    }else{
      const look=third?MathUtils.lerp(tilt,-Math.asin(direction.y),shoulder):tilt;
      const length=third?MathUtils.lerp(2.8,Math.max(.05,distance),shoulder):2.8;
      focus.set(dx*Math.cos(look),Math.sin(look),dz*Math.cos(look)).multiplyScalar(length).add(view.position);
    }
    const fov=67+18*narrow-(third?shoulder*(11-10*room):0);
    if(view.fov!==fov||view.near!==.035||view.aspect!==ratio){
      view.aspect=ratio;
      view.fov=fov;
      view.near=.035;
      view.updateProjectionMatrix();
    }
    view.lookAt(focus);
    return visible;
  }
  return {aim,reset};
}

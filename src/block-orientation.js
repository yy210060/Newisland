import {BufferAttribute,BufferGeometry,DynamicDrawUsage,FrontSide,Matrix3,Matrix4,Vector3} from 'three';

// Static render copies only. Animated foliage and the original picking and
// shadow meshes must never use the camera-facing subset.
const margin=.041;

function eligible(mesh){
  const {geometry:g,material:m,userData:data}=mesh;
  return mesh.isMesh && !mesh.isSkinnedMesh && !mesh.morphTexture &&
    !g.morphAttributes.position && !data.sliding && !data.nightLight &&
    (data.districtBatch==null||data.districtBatch===.025) &&
    (m.isMeshBasicMaterial||m.isMeshStandardMaterial) && m.side===FrontSide &&
    !m.transparent && !m.wireframe && !m.displacementMap &&
    g.drawRange.start===0 && g.drawRange.count>=(g.index??g.attributes.position).count;
}

// A triangle may be skipped only if it faces away in *every* instance.
// The support point of the normal bounds gives an upper bound on all
// those dot products. Keep grazing triangles, allowing for camera drift.
function select({mesh,source,view,indices,bounds},x,y,z){
  const ix=x>0?3:0,iy=y>0?4:1,iz=z>0?5:2;
  const out=view.index.array;
  let count=0;
  for(let j=0,i=0;j<bounds.length;j+=6,i+=3){
    if(bounds[j+ix]*x+bounds[j+iy]*y+bounds[j+iz]*z < -margin)continue;
    out[count++]=indices[i];
    out[count++]=indices[i+1];
    out[count++]=indices[i+2];
  }
  if(count===indices.length){mesh.geometry=source;return;}
  view.setDrawRange(0,count);
  view.index.needsUpdate=true;
  mesh.geometry=view;
}

// Preparation runs in idle slices and never changes visible geometry. Each
// view shares all original attributes, including the facade atlas layer.
export function* prepareOrientation(meshes){
  const entries=[],normals=new WeakMap();
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),normal=new Vector3();
  const world=new Matrix4(),transform=new Matrix3();
  let work=0;
  for(const mesh of meshes){
    if(!eligible(mesh))continue;
    const source=mesh.geometry,position=source.attributes.position;
    const size=(source.index??position).count,instances=mesh.isInstancedMesh?mesh.count:1;
    if(!instances||size%3||size*instances<3*128)continue;
    let faces=normals.get(source);
    if(!faces){
      const indices=source.index?.array??(size<65535?new Uint16Array(size):new Uint32Array(size));
      const axes=new Float32Array(size);
      for(let i=0;i<size;i+=3){
        if(!source.index){indices[i]=i;indices[i+1]=i+1;indices[i+2]=i+2;}
        // Use winding, not interpolated shading normals on bevels or roofs.
        a.fromBufferAttribute(position,indices[i]);
        b.fromBufferAttribute(position,indices[i+1]);
        c.fromBufferAttribute(position,indices[i+2]);
        b.sub(a).cross(c.sub(a)).normalize().toArray(axes,i);
        if(++work===2048){work=0;yield;}
      }
      faces={indices,axes};
      normals.set(source,faces);
    }
    const {indices,axes}=faces,bounds=new Float32Array(size*2);
    let valid=true;
    for(let k=0;k<instances;k++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(k,world);world.premultiply(mesh.matrixWorld);}
      else world.copy(mesh.matrixWorld);
      if(!(world.determinant()>0)){valid=false;break;}
      transform.getNormalMatrix(world);
      for(let i=0,j=0;i<size;i+=3,j+=6){
        normal.fromArray(axes,i).applyMatrix3(transform).normalize();
        const {x,y,z}=normal;
        if(k===0){
          bounds[j]=bounds[j+3]=x;
          bounds[j+1]=bounds[j+4]=y;
          bounds[j+2]=bounds[j+5]=z;
        }else{
          bounds[j]=Math.min(bounds[j],x);
          bounds[j+1]=Math.min(bounds[j+1],y);
          bounds[j+2]=Math.min(bounds[j+2],z);
          bounds[j+3]=Math.max(bounds[j+3],x);
          bounds[j+4]=Math.max(bounds[j+4],y);
          bounds[j+5]=Math.max(bounds[j+5],z);
        }
        if(++work===2048){work=0;yield;}
      }
    }
    if(!valid)continue;
    const view=new BufferGeometry();
    for(const [name,attribute] of Object.entries(source.attributes))view.setAttribute(name,attribute);
    view.setIndex(new BufferAttribute(indices.slice(),1).setUsage(DynamicDrawUsage));
    view.boundingBox=source.boundingBox;
    view.boundingSphere=source.boundingSphere;
    entries.push({mesh,source,view,indices,bounds});
  }
  function restore(){
    for(const {mesh,source,view} of entries)if(mesh.geometry===view)mesh.geometry=source;
  }
  return function apply({x,y,z}){
    for(const entry of entries)select(entry,x,y,z);
    return restore;
  };
}

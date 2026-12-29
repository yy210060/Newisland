import {BufferGeometry,CatmullRomCurve3,Color,Float32BufferAttribute,Group,MathUtils,
  Mesh,MeshStandardMaterial,Vector3} from 'three';
import {groundById} from './islands.js';

const campus=groundById.get('soochow');
const origin=new Vector3(campus.x+4.65,1.70,campus.z+14.45);
const turf=1.68;
const left=-.57,right=1.33,start=-5.73,end=-1.03;
const grade=z=>1.70-.010*MathUtils.clamp((z-start)/(end-start),0,1);

// Keep the head of the bank under the existing campus. Pull the east
// shoulder back from the housing bridge and round the exposed point.
const curve=new CatmullRomCurve3([
  [-3.45,-1.95],[-2.48,-2.92],[-1.31,-3.42],[-.80,-4.18],[.21,-4.35],
  [1.21,-4.1],[1.83,-2.60],[2.34,-1.02],[2.27,.21],[2.32,1.52],
  [2.02,2.55],[1.23,3.12],[-.34,3.23],[-1.47,3.14],[-2.51,3.12],
  [-3.31,2.52],[-3.55,1.35],[-3.46,.17]
].map(([x,z])=>new Vector3(x,turf,z)),true);
const rim=curve.getSpacedPoints(64);
const edges=rim.slice(1).map((p,i)=>{
  const a=rim[i],dx=p.x-a.x,dz=p.z-a.z;
  return {x:a.x,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz)};
});

// Test the same sampled lip that is drawn. A positive margin keeps planted
// details and visitors' feet inboard, including at the concave landing.
export function insideGarden(dx,dz,margin=0){
  if(dx< -3.7||dx>2.5||dz< -4.5||dz>3.4)return false;
  let inside=false;
  for(const e of edges){
    const x=dx-e.x,z=dz-e.z;
    if((z<0)!==(z<e.dz)&&x<z*e.dx/e.dz)inside=!inside;
    if(margin>0){
      const t=MathUtils.clamp((x*e.dx+z*e.dz)*e.inv,0,1);
      if((x-t*e.dx)**2+(z-t*e.dz)**2<margin*margin)return false;
    }
  }
  return inside;
}

export function gardenSurface(x,z,nearY){
  const u=x-origin.x,v=z-origin.z;
  const level=u>=left&&u<=right&&v>=start&&v<=end?grade(v):
    insideGarden(u,v,.18)?turf:null;
  return level!==null&&Number.isFinite(nearY)&&Math.abs(nearY-level)>.21?null:level;
}

export function createCampusGarden(){
  const group=new Group(),xyz=[],rgb=[],tint=new Color();
  group.position.copy(origin);
  group.name='campus-garden';
  function vertex(p,color,shade=1){
    xyz.push(p.x,p.y-origin.y,p.z);
    tint.set(color).multiplyScalar(shade).toArray(rgb,rgb.length);
  }
  function quad(a,b,c,d,color,shade=1){
    for(const p of [a,b,c,a,c,d])vertex(p,color,shade);
  }
  const center=new Vector3(-.44,turf,-.26);
  const grass=p=>vertex(p,'#94b765',.92+.06*Math.cos(3*p.x+p.z)+.052*Math.sin(p.x-2.5*p.z));
  const sections=rim.map((p,i)=>{
    const n=i%edges.length;
    const dir=curve.getTangentAt(n/edges.length);
    const normal=new Vector3(dir.z,0,-dir.x);
    // The original bank already supports the north-eastern shoulder.
    // Avoid projecting its underwater footing beneath the housing bridge.
    const toe=1-.72*MathUtils.smoothstep(-p.z,1.9,3.55)*MathUtils.smoothstep(p.x,0,1.12);
    return (out,y)=>p.clone().addScaledVector(normal,out>0?out*toe:out).setY(y);
  });
  // A broad dark footing under the water, tide-stained masonry above and
  // staggered capstones. Only the exposed bank carries the brick border.
  const courses=[
    [.62,-.55,'#395d57'],[.50,.18,'#50786a'],[.39,.48,'#768674'],
    [.35,.53,'#536158'],[.29,.78,'#887e6c'],[.26,1.04,'#9d937f'],
    [.22,1.31,'#716350'],[.19,1.41,'#a89679'],[.22,1.47,'#cdb390'],
    [.19,1.60,'#e2c69e'],[0,turf]
  ];
  for(let i=0;i<edges.length;i++){
    const a=sections[i],b=sections[i+1],p=rim[i],q=rim[i+1];
    // Interpolate the turf colour across the bank, including the centre.
    let fromP=center,fromQ=center;
    for(let j=1;j<=5;j++){
      const w=center.clone().lerp(p,j/5),r=center.clone().lerp(q,j/5);
      if(j>1){grass(fromP);grass(fromQ);grass(r);}
      grass(fromP);grass(r);grass(w);
      fromP=w;fromQ=r;
    }
    for(let j=0;j<courses.length-1;j++){
      const [o,h,c]=courses[j],[o2,h2]=courses[j+1];
      quad(a(o,h),a(o2,h2),b(o2,h2),b(o,h),c,.95+.086*Math.sin(i*4.7+j*9));
    }
    if(p.x<0?p.z<.1:p.z< -2.71)continue;
    const s=a(-.155,turf+.013),t=b(-.155,turf+.013);
    quad(s,t,b(0,turf),a(0,turf),'#825b43');
    const u=s.clone().lerp(t,.032),v=s.clone().lerp(t,.968);
    const w=a(0,turf).lerp(b(0,turf),.968),r=a(0,turf).lerp(b(0,turf),.032);
    for(const point of [u,v,w,r])point.y+=.008;
    quad(u,v,w,r,['#ba6946','#e0a56f','#cf8154'][i%3]);
  }
  // Slabs on a continuous mortar bed. Their faces use the walking grade,
  // including the short stretch inside the original shoreline.
  function paving(x,u,z,v,offset,c){
    const at=(px,pz)=>new Vector3(px,grade(pz)+offset,pz);
    quad(at(x,z),at(x,v),at(u,v),at(u,z),c);
  }
  paving(left,right,start,end,-.005,'#a08a6e');
  for(const x of [left,right]){
    const p=new Vector3(x,grade(start),start),q=new Vector3(x,grade(end),end);
    const a=p.clone().setY(1.63),b=q.clone().setY(1.63);
    if(x===left)quad(a,b,q,p,'#977454');
    else quad(a,p,q,b,'#977454');
  }
  const step=(end-start)/17;
  for(let i=0;i<17;i++){
    const z=start+step*i;
    for(const x of [left,right-.126])paving(x,x+.126,z+.004,z+step-.004,.002,i%2?'#bb744f':'#cc8858');
    for(let j=0;j<4;j++){
      const x=left+.133+(j-(i%2)*.5)*.546;
      const u=Math.min(x+.538,right-.133);
      if(x<u)paving(Math.max(x,left+.133),u,z+.004,z+step-.004,0,
        ['#edd2a3','#e8cc9d','#f4dab2','#e8c99c','#efd6af'][(3*i+2*j)%5]);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.computeVertexNormals();
  const mesh=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.93}));
  mesh.receiveShadow=true;
  group.add(mesh);
  return group;
}

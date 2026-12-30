import {recordRail} from './rail-footprints.js';
import * as T from 'three';
import {stationWalkwayWidth} from './rail-geometry.js';
import {bridgeRibbon} from './bridge-deck.js';
import {materialFor} from './materials.js';

const unit=new T.BoxGeometry(), cube=unit.toNonIndexed().attributes;
const steel='#315961', enamel='#4f8685', brass='#e2ae66', stone='#8b948c';
const wood=['#d6a975','#c79666','#dfb683','#d1a170','#d6ac7c'].map(c=>new T.Color(c));
const width=stationWalkwayWidth, edge=width/2-.055;
const girder=new T.MeshStandardMaterial({color:steel,roughness:.74,metalness:.13});
const frame=new T.MeshStandardMaterial({roughness:.64,metalness:.14});

// At the bend, both runs use the very same mitred cross-section. Cutting
// the planks to fit keeps the outside closed without overlapping the inside.
export function addAnjuApproach(group, ramp, lamps) {
  const normal=(a,b)=>new T.Vector3(b.z-a.z,0,a.x-b.x).normalize();
  const first=normal(ramp[0],ramp[1]), last=normal(ramp[1],ramp[2]);
  const across=[first,first.clone().add(last).divideScalar(1+first.dot(last)),last];
  const point=(i,x,y=0)=>ramp[i].clone().addScaledVector(across[i],x).setY(ramp[i].y+y);
  function add(mesh,name) {
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  // The steel pan is visible below the deck and through the narrow joints.
  const pan=bridgeRibbon(ramp,width-.016,[],{rise:-.061,thickness:.208,underside:true});
  add(new T.Mesh(pan,girder),'housing-station-pan');

  const positions=[],colors=[],uv=[],pieces=[];
  const part=new T.Object3D(),v=new T.Vector3();
  function beam(a,b,w,h,paint) {
    part.position.copy(a).lerp(b,.5);
    part.lookAt(b);
    part.scale.set(w,h,a.distanceTo(b));
    part.updateMatrix();
    pieces.push([part.matrix.clone(),paint]);
  }
  function post(p,low,high,w,d,angle,paint) {
    part.position.copy(p).setY((low+high)/2);
    part.rotation.set(0,angle,0);
    part.scale.set(w,high-low,d);
    part.updateMatrix();
    pieces.push([part.matrix.clone(),paint]);
  }
  for (let i=0;i<2;i++) {
    const a=ramp[i],b=ramp[i+1],length=a.distanceTo(b);
    const angle=Math.atan2(b.x-a.x,b.z-a.z);
    const at=(x,t,y=0)=>point(i,x,y).lerp(point(i+1,x,y),t);
    const count=Math.ceil(length/.245);
    const start=[point(i,-width/2),point(i,width/2)],end=[point(i+1,-width/2),point(i+1,width/2)];
    for (let j=0;j<count;j++) {
      const tint=wood[(i+j)%wood.length];
      const low=j===0 ? 0 : j/count+.002/length;
      const high=j===count-1 ? 1 : (j+1)/count-.002/length;
      for (let k=0;k<cube.position.count;k++) {
        const side=Number(cube.position.getX(k)>0);
        v.copy(start[side]).lerp(end[side],cube.position.getZ(k)>0 ? high : low);
        positions.push(v.x,v.y+(cube.position.getY(k)-.5)*.068,v.z);
        colors.push(tint.r,tint.g,tint.b);
        // One of the five strips of grain per board.
        uv.push(cube.uv.getX(k)*1.24,(j%5+cube.uv.getY(k))*.2);
      }
    }
    for (const side of [-1,1]) {
      const x=side*edge;
      const rail=(level,w,h,paint,t0=0,t1=1)=>beam(at(x,t0,level),at(x,t1,level),w,h,paint);
      rail(-.173,.108,.222,steel);
      rail(-.241,.118,.039,enamel);
      // The station platform is oblique. Leave space to turn at the sill.
      const from=i===0 ? .66/length : 0, to=i===1 ? 1-.12/length : 1;
      rail(.054,.096,.11,steel,from,to);
      for (const y of [.24,.40]) rail(y,.032,.031,enamel,from,to);
      rail(.58,.086,.069,brass,from,to);
      recordRail(group,at(x,from,.58),at(x,to,.58),.086);
      const spans=Math.ceil(length*(to-from)/1.38);
      for (let j=i;j<=spans;j++) {
        const p=at(x,from+(to-from)*j/spans);
        post(p,p.y+.06,p.y+.58,.071,.073,angle,steel);
        if (j%2===0 || j===spans) {
          post(p,p.y+.453,p.y+.516,.086,.087,angle,'#f2d2a3');
          // Night panes sit outside their housings on every face.
          lamps.push({x:p.x,y:p.y+.485,z:p.z,w:.10,h:.078,d:.10,angle,paint:'#ffe0a0'});
        }
      }
    }
    // Paired vertical piles and recessed caps share a crossbeam below
    // the span. No supports are placed in the station or bridge openings.
    const bays=Math.ceil(length/4);
    for (let j=1;j<=bays;j++) {
      if (i===1 && j===bays) continue;
      const t=j/bays, y=at(0,t).y;
      beam(at(-edge-.04,t,-.345),at(edge+.04,t,-.345),.275,.186,stone);
      for (const side of [-1,1]) {
        const p=at(side*(edge-.20),t);
        post(p,-.45,y-.42,.215,.23,angle,stone);
        post(p,y-.505,y-.423,.30,.309,angle,steel);
        post(p,-.21,.126,.29,.32,angle,enamel);
      }
    }
  }
  const boards=new T.BufferGeometry();
  boards.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  boards.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  boards.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  boards.computeVertexNormals();
  const timber=materialFor('timber').clone();
  timber.vertexColors=true;
  add(new T.Mesh(boards,timber),'housing-station-ramp');
  const supports=new T.InstancedMesh(unit,frame,pieces.length),color=new T.Color();
  pieces.forEach(([matrix,paint],i)=>{
    supports.setMatrixAt(i,matrix);
    supports.setColorAt(i,color.set(paint));
  });
  supports.computeBoundingSphere();
  add(supports,'housing-station-supports');
}

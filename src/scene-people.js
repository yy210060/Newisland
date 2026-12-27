import {pierHeight} from './fishing-pier.js';
import {Box3,CircleGeometry,DynamicDrawUsage,Float32BufferAttribute,Group,
  InstancedMesh,Matrix4,MeshBasicMaterial,Sphere,Vector3} from 'three';
import {groundById} from './islands.js';
import {elevation,terrainSampler} from './terrain.js';
import {makeSceneFigures} from './scene-figures.js';
import {extras,dutyPose} from './scene-routine.js';

export {casts,extras} from './scene-routine.js';

// Cache a profile of the rendered triangles on first approach. Outbound and
// return trips use the same samples, including at corners and on the beach.
function routeProfile(actor,ground) {
  if(actor.role==='fisher')return [[pierHeight,pierHeight]];
  const sample=terrainSampler(ground);
  return actor.points.slice(1).map(([x,z],i)=>{
    const [x0,z0]=actor.points[i];
    const steps=Math.ceil(Math.hypot(x-x0,z-z0)/.13);
    return Float32Array.from({length:steps+1},(_,j)=>
      sample(x0+(x-x0)*j/steps,z0+(z-z0)*j/steps));
  });
}

// The sun shadow map is cached while the camera is still. Use a soft
// contact under each pair of feet, without shadow-map redraws or hit targets.
function makeContacts() {
  const disk=new CircleGeometry(1,18).rotateX(-Math.PI/2);
  const colors=new Float32Array(disk.attributes.position.count*4).fill(1);
  for(let i=7;i<colors.length;i+=4)colors[i]=0;
  disk.setAttribute('color',new Float32BufferAttribute(colors,4));
  const shade=new InstancedMesh(disk,new MeshBasicMaterial({
    color:0x211c33,vertexColors:true,transparent:true,opacity:.39,depthWrite:false
  }),extras.length);
  shade.name='local-foot-shadows';
  shade.count=0;
  shade.frustumCulled=false;
  shade.raycast=()=>{};
  shade.instanceMatrix.setUsage(DynamicDrawUsage);
  return shade;
}

export function makeScenePeople() {
  const group=new Group();
  group.name='local-scene-people';
  group.userData.sceneryStaff=true;
  group.visible=false;
  const figures=makeSceneFigures(group,extras);
  const shade=makeContacts(),matrix=new Matrix4();
  group.add(shade);
  const point=new Vector3();
  const states=extras.map(actor=>{
    const ground=groundById.get(actor.island);
    const bounds=new Box3();
    for(const [x,z] of actor.points) {
      bounds.expandByPoint(point.set(ground.x+x,elevation(x,z,ground)+.64,ground.z+z));
    }
    if(actor.role==='fisher'){
      // The bobber can still be in frame when the person has left it.
      bounds.expandByPoint(point.set(ground.x-1.85,-.5,ground.z+7.65));
      bounds.expandByPoint(point.set(ground.x-.91,3.6,ground.z+6.4));
    }
    const sphere=bounds.getBoundingSphere(new Sphere());
    sphere.radius+=1.05;
    return {ground,sphere,active:false,profile:null};
  });

  function showDetails(view,focus,near,onlyIsland=null) {
    let changed=group.visible!==near;
    group.visible=near;
    if(!near)return changed;
    for(const state of states) {
      const active=(onlyIsland ? state.ground.id===onlyIsland :
        state.sphere.center.distanceToSquared(focus)<(34+state.sphere.radius)**2)
        && view.intersectsSphere(state.sphere);
      if(active!==state.active)changed=true;
      state.active=active;
    }
    return changed;
  }

  const pose={};
  function update(seconds,still) {
    if(!group.visible)return;
    figures.begin();
    shade.count=0;
    for(let i=0;i<states.length;i++){
      const state=states[i];
      if(!state.active)continue;
      const actor=extras[i],ground=state.ground;
      state.profile??=routeProfile(actor,ground);
      dutyPose(actor,seconds,still,pose);
      const line=state.profile[pose.segment],u=pose.progress*(line.length-1);
      const j=Math.min(line.length-2,Math.floor(u));
      const height=line[j]+(line[j+1]-line[j])*(u-j);
      point.set(ground.x+pose.x,height+.012,ground.z+pose.z);
      figures.pose(i,point,pose.angle,pose.phase,pose.motion,pose.work,still?0:seconds+actor.departure,pose.fishing);
      const radius=.34*actor.scale;
      matrix.makeScale(radius,1,.84*radius).setPosition(point);
      if(ground.biome==='beach'||ground.biome==='okinawa') {
        const {x,z}=pose;
        matrix.elements[1]=(elevation(x+.1,z,ground)-elevation(x-.1,z,ground))*5*radius;
        matrix.elements[9]=(elevation(x,z+.1,ground)-elevation(x,z-.1,ground))*5*.84*radius;
      }
      shade.setMatrixAt(shade.count++,matrix);
    }
    figures.end();
    if(shade.count)shade.instanceMatrix.needsUpdate=true;
  }
  return {group,showDetails,update};
}

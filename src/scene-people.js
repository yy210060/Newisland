import {activity,prepareActivity,additions,exchangeGaze} from './scene-activities.js';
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
function makeContacts(count) {
  const disk=new CircleGeometry(1,18).rotateX(-Math.PI/2);
  const colors=new Float32Array(disk.attributes.position.count*4).fill(1);
  for(let i=7;i<colors.length;i+=4)colors[i]=0;
  disk.setAttribute('color',new Float32BufferAttribute(colors,4));
  const shade=new InstancedMesh(disk,new MeshBasicMaterial({
    color:0x211c33,vertexColors:true,transparent:true,opacity:.39,depthWrite:false
  }),count);
  shade.name='local-foot-shadows';
  shade.count=0;
  shade.frustumCulled=false;
  shade.raycast=()=>{};
  shade.instanceMatrix.setUsage(DynamicDrawUsage);
  return shade;
}

// Clothing affects only the local street cast. Safety equipment and claimed
// outfits always take precedence. A photo season can override the forecast.
export function weatherWear(signals,hour){
  const {temp,season,rain,night}=signals??{};
  if(Number.isFinite(temp)?temp<=18:season==='winter')return 'scarf';
  if(!rain && !night && hour>=8.5 && hour<17.5 &&
    (Number.isFinite(temp)?temp>=28:season==='summer'))return 'sun';
  return null;
}
const dressed=new Set(['reader','student','parent','advocate','traveller','neighbour','shopper','speaker','teacher','designer']);
export function makeScenePeople() {
  const group=new Group();
  group.name='local-scene-people';
  group.userData.sceneryStaff=true;
  group.visible=false;
  const cast=extras.concat(additions);
  const figures=makeSceneFigures(group,cast);
  const shade=makeContacts(cast.length),matrix=new Matrix4();
  group.add(shade);
  const point=new Vector3();
  // Walking conversations reuse rendered poses. They are not additional
  // raycast targets or collision obstacles, and never enter the roster.
  const positions=[],neighbours=[];
  const states=cast.map(actor=>{
    const job=prepareActivity(actor);
    const ground=actor.ground??groundById.get(actor.island);
    const bounds=new Box3();
    for(const [x,z] of job?.path??actor.points) {
      bounds.expandByPoint(point.set(ground.x+x,(job?.y??elevation(x,z,ground))+.64,ground.z+z));
    }
    if(actor.role==='fisher'){
      // The bobber can still be in frame when the person has left it.
      bounds.expandByPoint(point.set(ground.x-1.85,-.5,ground.z+8.65));
      bounds.expandByPoint(point.set(ground.x-.91,3.6,ground.z+7.4));
    }
    const sphere=bounds.getBoundingSphere(new Sphere());
    sphere.radius+=1.05;
    if(actor.island==='learning-island'){
      sphere.center.set(ground.x-1,2.25,ground.z);sphere.radius=10;
    }
    const position=new Vector3();
    return {ground,sphere,job,position,contact:{actor,feet:position},active:false,profile:null};
  });

  // Cull a shared desk as one unit. A cropped partner still participates
  // in the exchange, so panning cannot switch the other person's gaze.
  const desks=new Map();
  for(const state of states){
    if(state.job?.action!=='partner')continue;
    const key=state.ground.id;
    const other=desks.get(key);
    if(!other){desks.set(key,state);continue;}
    other.peer=state;
    state.peer=other;
    state.sphere=other.sphere.union(state.sphere);
  }

  let interior=null,dirty=true,staticFrame=false,afterDark=false;
  const activeIndices=[];
  function showDetails(view,focus,near,onlyIsland=null,room=null) {
    let changed=group.visible!==near || interior!==room;
    interior=room;
    group.visible=near;
    if(!near){positions.length=neighbours.length=0;dirty=true;return changed;}
    activeIndices.length=0;
    for(let i=0;i<states.length;i++) {
      const state=states[i];
      const inRoom=state.job?.room===room || (!state.job?.room && (!room ||
        room==='school' && cast[i].island==='learning-island'));
      const active=inRoom && (onlyIsland ? state.ground.id===onlyIsland :
        state.sphere.center.distanceToSquared(focus)<(34+state.sphere.radius)**2)
        && view.intersectsSphere(state.sphere);
      if(active!==state.active)changed=true;
      state.active=active;
      if(active)activeIndices.push(i);
    }
    dirty ||= changed;
    return changed;
  }

  const pose={}, day={};
  function update(seconds,still,trip=null,signals=null) {
    if(!group.visible)return;
    const night=Boolean(signals?.night);
    const hour=Number.isFinite(signals?.now)?(signals.now/3600000+8)%24:12;
    const shift=Math.floor(hour*2);
    const raining=Boolean(signals?.rain);
    const wear=weatherWear(signals,hour);
    if(day.wear!==wear){dirty=true;day.wear=wear;}
    if(raining!==day.rain){
      day.rain=raining;
      day.rainStarted=seconds;
      dirty=true;
    }
    day.positions=signals?.positions;
    day.hour=hour;
    // Skip all rig math and GPU uploads for a frozen, unchanged view.
    if(!dirty && still && staticFrame && night===afterDark && shift===day.shift)return;
    day.shift=shift;
    dirty=false;
    staticFrame=still;
    afterDark=night;
    figures.begin();
    positions.length=neighbours.length=0;
    shade.count=0;
    for(const i of activeIndices)states[i].staged=activity(cast[i],states[i].job,seconds,still,trip,day);
    for(const i of activeIndices){
      const state=states[i];
      const actor=cast[i],ground=state.ground;
      const staged=state.staged;
      if(state.peer){
        // In the plaza and at the interview the second actor speaks first.
        const reverse=actor.island==='plaza'||actor.island==='expression';
        exchangeGaze(staged,state.peer.staged,state.job.index===(reverse?1:0));
      }
      if(staged){
        if(interior && !(staged.inside && interior==='school') && state.job?.room!==interior)continue;
        staged.night=night;
        if(!staged.inside&&!state.job?.room&&!staged.job?.barefoot&&dressed.has(actor.role)){
          staged.wear=wear;
          staged.gust=still?0:Math.min(1,(signals?.wind??0)/28);
        }
        if(night && staged.inside && actor.island==='learning-island'){
          if(staged.action==='teach'||staged.action==='board')staged.action='teach';
          if(staged.action==='hand'||staged.action==='answer'||staged.action==='stretch')staged.action='read';
        }
        if(!still && signals){
          if(staged.action==='flag')staged.railTime=signals.railTime;
          if(staged.action==='scroll')staged.notice=signals.notice;
          if(staged.action==='operator')staged.arrival=signals.wheel();
        }
        if(staged.station){
          const at=staged.station;
          if(state.job.y==null)state.sample??=actor.sample??terrainSampler(ground);
          state.surface??=state.job.y??state.sample(at.x,at.z);
          figures.fixture(actor,staged,ground,state.surface+.009);
        }
        if(staged.hidden)continue;
        const y=staged.y??state.job?.y??state.sample(staged.x,staged.z);
        point.set(ground.x+staged.x,y+.009+(staged.lift??0),ground.z+staged.z);
        figures.pose(i,point,staged.angle,staged.phase,staged.motion,staged.work??1,
          still?0:seconds+i,null,staged);
        if(staged.motion>0)positions.push(state.position);
      }else{
        if(interior)continue;
        state.profile??=routeProfile(actor,ground);
        dutyPose(actor,seconds,still,pose);
        const line=state.profile[pose.segment],u=pose.progress*(line.length-1);
        const j=Math.min(line.length-2,Math.floor(u));
        const height=line[j]+(line[j+1]-line[j])*(u-j);
        point.set(ground.x+pose.x,height+.012,ground.z+pose.z);
        figures.pose(i,point,pose.angle,pose.phase,pose.motion,pose.work,still?0:seconds+actor.departure,pose.fishing);
      }
      state.position.copy(point);
      if(!interior&&!staged?.inside&&!state.job?.room&&!staged?.boarding)neighbours.push(state.contact);
      if(staged?.lift)point.y-=staged.lift;
      const radius=.34*actor.scale;
      matrix.makeScale(radius,1,.84*radius).setPosition(point);
      if(state.job?.y==null && (ground.biome==='beach'||ground.biome==='okinawa')) {
        const {x,z}=staged??pose;
        matrix.elements[1]=(elevation(x+.1,z,ground)-elevation(x-.1,z,ground))*5*radius;
        matrix.elements[9]=(elevation(x,z+.1,ground)-elevation(x,z-.1,ground))*5*.84*radius;
      }
      shade.setMatrixAt(shade.count++,matrix);
    }
    figures.end();
    if(shade.count)shade.instanceMatrix.needsUpdate=true;
  }
  return {group,showDetails,update,positions,neighbours};
}

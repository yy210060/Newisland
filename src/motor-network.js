import * as THREE from 'three';
import { groundById } from './islands.js';
import { placesById } from './places.js';
import { footPath, pathDistance, walkPosition } from './routes.js';
import { deckPoint } from './scooter-bridge.js';
import { nightBatch } from './night-lighting.js';

const v = (x,z,y=1.705)=>new THREE.Vector3(x,y,z);
const mall='mall-island', home='housing-services-island', village='red-tile-village';
// Each parking bay links to a real footway node. Junctions sit offshore, so
// through traffic bypasses buildings and the pedestrian-only town centres.
const sites = {
  [mall]:[79.24,1,3], [home]:[73.3,33.5,13],
  'civic-services-island':[64,-44,4], 'airport-island':[-55,-65,7],
  'care-island':[-55,9,1], 'learning-island':[-49,53,1],
  'leisure-island':[-32,76,15], 'beach-island':[-13,94,9],
  'harbor-island':[28,-53,0], plaza:[-41,-37,1],
  soochow:[-4,16.8,5],gender:[-35,-20,7],justice:[21.5,-20,5],
  migration:[10,-66.9,12],disability:[-40,10,6],children:[-8,32,1],
  labor:[-10,48,15],indigenous:[26,49,1],housing:[29,18,0],
  expression:[43,9,2],environment:[-17,76,7],
  'transitional-justice':[45.8,-18,0],
  okinawa:[78,-156,1],[village]:[89,-186,5],
  'village-west':[76,-203,8],'village-east':[115,-204,1],
  'village-north':[97,-223,12]
};
const islandOf = id=>id.startsWith('village-')?village:id;
const stops = new Map(Object.entries(sites).map(([id,[x,z,index]])=>{
  const island=islandOf(id), gate=island+':'+index;
  const start=footPath(gate,gate)[0];
  const point=id===mall||id===home?deckPoint(z):v(x,z,({migration:3.36,plaza:3.07,"harbor-island":2.67,environment:2.70})[id]);
  return [id,{id,point,island,gate,start}];
}));
const junctions = {
  west:[-43,26,3.85], north:[38,-36,3.2], east:[60,18,4.1],
  south:[-4,58,3.9], central:[-3,32,2.4], channel:[-42,-9,4.3],
  northSea:[46,-74,2.6]
};
const deckSamples=new Set();
const nodes = new Map([...stops].map(([id,s])=>[id,s.point]));
for(const [name,p] of Object.entries(junctions)) nodes.set(name,v(...p));
export const roads=[];
const graph=new Map([...nodes.keys()].map(id=>[id,[]]));
function road(a,b,...via) {
  const curve=new THREE.CatmullRomCurve3([nodes.get(a),...via.map(p=>v(...p)),nodes.get(b)]);
  const points = a===mall && b===home ?
    Array.from({length:131},(_,i)=>deckPoint(1+i*.25)) :
    curve.getSpacedPoints(Math.ceil(curve.getLength()/.58));
  points[0]=nodes.get(a);
  points[points.length-1]=nodes.get(b);
  if(a===mall && b===home) for(const p of points.slice(1,-1)) deckSamples.add(p);
  const length=pathDistance(points);
  roads.push({a,b,points,existing:a===mall&&b===home});
  graph.get(a).push({to:b,points,length});
  graph.get(b).push({to:a,points:[...points].reverse(),length});
}
// The original coral arch is the east coast link.
road(mall,home);
road(mall,'east',[76.8,1.25],[74,5.4,1.96],[67,9,2.65]);
road('east','expression',[53,14,4.2]);
road('east','civic-services-island',[57,5,2.3],[56,-8,2.32],[58,-24,2.9]);
road('indigenous','housing',[30,36,2.4],[32,27,2.3]);
road('housing','expression',[37,14,2.55]);
road('expression','transitional-justice',[47,1,2.1],[46,-10,2.4]);
road('transitional-justice','north',[44,-27,3.8]);
road('north','justice',[37,-30,3.6],[34,-25,4.4],[26,-20,4.3]);
road('north','harbor-island',[35,-40,2.2],[31,-46,2.25]);
road('harbor-island','migration',[27,-60,4.05],[19,-67,3.68]);
road('northSea','civic-services-island',[47,-57,3.7],[52,-49,2.1]);
road('northSea','okinawa',[58,-98,3.6],[73,-117,4.9],[79,-136,3.8]);
road('okinawa',village,[78,-173,2.65],[81,-181,2.6]);
road(village,'village-west',[80,-191,4.1]);
road(village,'village-east',[105,-186,2.5],[114,-193,2.3]);
road('village-west','village-north',[80,-217,2.5]);
road('village-north','village-east',[110,-218,2.55]);
road('airport-island','plaza',[-45,-58,3.8],[-39,-52,4.45]);
road('plaza','gender',[-36,-32,3.76]);
road('gender','channel');
road('channel','disability',[-42,2,2.4]);
road('care-island','disability',[-49,11,3.85]);
road('disability','west',[-43,18,2.95]);
road('west','learning-island',[-49,34,3.9],[-51,41,2.15]);
road('learning-island','leisure-island',[-45,63,2.6],[-38,68,2.45]);
road('leisure-island','environment',[-24,74,4.2]);
road('environment','beach-island',[-17,79,3.5],[-16,84,4.1]);
road('environment','south',[-18,65,2.7],[-12,59,4.2]);
road('south','indigenous',[6,58,4.05],[18,57,2.95]);
road('south','labor');
road('labor','children',[-9,40,2.5]);
road('children','central');
road('central','housing',[10,32,3.9],[17,32,4.25],[26,30,2.25],[29,25,2.2]);
road('central','soochow',[-1,24,2.35]);
road('soochow','west',[-10,14,4.45],[-22,14,4.25],[-34,20,2.6]);

export const motorStops=[...stops.values()];
const routes=new Map();
export function motorPath(a,b) {
  const key=a+'/'+b;
  if(routes.has(key)) return routes.get(key);
  if(!nodes.has(a)||!nodes.has(b)||a===b) return [];
  const best=new Map([[a,0]]), pending=new Set([a]), parent=new Map();
  while(pending.size) {
    const id=[...pending].reduce((x,y)=>best.get(x)<best.get(y)?x:y);
    pending.delete(id);
    if(id===b) break;
    for(const edge of graph.get(id)) {
      const cost=best.get(id)+edge.length;
      if(cost>=(best.get(edge.to)??Infinity)) continue;
      best.set(edge.to,cost);
      pending.add(edge.to);
      parent.set(edge.to,{id,edge});
    }
  }
  if(!parent.has(b)) return [];
  const path=[nodes.get(b)];
  for(let id=b;id!==a;) {
    const prev=parent.get(id);
    path.unshift(...prev.edge.points.slice(0,-1));
    id=prev.id;
  }
  const lane=path.map((p,i)=>{
    const delta=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]);
    const offset=Math.min(1,i/3,(path.length-1-i)/3)*.343;
    if(deckSamples.has(p)) return deckPoint(p.z,-Math.sign(delta.z)*offset);
    return p.clone().addScaledVector(v(-delta.z,delta.x,0).normalize(),offset);
  });
  routes.set(key,lane);
  return lane;
}

// Walking links use existing doors and streets. A resident never drives the
// walking graph, takes a motorcycle into a lift or rides across a shop floor.
const accessCache = new Map();
function access(place) {
  if (accessCache.has(place)) return accessCache.get(place);
  const island=placesById.get(place)?.island;
  const options=motorStops.filter(s=>s.island===island).map(stop=>{
    const path=[...footPath(place,stop.gate),stop.point];
    return {stop,path,distance:pathDistance(path)};
  }).sort((a,b)=>a.distance-b.distance);
  accessCache.set(place,options);
  return options;
}

export function ridePlan(from,to,seconds,via=null) {
  if (from===to || seconds<=0) return null;
  const origin=access(from)[0];
  let destination=access(to)[0];
  if(!origin||!destination) return null;
  // The village has four bays. A short local ride can use the next bay.
  if(!via && origin.stop===destination.stop && access(to).length>1) destination=access(to)[1];
  const a=origin.stop.id,b=destination.stop.id;
  if (a===b && !via) return null;
  const detour=via && via!==a && via!==b && stops.has(via);
  const riding=detour ? [...motorPath(a,via),...motorPath(via,b).slice(1)] : motorPath(a,b);
  if(riding.length<2) return null;
  const length=pathDistance(riding);
  const walking=origin.distance+destination.distance;
  // Respect the shared activity clock. If there isn't enough time to walk
  // to parking and ride at ordinary map speeds, keep the existing itinerary.
  if(walking/2.4+length/5.8>seconds) return null;
  const onFoot=Math.min(seconds-length/5.8,Math.max(walking/2.4,seconds*walking/(walking+length*.40)));
  const board=onFoot*origin.distance/walking;
  return {lead:origin.path,exit:[...destination.path].reverse(),riding,board,
    park:seconds-onFoot+board,seconds,length,from:a,to:b};
}

export function ridePosition(plan,t,point,ahead) {
  if(t<plan.board) {
    walkPosition(plan.lead,t/plan.board,point);
    return false;
  }
  if(t>=plan.park) {
    walkPosition(plan.exit,(t-plan.park)/(plan.seconds-plan.park),point);
    return false;
  }
  const f=(t-plan.board)/(plan.park-plan.board);
  walkPosition(plan.riding,f,point);
  walkPosition(plan.riding,f+.12/plan.length,ahead);
  return true;
}

// A single vertex-coloured mesh for the carriageways, Fascias and long
// cantilevers. Joins share the same edge vertices, even around tight turns.
export function makeMotorNetwork() {
  const group=new THREE.Group();
  group.name='群島濱海機車道';
  const vertices=[],colors=[],indices=[],lamps=[],details=[];
  const outlines=[];
  const ink='#315962', stone='#ddcfae', ochre='#ffc15d', asphalt='#586d77';
  const tint=new THREE.Color();
  const add=(p,c)=>{
    vertices.push(...p.toArray());
    colors.push(...tint.set(c).toArray());
  };
  function ribbon(pts,x1,h1,x2,h2,color,skip=0) {
    const base=vertices.length/3;
    for(let i=skip;i<pts.length-skip;i++) {
      const {p,normal}=pts[i];
      for(const [offset,height] of [[x1,h1],[x2,h2]]) {
        const q=p.clone().addScaledVector(normal,offset);
        q.y+=height;
        add(q,color);
      }
      const n=base+2*(i-skip);
      if(i>skip) indices.push(n-2,n,n-1,n-1,n,n+1);
    }
  }
  function box(p,w,h,d,c,yaw=0) { details.push({p,w,h,d,c,yaw}); }
  const raised=(p,h)=>p.clone().setY(p.y+h);
  function pier(p,width,yaw) {
    box(raised(p,-.23),width,.17,.39,ink,yaw);
    box(raised(p,-p.y/2-.19),.28,p.y+.11,.34,'#939f96',yaw);
    box(raised(p,.055-p.y),.50,.24,.58,ink,yaw);
  }
  function span(path,walk=false) {
    // At island scale keep one quiet line per span, including bay access.
    for(let i=1;i<path.length;i++) outlines.push(path[i-1],path[i]);
    const w=walk?.52:.77;
    const pts=path.map((p,i)=>{
      const d=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]);
      return {p,normal:v(d.z,-d.x,0).normalize(),yaw:Math.atan2(d.x,d.z)};
    });
    ribbon(pts,-w,0,w,0,walk?'#cea778':asphalt);
    for(const sign of [-1,1]) {
      const x=w*sign;
      ribbon(pts,x,0,x,-.16,ink);
      ribbon(pts,x,0,x-sign*.064,0,stone,2);
      ribbon(pts,x,.037,x,.15,'#639594',2);
      ribbon(pts,x,.15,x-sign*.055,.15,stone,2);
    }
    for(let i=2;i<pts.length-2;i++){
      const {p,normal,yaw}=pts[i];
      if(!walk && i%3===0) box(raised(p,.009),.045,.014,.61,'#ffcf76',yaw);
      if(i%12===6 && i<pts.length-4 && (!walk || i>7)) pier(p,w*1.94,yaw);
      if(i%7!==3) continue;
      for(const sign of [-1,1]) {
        const q=p.clone().addScaledVector(normal,sign*w);
        box(raised(q,.1),.081,.226,.082,ink,yaw);
        if(i%14===3) {
          box(raised(q,.23),.103,.073,.114,ochre,yaw);
          lamps.push({...raised(q,.23),w:.11,h:.08,d:.12,paint:'#ffdf9d',angle:yaw});
        }
      }
    }
  }
  for(const r of roads) if(!r.existing) span(r.points);
  for(const stop of motorStops) {
    const {point,start}=stop;
    if(point.distanceTo(start)<1) continue;
    const steps=Math.ceil(point.distanceTo(start)/.47);
    span(Array.from({length:steps+1},(_,i)=>start.clone().lerp(point,i/steps)),true);
  }
  const pads=[];
  for(const [id,p] of nodes) {
    if(id===mall || id===home) continue;
    const stop=stops.has(id);
    pads.push({p,r:stop?1.35:1.04});
    pier(p,1.65,0);
    if(stop) {
      const axis=stops.get(id).start.clone().sub(p).setY(0).normalize();
      const bay=p.clone().addScaledVector(axis,1.24);
      const yaw=Math.atan2(axis.x,axis.z);
      const pole=bay.clone().add(v(.59*axis.z,-.59*axis.x,0));
      box(raised(pole,.365),.064,.76,.064,ink);
      box(raised(pole,.78),.38,.39,.083,'#236d87',yaw);
      // White P on both faces of the parking sign.
      for(const side of [-1,1]) {
        const mark=(x,y,w,h)=>box(raised(pole,.78+y).addScaledVector(axis,side*.047)
          .add(v(x*axis.z*side,-x*axis.x*side,0)),w,h,.018,'#fff2cc',yaw);
        mark(-.057,0,.041,.25);mark(0,.10,.136,.04);mark(0,-.014,.136,.04);mark(.065,.045,.038,.146);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const surface=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.89}));
  surface.receiveShadow=true;
  const mat=new THREE.MeshStandardMaterial({roughness:.8});
  const blocks=new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,details.length);
  const disk=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,.18,24),mat,pads.length);
  const tmp=new THREE.Object3D();
  details.forEach(({p,w,h,d,c,yaw},i)=>{
    tmp.position.copy(p);tmp.scale.set(w,h,d);tmp.rotation.y=yaw;tmp.updateMatrix();
    blocks.setMatrixAt(i,tmp.matrix);blocks.setColorAt(i,tint.set(c));
  });
  pads.forEach(({p,r},i)=>{
    tmp.position.copy(p);tmp.position.y-=.076;tmp.scale.set(r,1,r);tmp.updateMatrix();
    disk.setMatrixAt(i,tmp.matrix);disk.setColorAt(i,tint.set(asphalt));
  });
  const detail=new THREE.Group();
  detail.add(surface,blocks,disk,nightBatch(lamps));
  const overview=new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(outlines),
    new THREE.LineBasicMaterial({color:'#b3dbd7',transparent:true,depthWrite:false})
  );
  group.add(overview,detail);
  group.userData.setZoom=zoom=>{
    // Hysteresis avoids flicker during small corrections to pinch zoom.
    detail.visible=zoom>=(detail.visible?1.72:1.88);
    overview.visible=!detail.visible;
    overview.material.opacity=.32+.44*THREE.MathUtils.smoothstep(zoom,.9,1.88);
  };
  group.userData.setZoom(1);
  return group;
}

// A scenic preference applies to the least expensive feasible leg in the
// resident's own timetable. It cannot move a shift or shorten a ferry trip.
export function scenicOptions(person, schedule) {
  const {phases,span}=schedule;
  const places=[person.home,person.job.at,person.shop??'tower',person.hobby,person.home];
  const options=[];
  for(const island of groundById.values()) {
    if(!stops.has(island.id)) continue;
    let choice;
    for(let n=0;n<4;n++) {
      const phase=phases[2*n+1];
      const seconds=((phases[2*n+2]?.[0]??span)-phase[0])/1000;
      const available=seconds-((n===0||n===3)?Math.min(7,seconds*.3):0);
      if([places[n],places[n+1]].some(id=>placesById.get(id)?.island===island.id)) continue;
      const plan=ridePlan(places[n],places[n+1],available,island.id);
      if(!plan) continue;
      const score=plan.length/available;
      if(!choice || score<choice.score) choice={id:island.id,name:island.name,phase:phase[1],score};
    }
    if(choice) options.push(choice);
  }
  return options;
}

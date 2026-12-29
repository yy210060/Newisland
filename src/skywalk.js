import {recordRail} from './rail-footprints.js';
import * as THREE from 'three';
import { nightBatch } from './night-lighting.js';
import { west, east, axis, deck, carX, carZ, ground, civicLiftBase } from './civic-access.js';

const span = east - west, center = (west + east)/2;
export const civicSkywalkPlot = { local:[center,axis], size:[span,1.37] };
export const civicLiftPlot = { local:[carX-.414,carZ], size:[2.18,1.34] };
const graphite='#294e5c', cream='#f2e4c6', brass='#d89e50', blue='#76b5c1';
const crown = new THREE.IcosahedronGeometry(.5,1);

const box = new THREE.BoxGeometry();
const steel = new THREE.MeshStandardMaterial({roughness:.55,metalness:.20});
const glass = new THREE.MeshStandardMaterial({roughness:.19,metalness:.17,
  transparent:true,opacity:.44,depthWrite:false});

function batch(parts,material,geometry=box) {
  const mesh=new THREE.InstancedMesh(geometry,material,parts.length);
  const obj=new THREE.Object3D(), color=new THREE.Color();
  parts.forEach(([x,y,z,w,h,d,paint,roll=0,pitch=0],i)=>{
    obj.position.set(x,y,z);
    obj.scale.set(w,h,d);
    obj.rotation.set(pitch,0,roll);
    obj.updateMatrix();
    mesh.setMatrixAt(i,obj.matrix);
    mesh.setColorAt(i,color.set(paint));
  });
  mesh.castShadow=mesh.receiveShadow=material===steel;
  return mesh;
}

// Both buildings' cutaways hide the connecting structure.
function exterior(name,x,y,z) {
  const root=new THREE.Group(), passage=new THREE.Group();
  root.name=name;
  root.position.set(x,y,z);
  root.userData.exterior='police';
  passage.userData.exterior='fire';
  root.add(passage);
  return root;
}

function planter(frame, plants, x, z, width) {
  frame.push([x,.108,z,width,.213,.209,'#ac6b49'],
    [x,.198,z,width+.016,.046,.225,'#dea464'],
    [x,.223,z,width-.041,.024,.184,'#473d32']);
  const count=Math.floor(width/.185);
  for(let i=0;i<count;i++){
    const px=x+width*((i+.5)/count-.5);
    const h=.21+.09*(i%3);
    plants.push([px,.19+h*.48,z,.268,h,.219,['#5f9652','#89aa4b','#3c7553'][i%3]]);
    if(i%3!==2) plants.push([px+.014,.192+h,z+.046,.12,.122,.113,i%2?'#f5b944':'#e77266']);
  }
}

export function makeCivicSkywalk() {
  const root=exterior('警消聯合勤務連廊',center,deck,axis);
  const frame=[],glasswork=[],leaves=[],lights=[];
  // The deck runs through the actual wall openings. Keep an .82 clear aisle
  // between the two planter rows, and a 1.12 gap for the lift on the south.
  const gate=carX-center;
  frame.push([0,-.043,0,span+.002,.059,1.29,graphite],[0,-.011,0,span,.022,1.267,'#d3b58c']);
  for(const side of [-1,1]){
    const z=side*.610;
    const end=side<0?span/2:gate-.57;
    const width=end+span/2,x=end-width/2;
    recordRail(root,[-span/2,.529,z],[end,.529,z],.066);
    frame.push([x,.022,z,width,.088,.068,cream],
      [x,.529,z,width,.048,.066,brass]);
    glasswork.push([x,.284,z,width,.457,.02,blue]);
    const count=Math.ceil(width/.91);
    for(let i=0;i<=count;i++){
      frame.push([.032-span/2+(width-.064)*i/count,.269,z,.05,.54,.083,graphite]);
    }
    // Timber shade above the western garden and accessible briefing alcove.
    for(const u of [-2.89,-1.12]) frame.push([u,.876,z,.092,1.755,.079,graphite]);
    frame.push([-2.01,1.745,z,1.88,.103,.094,'#77583c']);
    lights.push({x:-2,y:1.682,z,w:1.52,h:.026,d:.036,paint:'#ffdf92'});
    planter(frame,leaves,-2.01,side*.525,1.59);
    planter(frame,leaves,.017,side*.525,1.67);
    if(side<0) planter(frame,leaves,2.033,-.525,1.39);
    const edge=side*(span/2-.071);
    frame.push([edge,1.693,0,.121,.081,1.28,side<0?'#49779a':'#c4664b']);
    for(const hand of [-1,1]) frame.push([edge,.828,hand*.549,.11,1.658,.061,cream]);
  }
  for(let i=0;i<8;i++) frame.push([-2.86+i*.24,1.806,0,.114,.085,1.341,'#bc8153']);
  // Set the dispatch emblem on the outside of the balustrade.
  frame.push([-.031,.298,.639,.42,.399,.037,graphite],
    [-.031,.298,.663,.291,.072,.015,cream],[-.031,.298,.667,.072,.282,.016,cream]);
  for(let i=0;i<12;i++) lights.push({x:(i-5.5)*span/12,y:-.035,z:.65,w:.305,h:.029,d:.022,paint:'#ffda82'});
  root.children[0].add(batch(frame,steel),batch(glasswork,glass),batch(leaves,steel,crown),nightBatch(lights));
  return root;
}

const rise=deck-ground;
export function makeCivicLift() {
  const root=exterior('空中花園電梯',carX,ground,carZ);
  const frame=[],panes=[],gates=[],lights=[];
  for (const [level,back] of [[0,-.575],[rise,.575]]) {
    recordRail(root,[-.594,level+.48,back],[.594,level+.48,back]);
    for (const x of [-.594,.594]) recordRail(root,[x,level+.48,-.579],[x,level+.48,.579],.085);
  }
  const carParts=[[0,-.037,0,1.095,.088,1.085,'#bc9465']];
  for(const side of [-1,1]){
    for(const hand of [-1,1]){
      frame.push([side*.596,1.723,hand*.579,.085,3.502,.077,graphite]);
      // Two floor gates in the same instanced mesh. Panels telescope in X.
      const y=hand<0?rise:0;
      gates.push([side*.25,y+.812,hand*.559,.485,1.621,.028,'#6399a1']);
    }
    frame.push([side*.591,1.76,0,.063,3.42,.079,brass]);
    panes.push([side*.594,1.698,0,.026,3.348,1.092,'#9acac6']);
    carParts.push([side*.502,.225,0,.048,.455,.987,cream],
      [side*.497,.48,0,.061,.063,1.016,graphite]);
  }
  frame.push([0,3.426,0,1.338,.161,1.263,'#b66147'],
    [0,3.527,0,1.244,.064,1.201,graphite],
    [0,1.682,.596,1.169,.126,.104,graphite],
    [0,rise-.035,-.592,1.13,.078,.133,graphite],
    [0,1.97,.573,1.108,.612,.059,cream],
    [-.084,2.01,.611,.26,.071,.036,graphite,.76],
    [.084,2.01,.612,.26,.071,.036,graphite,-.76],
    [0,1.896,.612,.074,.218,.036,graphite]);
  panes.push([0,2.815,.576,1.136,1.088,.031,blue],[0,.746,-.575,1.119,1.485,.03,blue]);
  // A sheltered evacuation diagram beside the queue, facing the court.
  frame.push([-1.032,.515,.423,.073,1.071,.073,graphite],
    [-1.032,1.021,.433,.781,.584,.074,graphite],
    [-1.032,1.019,.481,.708,.505,.041,cream],
    [-1.032,1.342,.497,.874,.059,.319,'#b66147'],
    [-.944,1.146,.511,.414,.091,.028,blue],
    [-1.201,1.087,.511,.108,.21,.028,blue],
    [-.857,.945,.511,.227,.113,.028,brass],
    [-1.221,.896,.511,.17,.082,.028,'#c65b42']);
  lights.push({x:-1.032,y:1.304,z:.572,w:.576,h:.029,d:.038,paint:'#ffd782'});
  lights.push({x:0,y:3.321,z:.498,w:.89,h:.056,d:.116,paint:'#f8cd88'});
  const cabin=batch(carParts,steel), doors=batch(gates,glass);
  cabin.name='civic-lift-car';
  doors.name='civic-lift-gates';
  doors.frustumCulled=false;
  root.children[0].add(batch(frame,steel),batch(panes,glass),cabin,doors,nightBatch(lights));
  return root;
}

// Match the cabin floor directly to its occupant, including the first
// frame after a tab resumes. Empty returns may ease, occupied trips never lag.
export function civicLiftControls(landmarks) {
  const car=landmarks.getObjectByName('civic-lift-car');
  const gates=landmarks.getObjectByName('civic-lift-gates');
  if(!car || !gates) return ()=>{};
  const p=civicLiftBase;
  let previous=-1;
  return (points,elapsed,reduced=false)=>{
    let target=0,riding=false;
    for(const point of points){
      if(Math.abs(point.y-deck)<.05 && Math.abs(point.z-p.z+carZ-axis)<.5 && point.x >= p.x-span && point.x < p.x+.54) target=rise;
      if(Math.abs(point.x-p.x)>.52 || Math.abs(point.z-p.z)>1.32) continue;
      if(Math.abs(point.z-p.z)<.51){
        target=THREE.MathUtils.clamp(point.y-ground,0,rise);
        riding=true;
        break;
      }
      if(point.y>deck-.1) target=rise;
    }
    const y=car.position.y;
    const h=riding || reduced ? target : THREE.MathUtils.clamp(target,y-elapsed*2.1,y+elapsed*2.1);
    if(h===previous) return;
    previous=car.position.y=h;
    for(let i=0;i<4;i++){
      const distance=i%2===0?rise-h:h;
      const open=reduced ? +(distance<.006) : 1-THREE.MathUtils.smoothstep(distance,0,.067);
      const m=i*16;
      gates.instanceMatrix.array[m]=.485*(1-.81*open);
      gates.instanceMatrix.array[m+12]=(i<2?-1:1)*(.25+.262*open);
    }
    gates.instanceMatrix.needsUpdate=true;
  };
}

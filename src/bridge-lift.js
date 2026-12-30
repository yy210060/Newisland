import {recordRail} from './rail-footprints.js';
import * as THREE from 'three';
import { bridgeDesigns } from './bridge-references.js';

const unit = new THREE.BoxGeometry(1,1,1);
const enamel = new THREE.MeshStandardMaterial({ roughness:.52, metalness:.23 });
const ink = '#203d48', steel = '#54747b', trim = '#d4dbd1', gold = '#e6ac52';
const mint = '#6ce9cd', basalt = '#686963';
const carHeight = 1.98;
export const headroom = 2.36;

// Batch rigid details in lift-local space. +Z always points onto the bridge.
function assembly(parent,name) {
  const parts = [], shape = new THREE.Object3D();
  function bar(x,y,z,w,h,d,color,tilt=0,roll=0) {
    shape.position.set(x,y,z);
    shape.scale.set(w,h,d);
    shape.rotation.set(tilt,0,roll);
    shape.updateMatrix();
    parts.push([shape.matrix.clone(),color]);
  }
  function finish() {
    const mesh = new THREE.InstancedMesh(unit,enamel,parts.length);
    mesh.name=name;
    const tint = new THREE.Color();
    parts.forEach(([matrix,color],index)=>{
      mesh.setMatrixAt(index,matrix);
      mesh.setColorAt(index,tint.set(color));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = name==='lift-frame';
    parent.add(mesh);
    return mesh;
  }
  return {bar,finish};
}

export function fitLift(group, base, angle, rise, depth, width, destination, lamps) {
  const root = new THREE.Group();
  root.name = 'lift:'+destination;
  root.position.copy(base);
  root.rotation.y = angle;
  group.add(root);
  const accent = bridgeDesigns[destination].color;
  const {bar,finish} = assembly(root,'lift-frame');
  const high = rise + headroom, end = depth/2, edge = width/2;
  // Keep handles, side walls and guides at fixed offsets from each
  // threshold edge, including the collision strips inside the cabin.
  const cabSide=edge-.10;
  function lamp(x,y,z,w,h,d,paint) {
    const at = new THREE.Vector3(x,y,z).applyQuaternion(root.quaternion).add(base);
    lamps.push({x:at.x,y:at.y,z:at.z,w,h,d,paint,angle});
  }
  // Splayed plinths and guide shoes stay outside both clear openings.
  for (const side of [-1,1]) {
    const x = (edge+.084)*side;
    // Anchor the seaward feet where the shoreline falls away.
    bar(side*(edge-.085),-1.12,.58,.39,1.96,.48,basalt);
    bar(side*(edge-.085),-.48,.58,.46,.19,.56,steel);
    bar(x,.065,0,.25,.18,1.89,basalt);
    bar(x,.178,0,.226,.046,1.85,trim);
    for (const sign of [-1,1]) {
      const z = sign*(end+.067);
      bar(x,high/2,z,.165,high,.16,ink);
      bar(x+side*.082,high/2,z,.052,high,.105,accent);
      bar(x,.22,z,.247,.46,.222,steel);
      bar(x,.465,z,.251,.04,.226,trim);
      bar(x,rise-.22,z,.23,.46,.185,steel);
      bar(x,rise+.047,z,.238,.062,.21,accent);
      bar(x,high-.095,z,.26,.19,.24,steel);
      for (const y of [.27,.375,rise-.325,rise-.146])
        bar(x+side*.13,y,z,.026,.045,.045,trim);
    }
    // Window mullions and a pair of exposed running rails.
    for (const y of [.81,2.13,rise-.14,rise+.8,high-.25])
      bar(x,y,0,.112,.062,1.52,y===rise-.14 ? accent : steel);
    for (const z of [-.41,.41]) {
      bar(side*(edge-.010),high/2,z,.065,high,.072,ink);
      bar(side*(edge+.027),high/2,z,.018,high,.047,trim);
    }
    bar(side*(edge+.125),high/2,0,.07,high,.084,steel);
    for (const sign of [-1,1])
      lamp(side*(edge+.184),high/2,sign*.806,.026,high-.98,.038,'#85cbd2');
    // Bearing pads and diagonal knee braces end at the underside of the deck.
    const bx=side*(edge-.105);
    bar(bx,rise-.405,end+.4,.24,.16,.80,ink);
    bar(bx,rise-.54,end+.39,.20,.11,.77,accent);
    bar(bx,rise-1.01,end+.355,.14,1.10,.14,steel,.54);
    bar(bx,rise-1.43,end+.08,.22,.22,.22,ink);
    bar(side*(edge+.025),rise-.165,end+.45,.088,.30,.9,steel);
    bar(side*(edge+.025),rise-.055,end+.45,.10,.044,.91,accent);
    for (const z of [.15,.73]) {
      bar(side*(edge+.08),rise-.185,end+z,.025,.063,.064,trim);
      bar(side*(edge-.065),rise+.32,end+z,.091,.18,.091,ink);
    }
    bar(side*(edge-.065),rise+.431,end+.48,.11,.078,.93,accent);
    lamp(side*(edge-.065),rise+.483,end+.48,.054,.029,.79,'#ffdf9c');
  }
  bar(0,-.287,.55,width+.36,.267,.67,basalt);
  bar(0,-.177,.73,width+.39,.061,.36,steel);
  bar(0,rise-.417,end+.14,width+.12,.18,.25,steel);
  // Recessed roof lantern, standing seams and deep, contrasting fascia.
  bar(0,high+.015,0,width+.53,.144,2.14,ink);
  bar(0,high+.109,0,width+.58,.069,2.19,accent);
  bar(0,high+.171,0,width+.48,.064,2.09,trim);
  bar(0,high+.232,0,width-.21,.07,1.44,steel);
  bar(0,high+.278,0,width-.33,.033,1.32,'#4d818c');
  for (const x of [-1,-.5,0,.5,1]) bar(x*(edge-.165),high+.312,0,.041,.042,1.38,trim);
  for (const z of [-.66,0,.66]) bar(0,high+.307,z,width-.31,.025,.037,steel);

  for (const [level,sign] of [[0,-1],[rise,1]]) {
    // The lower and upper gates open on opposite sides of the shaft.
    for(const x of [-cabSide,cabSide]) recordRail(root,[x,level+.72,-end],[x,level+.72,end],.108);
    recordRail(root,[-cabSide,level+.72,-sign*end],[cabSide,level+.72,-sign*end]);
    const z = sign*(end+.107);
    bar(0,level+2.19,z,width+.17,.235,.204,steel);
    bar(0,level+2.083,z+sign*.10,width+.08,.041,.094,accent);
    bar(0,level+2.20,z+sign*.114,.66,.175,.04,ink);
    for (const side of [-1,1]) {
      bar(side*.062,level+2.20,z+sign*.146,.167,.043,.032,mint,0,side*sign*.56);
      bar(side*(edge+.015),level+.87,z+sign*.104,.132,.37,.088,ink);
      bar(side*(edge+.015),level+.9,z+sign*.156,.072,.072,.027,gold);
      bar(side*(edge+.015),level+.798,z+sign*.156,.073,.026,.027,trim);
      lamp(side*(edge+.015),level+.9,z+sign*.174,.058,.059,.013,'#f9cf7e');
    }
    lamp(0,level+2.051,z,width-.42,.035,.098,'#ffebc2');
    lamp(0,level+2.20,z+sign*.17,.22,.042,.02,'#79f5d6');
  }
  finish();

  const cab = assembly(root,'lift-cabin');
  cab.bar(0,carHeight,0,width-.08,.095,1.37,steel);
  cab.bar(0,carHeight-.058,0,width-.29,.036,1.2,'#fff0bd');
  for (const side of [-1,1]) {
    const x = side*cabSide;
    cab.bar(x,.135,0,.105,.234,1.35,ink);
    cab.bar(x,.286,0,.108,.064,1.35,accent);
    cab.bar(x,.722,0,.058,.071,1.32,trim);
    cab.bar(x,1.875,0,.117,.113,1.35,accent);
    cab.bar(side*(edge+.17),.68,0,.064,.42,.15,gold);
    cab.bar(side*(edge+.13),.68,0,.139,.115,.105,ink);
    for (const z of [-.64,.64]) cab.bar(x,carHeight*.5,z,.09,carHeight,.078,steel);
    for (const z of [-.52,.52]) cab.bar(side*(edge-.173),.73,z,.125,.05,.057,steel);
    cab.bar(side*(edge-.236),.73,0,.047,.058,1.12,gold);
  }
  const cabin = cab.finish();
  const gates = [];
  for (const [y,sign] of [[0,-1],[rise,1]]) for (const side of [-1,1]) {
    const gate = assembly(root,'lift-gate');
    const z = sign*(end+.033);
    const leaf=edge-.035;
    gate.bar(0,y+.184,z,leaf,.32,.047,steel);
    gate.bar(0,y+.364,z,leaf,.036,.056,accent);
    for (const h of [.76,1.84,2.016]) gate.bar(0,y+h,z,leaf,.061,.054,trim);
    for (const u of [-leaf/2+.035,leaf/2-.035]) gate.bar(u,y+1.035,z,.057,2.019,.076,ink);
    for (const u of [-leaf*.222,0,leaf*.222]) gate.bar(u,y+1.09,z,.024,1.50,.041,steel);
    gates.push({mesh:gate.finish(),side,sign});
  }
  function move(height) {
    cabin.position.y=height;
    for (const {mesh,side,sign} of gates) {
      const gap=sign<0 ? height : rise-height;
      const open=1-THREE.MathUtils.smoothstep(gap,.025,.65);
      mesh.scale.x=1-.91*open;
      mesh.position.x=side*((edge-.025)/2+(edge-.113)*.5*open);
    }
  }
  move(0);
  return {move,cabin};
}

// Paint the expansion joint directly into the load-bearing face, so the
// threshold cannot flicker against the deck when the camera moves.
export function thresholdMaterial(deck, length) {
  const material=deck.clone();
  material.onBeforeCompile=shader=>{
    shader.uniforms.deckLength={value:length};
    shader.fragmentShader='uniform float deckLength;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float alongDeck = vMapUv.y / .43;
      float sill = min(alongDeck, deckLength-alongDeck);
      float aa = max(.004, fwidth(alongDeck)*.55);
      float plate = 1.-smoothstep(.39-aa,.39+aa,sill);
      float seam = 1.-smoothstep(.012-aa,.012+aa,abs(sill-.077));
      float caution = 1.-smoothstep(.055-aa,.055+aa,abs(sill-.28));
      float rivet = length(vec2((fract(vMapUv.x*10.)-.5)*.205,sill-.165));
      vec3 finish = mix(vec3(.22,.29,.30),vec3(.07),seam);
      finish = mix(finish,vec3(.92,.51,.09),caution);
      finish += .35*(1.-smoothstep(.012,.028+aa,rivet));
      diffuseColor.rgb = mix(diffuseColor.rgb,finish,plate);
    `);
  };
  return material;
}

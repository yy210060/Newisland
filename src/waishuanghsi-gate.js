import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terraceBase, terraces } from './terraces.js';
import { gatePiers, gateZ } from './entrances.js';

// Reference views: https://commons.wikimedia.org/wiki/Category:SCU_main_campus_gate

// Small, raised brush strokes in a 100-unit square. The inscription is read
// from the right. Modelling the strokes avoids relying on a local CJK font.
// Each glyph has an outline and optional counters. Pairs give line endpoints,
// quadruples give the control point and endpoint of a quadratic curve.
const inscription = [
  [2.09,3.13,[ // 東
    [[20,22],[44,17],[46,3,49,2],[57,3,56,15],[69,11],[78,13,74,21],[54,24],[54,32],[77,27],[86,31,82,38],[69,58],[55,61],[68,72,97,76],[100,85,84,88],[72,87,54,69],[54,93],[50,101,33,86],[45,88],[45,71],[23,89,3,87],[0,83,10,81],[27,76,43,62],[26,66],[21,65],[13,40],[18,35,23,39],[28,54],[45,52],[45,46],[30,49],[25,47,28,42],[44,39],[44,35],[29,38],[24,36,27,32],[44,28],[44,26],[23,30],[14,28,20,22]],
    [[54,38],[54,42],[68,38],[71,42,66,45],[54,48],[54,53],[65,51],[73,34]]
  ]],
  [1.02,3.33,[ // 吳
    [[33,6],[39,4,42,10],[65,5],[79,5,72,16],[65,27],[72,28,69,33],[41,39],[34,40],[24,42],[19,52],[43,46],[52,37,56,46],[69,41],[78,32,67,31],[75,27,84,35],[86,39,73,49],[91,48],[102,53,97,62],[89,60,76,59],[54,61],[70,68,81,78],[86,91,73,89],[65,88,47,68],[35,86,25,83],[20,79,36,64],[9,77],[0,76,3,67],[11,67,40,56],[41,53],[18,59],[10,64,12,49],[15,29,20,30],[25,30],[34,30]],
    [[43,19],[44,28],[56,25],[62,14]]
  ]],
  [-1.02,3.33,[ // 大
    [[42,12],[46,3,56,12],[58,15,54,25],[73,17],[89,19,80,32],[50,39],[63,58,82,65],[101,68,98,79],[94,87,72,80],[62,75,44,50],[29,76,10,78],[0,74,7,65],[17,67,37,42],[12,50],[3,52,2,39],[39,29]]
  ]],
  [-2.09,3.12,[ // 學
    [[9,30],[5,20,15,24],[22,38],[28,16],[37,10,36,21],[44,17],[49,11,54,12],[55,1,59,3],[67,5,63,12],[73,15,66,20],[58,20],[65,34],[74,23,80,25],[87,31,75,48],[94,47],[103,54,92,56],[52,58],[11,68],[1,68,5,60],[14,48]],
    [[17,57],[28,54],[25,46],[22,48]],
    [[36,29],[33,46],[36,53],[46,51],[39,44,44,25]],
    [[49,30],[45,44,54,45],[57,43,49,30]],
    [[68,48],[79,30,72,33],[61,48]]
  ]],
  [-2.09,3.12,[ // 子, below the top strokes of 學
    [[26,68],[67,58],[75,60,57,73],[84,70],[83,80,76,80],[60,80],[65,103,29,93],
      [28,89,52,88],[52,82],[28,86],[25,79,49,75],[57,67],[31,73]]
  ]]
];

function archGeometry() {
  const parts = [];
  const stone = '#f6f3e9';
  function add(geometry, paint, x, y, z) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    const tint = new THREE.Color(paint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i=0; i<colors.length; i+=3) tint.toArray(colors,i);
    g.setAttribute('color', new THREE.BufferAttribute(colors,3));
    parts.push(g.translate(x,y,z));
  }
  function relief(shape, depth, bevel, curveSegments=5) {
    return new THREE.ExtrudeGeometry(shape, {depth, bevelSize:bevel, bevelThickness:bevel,
      bevelSegments:1, curveSegments});
  }

  // Shallow basket arch with a short return into each straight jamb.
  const span = new THREE.Shape().moveTo(-2.98,3.72).lineTo(2.98,3.72)
    .lineTo(2.98,2.08).lineTo(2.89,2.08)
    .quadraticCurveTo(2.885,2.34,2.62,2.45)
    .bezierCurveTo(1.62,2.86,.93,2.93,0,2.93)
    .bezierCurveTo(-.93,2.93,-1.62,2.86,-2.62,2.45)
    .quadraticCurveTo(-2.885,2.34,-2.89,2.08).lineTo(-2.98,2.08);
  add(relief(span,.26,.012),stone,0,0,-.13);
  add(new THREE.BoxGeometry(6.02,.105,.37),'#e2dfd3',0,3.758,0);
  for (const {local:[x],size:[w,d]} of gatePiers) {
    const side = Math.sign(x);
    // The outer fin is taller and projects ahead of the inset jamb.
    add(new THREE.BoxGeometry(.18,3.85,.305),'#ece9df',x-side*.11,1.91,0);
    const fin = new THREE.Shape().moveTo(-.107,0).lineTo(.107,0)
      .lineTo(.107,4.13).lineTo(-.107,4.13);
    add(relief(fin,.364,.015),stone,x+side*.078,-.026,-.182);
    add(new THREE.BoxGeometry(w,.078,d),'#c0b6a3',x,.019,0);
  }
  function path([start,...commands], p) {
    p.moveTo(start[0],-start[1]);
    for (const [x,y,u,v] of commands) {
      if (u === undefined) p.lineTo(x,-y);
      else p.quadraticCurveTo(x,-y,u,-v);
    }
    return p;
  }
  function lettering(x,y,[outline,...holes]) {
    const face = path(outline,new THREE.Shape());
    face.holes = holes.map(ring=>path(ring,new THREE.Path()));
    add(relief(face,5,.65,3).scale(.0066,.0066,.0066),'#211e28',x-.33,y+.33,.144);
  }
  for (const glyph of inscription) lettering(...glyph);

  const frame = new THREE.Shape().moveTo(-.378,-.378).lineTo(.378,-.378)
    .lineTo(.378,.378).lineTo(-.378,.378);
  add(relief(frame,.334,.056),'#fffdf4',0,3.432,-.135);
  add(new THREE.CylinderGeometry(.348,.354,.04,48).rotateX(Math.PI/2),'#983a37',0,3.432,.269);
  return mergeGeometries(parts);
}

// Draw the round seal once, at the scale of the miniature. No image requests.
function sealTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.translate(128,128);
  for (const [r,color] of [[128,'#a01e30'],[117,'#fff7e8'],[80,'#ae2131'],[72,'#fffaf0']]) {
    ctx.beginPath();
    ctx.arc(0,0,r,0,2*Math.PI);
    ctx.fillStyle=color;
    ctx.fill();
  }
  ctx.fillStyle='#282431';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  function arc(text, side, step, size) {
    ctx.font='bold '+size+'px sans-serif';
    Array.from(text).forEach((letter,i)=>{
      ctx.save();
      ctx.rotate(side * step * ((text.length-1)/2-i));
      ctx.fillText(letter,0,side*98);
      ctx.restore();
    });
  }
  arc('人完今古法  養天地正氣',-1,.257,21);
  arc('UNTO A FULL GROWN MAN',1,.136,18);
  ctx.font='bold 28px serif';
  ctx.fillText('學大吳東',0,1);
  ctx.font='bold 23px sans-serif';
  ctx.fillText('SOOCHOW',0,-33,99);
  ctx.fillText('UNIVERSITY',0,34,102);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function waishuanghsiGate() {
  const gate = new THREE.Mesh(archGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76}));
  gate.name='waishuanghsi-gate';
  gate.userData.exterior='campus';
  gate.position.set(terraces.campus.x, terraceBase, gateZ);
  gate.castShadow=gate.receiveShadow=true;
  if (typeof document !== 'undefined') {
    const seal = new THREE.Mesh(new THREE.CircleGeometry(.345,48),new THREE.MeshStandardMaterial({map:sealTexture()}));
    seal.position.set(0,3.432,.291);
    gate.add(seal);
  }
  return gate;
}

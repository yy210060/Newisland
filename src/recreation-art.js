import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seatsFor } from './seat-layout.js';

// A thin, rolled barrel roof. Leave the soffit hollow so the books, canopy
// structure and reading lamps remain visible at eye level.
export function vaultedRoof() {
  const profile = new THREE.Shape().moveTo(-.49, -.32)
    .quadraticCurveTo(0, 1.29, .49, -.32).lineTo(.49, -.47)
    .quadraticCurveTo(0, 1.14, -.49, -.47).closePath();
  return new THREE.ExtrudeGeometry(profile, {
    depth: .978, curveSegments: 18, bevelEnabled: true,
    bevelThickness: .011, bevelSize: .009, bevelSegments: 2, steps: 1
  }).translate(0, 0, -.489);
}

// Two interlaced sets of cords, shared by both hoops in one instance batch.
export function basketballNet() {
  const cords = [];
  for (let i = 0; i < 12; i++) for (const turn of [-1, 1]) {
    const points = Array.from({length: 5}, (_, j) => {
      const a = Math.PI / 6 * (i + turn * j * .5);
      const r = .48 - .039*j;
      return new THREE.Vector3(Math.cos(a)*r, .5-j*.25, Math.sin(a)*r);
    });
    cords.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, .016, 4, false));
  }
  return mergeGeometries(cords);
}

const bronze = '#805136', steel = '#315461', brass = '#eeb663', cream = '#fbeac9';
const leaves = ['#567c45','#98ac50','#709d5d','#48735a'];
const palette = ['#d45239','#f29043','#efc453','#65ae91','#407686','#735b8f'];

// Local positions are measured from the centre of the facility at paving level.
// The aisle from the left stays open, including in front of occupied seats.
export function recreationFurniture(kit, place) {
  const [x,z] = place.local, [w,d] = place.size;
  const part = (shape, u, y, v, width, height, depth, color, finish='paint', tilt=0) =>
    kit.part(shape, x+u, 1.65+y, z+v, width, height, depth, color, 0, tilt, finish);
  const bar = (...args) => part('box', ...args);
  const glow = (u,y,v,width,height,depth) => kit.lamp(x+u,1.65+y,z+v,width,height,depth,'#ffe1a6');
  if (place.id === 'court') {
    for (const side of [-1,1]) {
      const end = offset => side * (w/2 - offset);
      // Keep the right basket registered with the existing throw trajectory.
      const rim = end(.72);
      part('column',end(.32),.825,0,.115,1.68,.115,steel,'metal');
      part('masonry',end(.32),.35,0,.235,.72,.28,'#345b79');
      bar(end(.4),1.55,0,.23,.083,.22,steel,'metal');
      bar(end(.49),1.54,0,.052,.56,.86,'#86adb8','glass');
      for(const sign of [-1,1]) {
        bar(end(.49),1.54,sign*.423,.062,.57,.039,cream);
        bar(end(.49),1.54+sign*.27,0,.062,.037,.85,cream);
        bar(end(.522),1.43,sign*.154,.023,.24,.024,cream);
        bar(end(.522),1.43+sign*.114,0,.023,.026,.32,cream);
      }
      part('hoop',rim,1.29,0,.44,.44,.44,'#d85d2e','metal',Math.PI/2);
      part('basketNet',rim,1.145,0,.442,.292,.442,cream);
      // Ball stops behind the hoops only. Both long sidelines stay open.
      for(let j=-4;j<=4;j++) {
        const post = j%2===0;
        bar(end(.069),.695,j*.35,post?.05:.016,1.39,post?.05:.016,steel,'metal');
      }
      for(let i=0;i<7;i++)bar(end(.069),.19+i*.2,0,.023,.023,2.82,'#78979b','metal');
      bar(end(.069),1.414,0,.086,.065,2.91,'#d5773e','metal');
      bar(end(.1),1.66,-1.4,.053,.55,.053,steel,'metal');
      bar(end(.1),1.935,-1.4,.12,.16,.368,steel,'metal');
      glow(end(.16),1.925,-1.4,.016,.105,.31);
    }
    return;
  }

  for (const [sx,sz] of seatsFor(place.id,w,d)) {
    for (const shift of [-1,0,1]) bar(sx,.203,sz+shift*.112,.868,.062,.099,'#b2794b','timber');
    for (const h of [.315,.45]) bar(sx,h,sz+.18,.868,.116,.055,'#c88c5d','timber',.08);
    for (const side of [-1,1]) {
      bar(sx+side*.325,.082,sz,.057,.19,.265,steel,'metal');
      bar(sx+side*.325,.265,sz+.219,.054,.475,.046,steel,'metal');
    }
  }
  if (place.id === 'garden') {
    // A two-bay open library. The recessed shelves and exposed eaves give
    // the silhouette depth from the street and from the overview camera.
    const back = -d/2+.27;
    bar(0,.79,back,3.46,1.58,.093,'#50382a','timber');
    for (const u of [-1.74,0,1.74]) {
      bar(u,.876,back+.14,.134,1.764,.386,bronze,'timber');
      bar(u,1.75,back+.516,.121,.126,1.37,bronze,'timber');
      bar(u,.16,back+.14,.185,.32,.43,'#a79b83','stone');
    }
    for (const side of [-1,1]) {
      const cx = side*.883;
      part('vault',cx,2.025,back+.56,1.768,.55,1.54,'#24766f','metal');
      for (const dz of [-.19,.402,1.31])
        part('vault',cx,2.024,back+dz,1.788,.594,.062,brass,'metal');
      bar(cx,1.697,back+.93,1.71,.09,.10,'#ac784a','timber');
      glow(cx,1.653,back+.978,1.48,.051,.046);
      for(let j=0;j<4;j++){
        const y=.228+j*.36;
        bar(cx,y,back+.177,1.64,.062,.358,'#cb9259','timber');
        glow(cx,y+.006,back+.356,1.47,.018,.016);
        for(let i=0;i<11;i++){
          const u=cx+(i-5)*.138, h=.186+.024*((j*3+i+side+2)%5);
          const tone=palette[(i*5+j*2+side+1)%palette.length];
          bar(u,y+.03+h/2,back+.183,.125,h,.19,tone);
          if (!(i%3)) bar(u,y+.086,back+.281,.101,.021,.009,cream);
        }
      }
    }
    for (const side of [-1,1]) {
      const u = side*1.991;
      part('masonry',u,.197,back+.49,.437,.40,.96,'#bd764f','brick');
      for(let n=0;n<5;n++)part('canopy',u+.074*Math.sin(n*4),.49+.045*(n%3),back+.16+n*.17,
        .368,.36,.37,leaves[n%4],'foliage');
    }
  } else {
    // Accessible sensory garden. Raised drums flank the chimes, with clear
    // knee space between the planters. The shade tree supports are outboard.
    for(const side of [-1,1]) {
      const u=side*1.58;
      part('cylinder',u,.225,-1.15,.87,.45,.87,'#b8835b','stone');
      part('cylinder',u,.455,-1.15,.925,.086,.925,'#edc994','stone');
      part('column',u,1.08,-1.15,.236,1.27,.236,bronze,'timber');
      for(let i=0;i<7;i++){
        const a=i*2*Math.PI/7;
        part('canopy',u+.273*Math.cos(a),.535,-1.15+.269*Math.sin(a),.211,.197,.201,leaves[i%4],'foliage');
        part('canopy',u+.342*Math.cos(a),1.74+.138*(i%3),-1.15+.405*Math.sin(a),
          .81,.70,.83,leaves[i%4],'foliage');
      }
      part('canopy',u,2.15,-1.15,1.14,.895,1.27,'#81a748','foliage');
      bar(u,1.657,-.8,.115,.123,1.51,bronze,'timber');
      glow(u,1.58,-.24,.104,.112,.159);
      for(let i=0;i<2;i++) {
        const cx=side*(.94+i*.355), h=.52+i*.19;
        part('cylinder',cx,h/2,-.584,.092,h,.092,steel,'metal');
        part('cylinder',cx,h,-.584,.327,.183,.327,i?'#267e8b':'#d8633e','metal');
        part('cylinder',cx,h+.098,-.584,.307,.032,.307,cream);
      }
    }
    for (const h of [.22,1.49])bar(0,h,-1.19,3.16,.098,.108,steel,'metal');
    for(let j=0;j<11;j++){
      const u=(j-5)*.186, length=.59+.048*j;
      part('cylinder',u,1.23,-1.19,.019,.534,.019,steel);
      part('cylinder',u,1.354-length/2,-1.19,.136,length,.136,palette[Math.floor(j/2)],'metal');
      part('cylinder',u,1.367-length,-1.19,.14,.033,.14,brass,'metal');
      bar(u,1.787,-.776,.124,.083,1.35,'#cd9760','timber',-.036);
    }
    bar(0,1.69,-.21,3.33,.13,.126,bronze,'timber');
    glow(0,1.635,-.147,2.58,.024,.021);
  }
}

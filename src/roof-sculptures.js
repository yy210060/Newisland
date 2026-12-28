import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Contemporary enamel work for the atlas, entirely above existing parapets
// and ridges. Geometry is in landmark space so the terrace and cutaway carry
// the piece along with its building. No labels, picking surfaces or lights.
const finish = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.42, metalness:.18 });
const brass='#f1b455', ink='#24475b', cream='#ffedc2', red='#cd513e', sea='#158789';
const forms = new Map();

// Two coordinates give a corner, four a quadratic curve, six a cubic.
function outline([start,...segments]) {
  const path = new THREE.Shape();
  path.moveTo(...start);
  for (const args of segments) {
    if (args.length === 2) path.lineTo(...args);
    else if (args.length === 4) path.quadraticCurveTo(...args);
    else path.bezierCurveTo(...args);
  }
  return path;
}

function sculpture(id) {
  const parts = [];
  const tint = new THREE.Color();
  function add(shape, color, x, y, z, tilt=0, flat=false) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    const count = g.attributes.position.count;
    const colors = new Float32Array(3*count);
    tint.set(color);
    for (let i=0; i<count; i++) tint.toArray(colors,3*i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    g.rotateZ(tilt).translate(x,y,z);
    // Face the elevated map camera while keeping the shoe horizontal.
    if (!flat) g.rotateX(-.39);
    parts.push(g);
  }
  function relief(color, points, z=0, depth=.15) {
    const shape=outline(points);
    const g=new THREE.ExtrudeGeometry(shape, {
      depth, curveSegments:5, bevelSegments:1, bevelSize:.012, bevelThickness:.012
    });
    add(g,color,0,0,z-depth*.5);
  }
  function bead(color,x,y,z,r) {
    add(new THREE.SphereGeometry(r,10,6),color,x,y,z);
  }
  function wire(color,r,points) {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(path,points.length*3,r,6),color,0,0,0);
  }
  function panel(color,x,y,z,w,h,d,tilt=0) {
    add(new THREE.BoxGeometry(w,h,d),color,x,y,z,tilt);
  }
  switch (id) {
    case 'soochow': {
      // A feather, its brass shaft and the curl left by an ink stroke.
      relief(ink,[[-1.17,.20],[-.53,.45,-.22,.19,.12,.20],[.53,.21,.68,.42,.99,.32],
        [.74,.32,.49,.04,.11,.05],[-.40,.03,-.36,.35,-1.17,.20]]);
      relief(sea,[[-.58,.24],[-.31,.61,-.38,1.41,1.07,1.77],[.95,1.38],[.59,1.23],[.88,1.23],
        [.73,.95],[.34,.87],[.64,.84],[.32,.45,-.19,.44,-.58,.24]],-.034);
      wire(brass,.043,[[-.78,.16,.10],[-.42,.38,.09],[.06,.83,.065],[.53,1.28,.064],[1.,1.71,.02]]);
      panel(ink,-.42,.239,-.04,.115,.303,.123,-.24);
      for(let i=0;i<3;i++) {
        const x=-.35+i*.264, y=.50+i*.247;
        wire('#8dd2bc',.016,[[x,y,.065],[x+.22,y+.076,.064],[x+.385,y+.093,.062]]);
      }
      break;
    }
    case 'gender': {
      // Three figures of the same height carry the two beams equally.
      for (const [i,c] of ['#b3477e','#e89638','#287f92'].entries()) {
        const x=(i-1)*.77;
        bead(c,x,.85,0,.172);
        relief(c,[[x-.21,.08],[x-.12,.50],[x-.39,.78,x-.37,1.10],
          [x,.44,x+.37,1.10],[x+.39,.78,x+.12,.50],[x+.21,.08]],0,.20);
        panel(ink,x,.105,0,.46,.096,.31);
      }
      for (const y of [1.16,1.57]) panel('#6a437c',0,y,0,2.48,.145,.15);
      for (const side of [-1,1]) panel(brass,side*1.09,1.36,0,.07,.41,.05);
      break;
    }
    case 'justice': {
      // An open code, with cloth covers, bound pages and a bookmark.
      for (const s of [-1,1]) {
        relief('#266d69',[[0,.10],[s*.96,.41],[s*.99,1.18],[0,.90]]);
        relief(cream,[[0,.24],[s*.42,.53,s*.90,.49],[s*.90,1.34],[s*.38,1.37,0,1.06]],.09,.11);
        relief('#efd094',[[0,.26],[s*.48,.62,s*.74,.60],[s*.74,1.41],[s*.32,1.36,0,1.08]],.17,.049);
        panel(ink,s*.27,.16,.02,.113,.24,.19);
      }
      panel(brass,0,.63,.189,.082,1.02,.088);
      relief(red,[[.24,1.30],[.41,1.36],[.41,.55],[.33,.68],[.24,.50]],.222,.042);
      break;
    }
    case 'migration': {
      // A returning tern over two currents crossing at different depths.
      relief(sea,[[-1.12,.18],[-.65,.10,-.41,.57,.06,.32],[.56,.03,.85,.30,1.08,.37],
        [.57,-.07,.19,.12,-.11,.16],[-.56,.28,-.67,.01,-1.12,.18]],.06);
      relief('#3876a7',[[-.90,.32],[-.36,.89,.09,.32,.86,.53],[.17,.18,-.32,.61,-.90,.32]],-.075);
      wire(brass,.046,[[0,.086,-.04],[.14,.60,-.07],[.09,.93,-.07]]);
      relief(cream,[[-1.17,1.54],[-.51,1.55,-.15,1.21],[.38,1.69,1.18,1.38],
        [.49,1.40,.18,.95],[.54,1.04,.66,.91],[.16,.77,-.41,.81],[-.93,.61],[-.61,.86],
        [-1.01,.97],[-.30,.97],[-.58,1.40,-1.17,1.54]]);
      relief(red,[[.59,.98],[.89,.92],[.61,.87]],.034,.06);
      bead(ink,.48,.944,.09,.045);
      break;
    }
    case 'disability': {
      // The different sound levels of a spoken page, in a listening arch.
      wire(ink,.096,[[-1.05,.34,0],[-.96,1.10,0],[-.59,1.54,0],[0,1.69,0],[.59,1.54,0],[.96,1.10,0],[1.05,.34,0]]);
      for (const s of [-1,1]) {
        panel('#e19144',s*.99,.53,0,.35,.71,.37);
        panel(ink,s*.79,.53,0,.13,.67,.32);
      }
      panel(ink,0,.138,0,2.16,.141,.31);
      for (const [i,h] of [.42,.74,1.03,.59,.90,.65,.39].entries()) {
        const x=(i-3)*.18, c=i%2?'#298c9d':'#56bdb1';
        panel(c,x,.21+h/2,.04,.11,h,.132);
        bead(c,x,.21+h,.04,.058);
      }
      break;
    }
    case 'children': {
      // A paper kite with folded facets, a looped tail and tied bows.
      wire(ink,.042,[[-.68,.08,0],[-.94,.41,0],[-.66,.61,0],[-.14,.36,0],[.16,.56,0]]);
      for (const [x,y] of [[-.86,.57],[-.37,.43]]) {
        for (const s of [-1,1]) relief(red,[[x,y],[x+s*.144,y+.10],[x+s*.166,y-.081]],.027,.08);
        bead(brass,x,y,.076,.066);
      }
      const corners=[[.53,1.89],[1.03,1.20],[.08,.41],[-.34,1.52]];
      for(const [i,c] of ['#f37d53','#e4ac2d','#109891','#418aba'].entries()) {
        relief(c,[corners[i],corners[(i+1)%4],[.36,1.29]],i%2?.04:0,.13);
      }
      for(let i=0;i<2;i++) wire(cream,.018,[[...corners[i],.089],[.36,1.29,.12],[...corners[i+2],.089]]);
      bead(cream,.36,1.29,.13,.093);
      break;
    }
    case 'expression': {
      // Two overlapping voices, deliberately without written content.
      panel(ink,-.55,.31,-.12,.12,.46,.15);
      relief('#426a9c',[[-.94,1.51],[.04,1.51],[.54,1.51,.54,1.02],[.54,.56,.05,.56],
        [-.47,.56],[-.87,.27],[-.81,.56],[-1.35,.56,-1.35,1.02],[-1.35,1.51,-.94,1.51]],-.12,.22);
      relief('#c95b47',[[.19,1.14],[.89,1.14],[1.31,1.14,1.31,.69],[1.31,.30,.93,.30],
        [1.04,.09],[.61,.28],[.18,.28],[-.26,.28,-.26,.71],[-.26,1.14,.19,1.14]],.11,.23);
      for (let i=0;i<3;i++) {
        bead(cream,-.94+i*.287,1.061,.014,.084);
        bead(cream,.21+i*.31,.72,.243,.086);
      }
      panel(ink,.5,.22,.10,.13,.25,.13);
      break;
    }
    case 'labor': {
      // A hard hat above the gearing of a machine.
      add(new THREE.TorusGeometry(.563,.130,7,24),ink,0,.784,-.138);
      for(let i=0;i<12;i++) {
        const a=i*Math.PI/6;
        panel(ink,-.697*Math.sin(a),.784+.697*Math.cos(a),-.138,.217,.206,.224,a);
      }
      relief('#ec962a',[[-.82,.33],[-.79,1.43,.70,1.43,.77,.33]],.073,.30);
      panel('#ffc952',.081,.32,.13,2.01,.15,.46);
      panel('#ffce6a',0,.751,.24,.22,.865,.089);
      panel('#8a4e22',.081,.288,.359,1.99,.033,.025);
      for (const s of [-1,1]) panel('#ffcf75',s*.44,.64,.222,.096,.49,.093,s*.31);
      break;
    }
    case 'indigenous': {
      // A small loom with a plain over-under weave. No ceremonial motifs.
      panel('#774332',0,.175,0,.345,.152,.22);
      for (const s of [-1,1]) panel('#774332',s*1.064,.763,0,.124,1.48,.188);
      for (const y of [.26,1.32]) panel('#a96139',0,y,-.006,2.49,.118,.191);
      for(let i=0;i<9;i++) panel(cream,(i-4)*.224,.79,0,.094,1.17,.045);
      for(const [row,c] of [ink,'#aa4831',brass,sea].entries()) {
        const band = new THREE.BoxGeometry(2.016,.2,.045,36,1,1);
        const attr=band.attributes.position;
        for(let i=0;i<attr.count;i++) attr.setZ(i,attr.getZ(i)+.091*Math.cos(attr.getX(i)*Math.PI/.224+row*Math.PI));
        band.computeVertexNormals();
        add(band,c,0,.445+row*.23,0);
      }
      break;
    }
    case 'housing': {
      // A key whose open bow frames a lit home.
      add(new THREE.TorusGeometry(.572,.109,8,24),brass,-.52,.793,0);
      panel(brass,.63,.797,0,1.20,.21,.21);
      for (const [i,h] of [.27,.42].entries()) panel(brass,.79+i*.31,.72-h*.5,0,.185,h,.19);
      relief('#da6046',[[-.86,.78],[-.52,1.13],[-.18,.78],[-.25,.78],[-.25,.366],[-.79,.366],[-.79,.78]]);
      panel(cream,-.52,.591,.084,.234,.385,.09);
      panel(ink,-.52,.176,0,.45,.21,.214);
      panel(ink,.78,.404,-.089,.104,.67,.114);
      break;
    }
    case 'environment': {
      // A wetland shoot cradling a drop of water.
      wire('#22805d',.048,[[0,.11,0],[-.081,.419,-.024],[0,.701,-.02]]);
      relief('#158ba4',[[0,1.92],[-.26,1.50,-.86,.97,-.31,.64],[-.13,.53,.13,.53,.31,.64],
        [.86,.97,.26,1.50,0,1.92]]);
      wire('#a1e8e3',.040,[[-.19,1.32,.080],[-.33,.98,.08],[-.24,.785,.084]]);
      for(const s of [-1,1]) {
        relief(s<0?'#80ac41':'#22805d',[[0,.08],[s*.05,.61,s*.70,.68,s*1.18,.97],[s*1.01,.21,s*.49,.18,0,.08]],.061);
        wire(cream,.026,[[0,.16,.15],[s*.47,.39,.15],[s*.91,.71,.15]]);
      }
      break;
    }
    default: return null;
  }
  const ridge = ['justice','environment','indigenous'].includes(id);
  const span = ridge ? .57 : id==='soochow' ? 1.34 : 1.74;
  add(new THREE.BoxGeometry(span,.143,.435),ink,0,.034,0,0,true);
  add(new THREE.BoxGeometry(span+.055,.05,.462),brass,0,.119,0,0,true);
  return mergeGeometries(parts);
}

export function roofSculpture(id, [x,z,,depth]) {
  if (!forms.has(id)) forms.set(id,sculpture(id));
  const form = forms.get(id);
  if (!form) return null;
  const mesh = new THREE.Mesh(form,finish);
  mesh.name='roof-art-'+id;
  mesh.raycast=()=>{};
  mesh.castShadow=mesh.receiveShadow=true;
  const front = z + depth*.5;
  const parapet = floors => 1.63 + 1.15*floors + .61;
  switch(id) {
    case 'soochow': mesh.position.set(x,parapet(4)+.63,front+.22); break;
    case 'justice': mesh.position.set(x,7.49,z-.46); break;
    case 'indigenous': mesh.position.set(x,5.02,z); break;
    case 'environment': mesh.position.set(x,5.02,z+.59); break;
    case 'housing': mesh.position.set(x-.61,parapet(5),front+.10); break;
    case 'migration': mesh.position.set(x,parapet(3),front-.08); break;
    case 'children': mesh.position.set(x,parapet(2),front+.10); break;
    case 'gender': mesh.position.set(x-.69,parapet(3),front+.10); break;
    default: mesh.position.set(x,parapet(3),front+.10);
  }
  return mesh;
}

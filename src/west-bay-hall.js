import {recordRail} from './rail-footprints.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { deckY, bayShift } from './west-bay.js';
import { materialFor } from './materials.js';
import { reflectMaterial } from './art-light.js';
import { nightBatch, setNightLights } from './night-lighting.js';

const graphite='#234657', steel='#537c81', brass='#e7a852', cream='#f7e7c7';
const cedar='#b67442', oak='#deaa6f', ink='#224455', jade='#19877f', coral='#cd5843';
const box=new T.BoxGeometry(), cushion=new RoundedBoxGeometry(1,1,1,1,.16);
const leaf=new T.IcosahedronGeometry(.5,1), drum=new T.CylinderGeometry(.5,.5,1,20);

const glass=reflectMaterial(new T.MeshStandardMaterial({
  color:'#98d6dc',roughness:.21,metalness:.11,transparent:true,opacity:.47,
  depthWrite:false,side:T.DoubleSide,forceSinglePass:true
}),.65);

// Keep the roof and the occupied level in separate batches. The cutaway can
// then reveal all amenities without replacing the building or its pick target.
function fittings(parent) {
  const rows=new Map(), lamps=[], part=new T.Object3D();
  function add(x,y,z,w,h,d,paint,finish='paint',shape=box,pitch=0,roll=0,yaw=0) {
    const key=shape.id+'/'+finish;
    if (!rows.has(key)) rows.set(key,{shape,finish,items:[]});
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.set(pitch,yaw,roll);
    part.updateMatrix();
    rows.get(key).items.push([part.matrix.clone(),paint]);
  }
  function lamp(x,y,z,w,h,d,paint='#ffdf99') {
    lamps.push({x,y,z,w,h,d,paint});
  }
  function planter(x,y,z,w,depth=.38) {
    add(x,y+.146,z,w,.292,depth,'#a35c42');
    add(x,y+.284,z,w+.041,.059,depth+.04,oak,'timber');
    add(x,y+.326,z,w-.08,.04,depth-.08,'#533832');
    const count=Math.ceil(w/.22);
    for(let i=0;i<count;i++) {
      const u=x+w*((i+.5)/count-.5),h=.27+.12*Math.sin(5*i+x);
      add(u,y+.334+h*.25,z,.34,h*1.51,depth*.87,['#387261','#87ac58','#4d995f'][i%3],'paint',leaf);
      if(i%3!==1)add(u,y+.34+h,z+.076,.114,.123,.14,i%2?'#ffd279':'#e66c50','paint',leaf);
    }
  }
  function finish() {
    const color=new T.Color();
    for(const {shape,finish,items} of rows.values()) {
      const mat=finish==='clear'?glass:materialFor(finish);
      const mesh=new T.InstancedMesh(shape,mat,items.length);
      items.forEach(([matrix,paint],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,color.set(paint));
      });
      mesh.castShadow=mesh.receiveShadow=mat!==glass;
      parent.add(mesh);
    }
    if(lamps.length)parent.add(nightBatch(lamps));
  }
  return {add,lamp,planter,finish};
}

// Two rising bays, with the lower seam draining towards the garden. All
// trims, rafters and glazing sample the same continuous profile.
const eave=x=>5.135-.57*Math.cos((x+70.82)*Math.PI/3.29);
const shellMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.16});
function canopy(group,roof) {
  const {add,lamp}=roof;
  const solid=[],windows=[];
  function strip(x0,x1,z0,z1,level,thickness,paint) {
    const segments=Math.max(1,Math.ceil((x1-x0)*4));
    const g=new T.BoxGeometry(x1-x0,thickness,z1-z0,segments,1,1);
    g.translate((x0+x1)*.5,level,(z0+z1)*.5);
    const points=g.attributes.position;
    for(let i=0;i<points.count;i++) points.setY(i,points.getY(i)+eave(points.getX(i)));
    g.computeVertexNormals();
    if(!paint) { windows.push(g); return; }
    const color=new T.Color(paint), colors=new Float32Array(points.count*3);
    for(let i=0;i<points.count;i++) color.toArray(colors,i*3);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    solid.push(g);
  }
  const west=-70.82,east=-57.89,notch=-62.48;
  // Clerestories let the bus and the transfer path show through the roof.
  for(const [a,b] of [[19.65,20.94],[22.32,23.13],[25.14,26.98]]) {
    strip(west,east,a,b,0,.128,'#c9dcd1');
    for(let z=a+.245;z<b;z+=.28) strip(west,east,z,z+.039,.074,.038,'#7ea4a0');
  }
  for(const [a,b] of [[20.94,22.32],[23.13,25.14]]) {
    strip(west,east,a,b,-.019,.056);
    for(const z of [a,b])strip(west,east,z-.055,z+.055,.023,.157,steel);
    strip(west,east,(a+b)/2-.035,(a+b)/2+.035,.018,.055,cream);
  }
  strip(west,notch,26.98,27.59,0,.128,'#d4dbc7');
  strip(west,notch,27.59,29.31,-.019,.056);
  strip(west,notch,29.31,30.36,0,.128,'#d4dbc7');
  for (const z of [27.59,29.31])strip(west,notch,z-.058,z+.058,.028,.132,steel);
  for(const [z,end] of [[19.65,east],[26.98,east],[30.36,notch]]) {
    strip(west,end,z-.067,z+.067,-.114,.282,graphite);
    strip(west,end,z-.089,z+.089,.028,.061,brass);
    strip(west,end,z-.086,z+.086,-.28,.105,cedar);
  }
  for(const x of [-70.50,-69.24,-68.01,-66.79,-65.56,-64.33,-63.11,notch,-61.45,-60.42,-59.39,-58.36]) {
    const end=x<=notch?30.39:26.98, d=end-19.64, z=(end+19.64)/2, y=eave(x);
    add(x,y-.174,z,.124,.244,d,oak,'timber');
    add(x,y+.053,z,.071,.113,d,cream,'metal');
    add(x,y-.301,z,.092,.04,d-.04,cedar,'timber');
    for (const v of [21.62,24.11]) lamp(x,y-.334,v,.055,.028,1.27);
  }
  for(const x of [west,east]) {
    const d=x===east?7.38:10.84;
    add(x,eave(x)-.066,19.63+d/2,.147,.359,d,graphite,'metal');
    add(x,eave(x)+.105,19.63+d/2,.185,.06,d+.038,brass,'metal');
  }
  for(const [pieces,mat,name] of [[solid,shellMaterial,'west-bay-twin-wave'],[windows,glass,'west-bay-skylights']]) {
    const mesh=new T.Mesh(mergeGeometries(pieces),mat);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=mat!==glass;
    group.add(mesh);
  }
}

// Split each column at the cutaway line. The lower stubs stay in place so
// the interior still describes the real platform footprint.
function structure(roof,level,room) {
  for(const [x,z] of [[-70.30,20.13],[-65.56,20.13],[-62.48,20.13],[-58.26,20.13],
    [-70.22,30.60],[-65.68,30.60],[-62.59,30.33],[-58.23,26.87]]) {
    const y=eave(x)-.188;
    const foot=[x,deckY+.35,z];
    recordRail(room,foot,foot,.36);
    level.add(x,deckY+.173,z,.36,.346,.36,steel,'metal');
    level.add(x,deckY+.346,z,.35,.055,.352,brass,'metal');
    level.add(x,2.286,z,.192,.612,.192,graphite,'metal');
    roof.add(x,(2.567+y)*.5,z,.19,y-2.567,.19,graphite,'metal');
    for(const s of [-1,1]) {
      roof.add(x+s*.108,(2.59+y)*.5,z,.045,y-2.59,.129,oak,'timber');
      if(x+s*.55<-70.82||x+s*.55>-57.92)continue;
      const target=x+s*.55,h=eave(target)-.177,foot=y-.97;
      const span=Math.hypot(.55,h-foot);
      roof.add(x+s*.275,(foot+h)/2,z>30?30.28:z,.092,span,.116,cedar,'timber',box,0,-Math.atan2(s*.55,h-foot));
    }
    if(z>30)roof.add(x,y-.136,30.36,.213,.245,.74,steel,'metal');
    roof.lamp(x,y-.41,z,.242,.083,.241);
  }
  // Back the independently updated timetable, which sits at z=30.77.
  level.add(-67.95,3.51,30.597,4.63,1.086,.129,graphite,'metal');
  for(const x of [-70.22,-65.68])level.add(x,3.34,30.599,.166,1.502,.166,graphite,'metal');
}

function seatBank(level,cx,z,count,tone) {
  const {add}=level;
  add(cx,1.886,z,count*.592,.084,.107,ink,'metal');
  for(const s of [-1,1]) {
    const x=cx+s*(count-.72)*.297;
    add(x,1.787,z,.088,.291,.113,steel,'metal');
    add(x,1.682,z,.123,.065,.449,graphite,'metal');
  }
  for(let i=0;i<count;i++) {
    const x=cx+(i-(count-1)/2)*.596;
    add(x,1.995,z,.549,.134,.503,tone,'paint',cushion);
    add(x,2.252,z+.226,.545,.471,.116,tone,'paint',cushion,.13);
    add(x,2.363,z+.172,.286,.043,.028,cream);
  }
  for(let i=0;i<=count;i++) {
    const x=cx+(i-count/2)*.596;
    add(x,2.027,z+.102,.044,.356,.059,steel,'metal');
    add(x,2.204,z,.057,.07,.42,oak,'timber');
  }
}
function waiting(level) {
  const {add,lamp,planter}=level;
  seatBank(level,-69.15,28.71,3,jade);
  seatBank(level,-60.91,20.28,4,'#497c98');
  planter(-65.91,deckY,20.018,5.17,.49);
  planter(-69.87,deckY,20.018,1.67,.51);
  // Quiet bay. The 1.30-wide gap at the end is kept free for a chair.
  add(-60.81,2.107,19.807,3.36,.948,.049,'#a1d7db','clear');
  for(const x of [-62.49,-60.81,-59.13])add(x,2.14,19.81,.061,1.01,.096,graphite,'metal');
  add(-60.81,2.645,19.81,3.44,.069,.103,oak,'timber');
  // Low play and reading corner alongside the accessible waiting seats.
  for(const [i,c] of [coral,brass,jade].entries()){
    const x=-66.24+.51*Math.cos(i*2.3),z=28.96+.54*Math.sin(i*2.3);
    add(x,1.778,z,.374,.259,.37,c,'paint',drum);
  }
  add(-66.24,1.841,28.96,.127,.39,.127,steel,'metal',drum);
  add(-66.24,2.059,28.96,.717,.098,.717,oak,'timber',drum);
  for (const [i,c] of [coral,cream,jade].entries()) add(-66.21+i*.045,2.133+i*.045,28.96,.248,.041,.174,c,'paint',box,0,0,i*.41);
  planter(-69.6,deckY,30.03,1.52);
  for(const side of [-1,1])add(-70.497,2.16,28.503+side*1.12,.094,1.03,.096,steel,'metal');
  add(-70.495,2.104,28.504,.041,.902,2.246,cream,'clear');
  add(-70.495,2.66,28.504,.13,.078,2.37,oak,'timber');
  lamp(-67.95,2.94,30.55,4.29,.056,.076);
}

// Retail and the low service counter face north, leaving the entire cross
// aisle, the waiting apron and both mouths of the accessible route open.
function kiosk(level,roof) {
  const {add,lamp}=level;
  add(-59.32,2.676,30.286,2.19,2.071,.126,jade);
  for(const [i,h] of [2.17,2.78,3.32].entries()) {
    add(-59.32,h,30.07,2.135,.068,.392,oak,'timber');
    for(let j=0;j<9;j++) {
      const x=-60.19+j*.217;
      add(x,h+.149,30.054,.165,.211,.169,[cream,coral,'#8bb991',brass][(j+2*i)%4]);
      add(x,h+.161,29.967,.114,.052,.026,ink);
    }
    lamp(-59.32,h-.05,29.897,2.075,.026,.063);
  }
  // The lowered reception wing leaves open knee space below the worktop.
  add(-61.47,2.016,27.915,1.636,.082,.493,oak,'timber');
  for(const sign of [-1,1])add(-61.47+sign*.728,1.826,27.91,.092,.362,.421,graphite,'metal');
  add(-61.14,2.212,27.973,.122,.304,.11,steel,'metal');
  add(-61.14,2.346,27.937,.461,.267,.063,ink);
  add(-61.14,2.356,27.899,.405,.207,.026,'#96d6cf','glass');
  // Cafe bar, pastry vitrine, espresso maker and cups.
  add(-59.35,1.981,28.113,2.168,.681,.668,'#8c5437','timber');
  for(let i=0;i<21;i++)add(-60.369+.102*i,1.993,27.775,.054,.605,.054,oak,'timber');
  add(-59.35,2.328,28.113,2.281,.081,.758,cream,'terrazzo');
  add(-59.948,2.549,28.07,.874,.366,.443,'#d8f2ef','clear');
  for(const h of [2.394,2.709])add(-59.948,h,28.07,.885,.038,.455,brass,'metal');
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)add(-60.214+.269*i,2.478,27.976+j*.18,.224,.123,.157,i%2?cedar:oak,'paint',leaf);
  add(-58.781,2.572,28.178,.668,.397,.388,coral,'paint',cushion);
  add(-58.781,2.61,27.972,.605,.174,.046,steel,'metal');
  for(const x of [-58.95,-58.62]) {
    add(x,2.506,27.925,.066,.114,.065,graphite,'metal',drum);
    add(x,2.411,27.9,.104,.087,.109,cream,'paint',drum);
    add(x,2.824,28.11,.116,.134,.112,cream,'paint',drum);
  }
  // Sliding frontage, grab rails and a turning bay inside the washroom.
  add(-62.457,2.596,29.65,.108,1.905,1.773,cream);
  add(-60.568,2.596,29.65,.108,1.905,1.773,cream);
  add(-61.51,2.594,30.454,1.898,1.91,.102,'#82a9a1');
  // Lift the upper partition with the roof, leaving a readable desk in plan.
  add(-61.51,1.981,28.808,1.84,.67,.078,jade);
  roof.add(-61.51,2.925,28.808,1.84,1.226,.078,jade);
  add(-61.503,2.151,30.29,1.415,.068,.057,cream,'metal');
  add(-61.917,1.914,30.02,.51,.519,.649,cream,'paint',cushion);
  // The planted mezzanine is carried by the rear wall and corner posts.
  roof.add(-60.289,3.817,29.155,4.695,.225,3.028,graphite,'metal');
  roof.add(-60.289,3.956,29.155,4.731,.09,3.041,oak,'timber');
  for (const x of [-62.42,-60.563,-58.192]) {
    add(x,2.711,28.578,.119,2.135,.139,graphite,'metal');
    add(x,2.711,30.38,.118,2.135,.128,graphite,'metal');
  }
  for(const z of [27.768,30.556]) {
    roof.planter(-60.283,4,z,4.414,.346);
    roof.add(-60.28,4.59,z,4.522,.06,.067,brass,'metal');
    for(const x of [-62.44,-61.35,-60.26,-59.17,-58.08])roof.add(x,4.308,z,.055,.594,.058,steel,'metal');
    roof.lamp(-60.28,3.791,z+(z>29?.122:-.122),4.557,.036,.053);
  }
  for(const x of [-62.5,-58.087]) {
    roof.add(x,4.319,29.147,.037,.632,2.71,'#99dacf','clear');
    roof.add(x,4.653,29.147,.078,.076,2.83,brass,'metal');
  }
  for(const [i,x] of [-61.605,-60.247,-58.924].entries()) {
    roof.add(x,4.177,29.17,.67,.361,.708,'#c66e4b','paint',drum);
    roof.add(x,4.569,29.17,.097,.792,.13,cedar,'timber');
    roof.add(x,4.90,29.17,.922,1.041,.915,['#337a5a','#78a247','#3e8967'][i],'paint',leaf);
    roof.add(x+.279,4.799,29.296,.647,.602,.686,'#8db555','paint',leaf);
  }
}

// Flush recessed joints, interrupted at the reserve berth, station entrances,
// passenger queue and tactile paths. Stop the vertical joints short of each
// horizontal run so no coplanar faces touch at the corners.
function paving({add}) {
  function course(left,right,top,bottom,count) {
    const width=right-left, step=(bottom-top)/count;
    for(let i=0;i<=count;i++) {
      const z=top+i*step;
      add((left+right)/2,deckY+.0035,z,width,.009,.024,'#beaf9b');
      if(i===count)break;
      for(let x=left+(i%2?.61:1.22);x<right-.12;x+=1.22)
        add(x,deckY+.0035,z+step*.5,.023,.009,step-.028,'#c8b9a4');
    }
    for(const x of [left,right])add(x,deckY+.004,(top+bottom)/2,.05,.009,bottom-top-.03,'#ba9c76');
  }
  course(-70.71,-65.13,26.59,27.57,1);
  course(-70.71,-68.25,27.72,30.56,4);
  course(-66.78,-65.13,27.72,30.56,4);
  course(-62.90,-58.03,27.50,30.68,4);
  course(-70.41,-58.05,19.83,20.84,1);
}

const trimRing=new T.TorusGeometry(.5,.08,6,20);
function frontage(level) {
  const {add,lamp}=level;
  const brassLamp=(x,z)=>{
    add(x,3.003,z,.159,.364,.148,cream,'paint',drum);
    for(const y of [2.813,3.192])add(x,y,z,.187,.053,.169,brass,'metal',drum);
    lamp(x,3.002,z+.066,.097,.303,.062,'#ffe8ac');
  };
  // Privacy screen and a recessed row of clerestory vents. The accessible
  // entrance faces the wide west approach, away from the service queue.
  for(let i=0;i<13;i++)add(-62.251+i*.124,2.565,30.539,.077,1.779,.075,i%3?cedar:oak,'timber');
  add(-61.507,3.336,30.589,1.623,.345,.087,ink);
  for(let i=0;i<4;i++)add(-61.507,3.21+i*.085,30.658,1.663,.049,.127,oak,'timber',box,-.29);
  add(-61.528,2.537,30.62,1.055,1.083,.119,'#23526a','paint',cushion);
  // Raised international access pictogram with a real opening in the wheel.
  add(-61.625,2.403,30.722,.443,.443,.341,cream,'paint',trimRing);
  add(-61.668,2.87,30.717,.171,.086,.171,cream,'paint',drum,Math.PI/2);
  add(-61.619,2.645,30.725,.083,.369,.071,cream,'paint',box,0,.14);
  add(-61.494,2.692,30.733,.238,.063,.074,cream);
  add(-61.467,2.513,30.738,.369,.074,.065,cream);
  add(-61.243,2.384,30.72,.082,.344,.072,cream,'paint',box,0,.403);
  add(-61.148,2.225,30.719,.151,.064,.061,cream);
  add(-61.461,1.791,30.693,1.38,.282,.261,cedar,'timber');
  for(let i=0;i<9;i++)add(-62.04+i*.145,1.96,30.707,.227,.169,.242,i%2?'#91bb68':'#5d924f','paint',leaf);
  for(const x of [-62.12,-60.86])brassLamp(x,30.662);
  add(-62.547,2.459,29.545,.084,1.604,1.113,jade);
  add(-62.588,3.31,29.543,.13,.117,1.62,oak,'timber');
  add(-62.616,2.463,29.104,.065,.522,.064,brass,'metal');
  add(-62.602,2.294,30.229,.078,.213,.213,'#47939a');
  lamp(-62.645,2.295,30.23,.028,.097,.094,'#b3eecc');

  // Shelves visible from the south through a brass-framed cafe window.
  const x=-59.345;
  add(x,2.519,30.397,2.158,1.718,.077,'#673f30','timber');
  add(x,2.432,30.453,1.951,.986,.069,'#325862');
  for(let i=0;i<3;i++) {
    const h=2.012+i*.443;
    add(x,h,30.573,2.094,.056,.293,oak,'timber');
    if(i===2)break;
    for(let j=0;j<7;j++) {
      const u=x+(j-3)*.258;
      if(!i) {
        add(u,h+.113,30.586,.227,.158,.18,j%2?'#df8b3d':'#ffd385','paint',leaf);
        add(u,h+.041,30.59,.235,.031,.214,cream);
      } else {
        add(u,h+.151,30.582,.163,.229,.16,[coral,'#66afa8',cream][j%3]);
        add(u,h+.182,30.666,.099,.074,.018,brass);
      }
    }
    lamp(x,h+.379,30.65,1.89,.035,.062);
  }
  add(x,2.447,30.72,2.023,.913,.024,'#b3d7d6','clear');
  for (const side of [-1,0,1])add(x+side*1.017,2.46,30.74,.059,1.012,.071,brass,'metal');
  add(x,1.944,30.623,2.204,.106,.387,cream,'terrazzo');
  add(x,3.214,30.487,2.198,.535,.163,'#7d402e','timber');
  // Enamel coffee cup, handle, saucer and a two-tone canvas valance.
  add(x,2.643,30.803,.774,.078,.774,brass,'metal',drum,Math.PI/2);
  add(x,2.643,30.849,.707,.06,.707,'#86432c','paint',drum,Math.PI/2);
  add(x-.03,2.608,30.903,.364,.188,.059,cream,'paint',cushion);
  add(x+.155,2.634,30.911,.145,.135,.161,cream,'paint',trimRing);
  add(x,2.456,30.914,.479,.046,.038,brass,'metal');
  for(const s of [-1,1])add(x+s*.068,2.798,30.899,.034,.111,.041,cream,'paint',box,0,-.21);
  lamp(x,2.451,30.939,.473,.039,.019);
  for(let i=-5;i<=5;i++) {
    const u=x+i*.2,c=i%2?cream:coral;
    add(u,3.479,30.642,.198,.069,.504,c,'paint',box,.25);
    add(u,3.373,30.881,.198,.136,.066,c);
  }
  for(const u of [x-.79,x+.79])brassLamp(u,30.63);
  lamp(x,3.246,30.777,1.739,.039,.049);
}

function attendant({add,lamp}) {
  // Small non-interactive agent behind the desk, facing the platform.
  const x=-61.657,z=28.441,skin='#dc956c',cap='#173c50';
  for(const s of [-1,1]) {
    add(x+s*.079,1.834,z,.115,.356,.132,cap);
    add(x+s*.079,1.696,z-.04,.127,.094,.201,'#2c303d');
    add(x+s*.173,2.159,z-.065,.119,.214,.118,jade,'paint',leaf,.66);
    add(x+s*.169,2.093,z-.196,.087,.114,.236,skin,'paint',leaf,.17);
  }
  add(x,2.099,z,.299,.372,.22,jade,'paint',cushion);
  add(x,2.234,z-.113,.117,.101,.032,cream,'paint',box,0,.79);
  add(x+.087,2.168,z-.122,.093,.055,.018,brass);
  add(x,2.442,z-.022,.369,.394,.356,skin,'paint',leaf);
  add(x,2.491,z+.029,.401,.363,.345,'#4d332d','paint',leaf);
  for(const s of [-1,1])add(x+s*.073,2.432,z-.181,.034,.049,.026,cap,'paint',leaf);
  add(x,2.626,z-.005,.407,.132,.409,cap,'paint',drum);
  add(x,2.577,z-.167,.387,.038,.261,brass,'paint',drum);
  add(x,2.63,z-.21,.067,.016,.067,cream,'paint',drum,Math.PI/2);
  // Printed ticket and an illuminated call button.
  add(x-.19,2.067,27.865,.179,.021,.219,cream,'paint',box,0,0,-.235);
  add(-62.119,2.096,27.90,.157,.079,.157,graphite,'metal',drum);
  add(-62.119,2.154,27.90,.115,.067,.115,brass,'paint',drum);
  lamp(-61.478,1.984,27.668,1.479,.031,.023);
  lamp(-59.355,2.312,27.727,2.089,.033,.048);
}

function stationClock(group,level) {
  const {add}=level;
  const x=-62.37,y=4.37,z=30.677;
  for(const [dz,size,c] of [[-.074,1.377,graphite],[.008,1.287,brass],[.073,1.176,'#fff4ce']]) {
    add(x,y,z+dz,size,.105,size,c,'paint',drum,Math.PI/2);
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    add(x+.48*Math.sin(a),y+.48*Math.cos(a),z+.139,.049,i%3?.093:.155,.039,ink,'paint',box,0,-a);
  }
  add(x,y,z+.224,.129,.091,.129,coral,'paint',drum,Math.PI/2);
  for(let i=0;i<4;i++)level.lamp(x+.583*Math.sin(i*Math.PI/2),y+.583*Math.cos(i*Math.PI/2),
    z+.153,.06,.059,.037,'#ffdd91');
  add(x,3.195,30.606,.189,3.091,.142,graphite,'metal');
  const hands=new T.InstancedMesh(box,materialFor('metal'),2);
  hands.name='west-bay-clock-hands';
  hands.setColorAt(0,new T.Color(ink));
  hands.setColorAt(1,new T.Color(coral));
  hands.frustumCulled=false;
  group.add(hands);
  let minute=-1;
  const t=new T.Object3D();
  return seconds=>{
    const at=Math.floor(seconds/60);
    if(minute===at)return;
    minute=at;
    for(const i of [0,1]) {
      const a=(minute%(i?60:720))*2*Math.PI/(i?60:720);
      const length=i?.452:.328;
      t.position.set(x+Math.sin(a)*length*.5,y+Math.cos(a)*length*.5,z+.174+.037*i);
      t.rotation.z=-a;
      t.scale.set(i?.037:.065,length,.032);
      t.updateMatrix();
      hands.setMatrixAt(i,t.matrix);
    }
    hands.instanceMatrix.needsUpdate=true;
  };
}

export function westBayHall() {
  const group=new T.Group(), top=new T.Group(), room=new T.Group();
  group.name='west-bay-hall';
  group.position.copy(bayShift);
  group.userData.transport='west-bay';
  top.name='west-bay-roof';
  room.name='west-bay-concourse';
  group.add(top,room);
  const roof=fittings(top), level=fittings(room);
  canopy(top,roof);
  structure(roof,level,room);
  waiting(level);
  kiosk(level,roof);
  paving(level);
  frontage(level);
  attendant(level);
  const clock=stationClock(room,level);
  level.finish();
  roof.finish();
  function setOpen(open) { top.visible=!open; }
  let lit=false;
  function update(seconds,reduced,night) {
    if(night!==lit) {
      setNightLights(group,Boolean(night));
      lit=night;
    }
    // The clock moves by whole minutes only, without a sweeping second hand.
    const now=seconds>1e9?seconds:Date.now()/1000;
    clock(now+8*3600);
  }
  update(0,true,false);
  return {group,setOpen,update};
}

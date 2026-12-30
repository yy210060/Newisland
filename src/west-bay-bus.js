import {fitSignLight} from './sign-light.js';
import {westBusGlow} from './west-bay-glow.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {reflectMaterial} from './art-light.js';
import {nightBatch} from './night-lighting.js';
import {drawBusBoard,legibleBoard,westBoard} from './bus-displays.js';
import {roadY, deckY, stops, halfWidth} from './west-bay.js';

const signs = [-1, 1];
const floor = deckY - roadY;
const navy = '#12384a', teal = '#008b89', cream = '#fff4dd', gold = '#ffbc40';
const paint = new T.MeshStandardMaterial({vertexColors:true, roughness:.53});
const glass = new T.MeshStandardMaterial({vertexColors:true, roughness:.18, metalness:.26});
const exterior = stops.filter(stop => stop.island);

// Batch the fixed parts in each coordinate system. Only the doors, bridge
// plate and lamps need to change as the shuttle calls at a stop.
function parts() {
  const list = [];
  function add(shape, color, x, y, z) {
    if (shape.index) shape = shape.toNonIndexed();
    shape.deleteAttribute('uv');
    const attr = new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);
    const c = new T.Color(color);
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
    shape.setAttribute('color', attr);
    list.push(shape.translate(x, y, z));
  }
  const box = (x,y,z,w,h,d,color,r) => add(r ? new RoundedBoxGeometry(w,h,d,1,r) :
    new T.BoxGeometry(w,h,d),color,x,y,z);
  const geometry = () => mergeGeometries(list);
  function mesh(name, parent, material = paint) {
    const object = new T.Mesh(geometry(), material);
    object.name = name;
    object.castShadow = name === 'west-bus-body' || name === 'west-bus-shelters';
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  return {add, box, geometry, mesh};
}

function body(vehicle) {
  const shell = parts(), windows = parts();
  const {box,add} = shell;
  // Both ends narrow beyond the axles to stay inside the curved parapets.
  function cowl(batch,y,z,w,h,d,color,r) {
    const shape = new RoundedBoxGeometry(w,h,d,2,r);
    const p = shape.attributes.position;
    for (let i=0; i<p.count; i++) {
      const taper = Math.max(0, Math.abs(p.getZ(i)+z)-1.16);
      p.setX(i,p.getX(i)*(1-.37*taper));
    }
    batch.add(shape,color,0,y,z);
  }
  box(0,floor-.04,0,1.22,.08,1.08,navy);
  box(0,floor-.006,0,1.23,.012,1.02,'#9ab8bc');
  cowl(shell,1.08,0,1.24,.15,3.39,cream,.075);
  cowl(shell,1.01,0,1.22,.065,3.36,teal,.03);
  box(0,1.18,0,.86,.11,1.98,'#d1e3e0',.055);
  for (const end of signs) {
    cowl(shell,.31,end*1.09,1.18,.45,1.2,teal,.085);
    cowl(shell,.456,end*1.1,1.19,.12,1.2,cream,.04);
    cowl(shell,.155,end*1.604,1.14,.113,.242,navy,.052);
    cowl(windows,.738,end*1.09,1.18,.5,1.18,'#37627a',.106);
    cowl(shell,.91,end*1.669,.7,.137,.037,navy,.018);
    box(0,.292,end*1.697,.26,.072,.018,cream);
    box(0,.558,end*1.685,.782,.027,.018,navy);
    box(0,.39,end*1.698,.907,.106,.029,navy,.014);
    // Inward facing seats and handles are exposed when the doors part.
    box(0,.398,end*.507,.79,.1,.126,'#d07546',.035);
    for (const side of signs) {
      const tire = (x,r,d,color) => add(new T.CylinderGeometry(r,r,d,20).rotateZ(Math.PI/2),color,x*side,.194,end);
      tire(.551,.194,.14,'#172935');
      tire(.622,.118,.016,'#d9e6e4');
      tire(.634,.068,.012,navy);
      add(new T.BoxGeometry(.305,.022,.014).rotateZ(end*.197),navy,side*.18,.609,end*1.69);
      box(side*.211,.583,end*1.687,.018,.068,.011,navy);
      box(side*.59,.744,end*.956,.022,.485,.048,navy);
      box(side*.576,.744,end*.512,.05,.572,.045,cream);
      box(side*.594,.41,end*.83,.011,.04,.674,gold);
      box(side*.382,.665,end*.469,.028,.678,.028,gold);
      // Card validator inside the jamb. Keep the full bridge plate clear.
      box(side*.46,.62,end*.483,.095,.156,.054,navy,.012);
      box(side*.509,.644,end*.483,.007,.079,.038,'#91e2e2');
      box(side*.509,.58,end*.483,.007,.019,.038,gold);
      box(side*.332,1.239,end*.652,.082,.017,.456,teal);
    }
    for(let i=0;i<6;i++) box(0,1.239,end*(.388+i*.09),.46,.022,.038,'#497183');
  }
  shell.mesh('west-bus-body',vehicle);
  windows.mesh('west-bus-glass',vehicle,reflectMaterial(glass,.92));
}

// An atlas for the three station fascias and the B1 route displays on
// both windscreens. Only the three shelter rows change.
function destinationSigns(group,vehicle) {
  if (typeof document === 'undefined') return () => {};
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = navy;
  ctx.fillRect(0,0,512,512);
  function panel(row,x,y,z,w,h,angle) {
    const face = new T.PlaneGeometry(w,h).rotateY(angle).translate(x,y,z);
    const uv = face.attributes.uv;
    for (let j=0;j<uv.count;j++) uv.setY(j,1-(row+.99-uv.getY(j)*.98)/4);
    return face;
  }
  const facesAt=exterior.flatMap(({x,z})=>signs.map(side=>
    [x+3,deckY+1.765,z+2.264+.051*side,side]));
  const boards=facesAt.map(([x,y,z,side],index)=>
    panel(Math.floor(index/2),x,y,z,2.17,.53,side>0?0:Math.PI));
  ctx.fillStyle = gold;
  ctx.font = 'bold 105px sans-serif';
  ctx.fillText('•  B1  •',256,448);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({map,toneMapped:false});
  const faces = new T.Mesh(mergeGeometries(boards),material);
  fitSignLight(faces,'B1','transit',2.17,facesAt);
  faces.name = 'west-shelter-departures';
  group.add(faces);
  vehicle.add(new T.Mesh(mergeGeometries(signs.map(end=>
    panel(3,0,.91,end*1.691,.525,.126,end===1?0:Math.PI))),material));

  // The clocks tick together. Paint only witnessed seconds and share one
  // upload between the stops. A camera at the bus also sees the route badge.
  let second=0,last;
  faces.onBeforeRender=(renderer,scene,camera)=>{
    if(last===second || (last!==undefined && !legibleBoard(renderer,camera,.53)))return;
    last=second;
    exterior.forEach((stop,i)=>drawBusBoard(ctx,i*128,'B1',stop.name,westBoard(stops.indexOf(stop),second)));
    map.needsUpdate=true;
  };
  return time=>{second=Math.floor(time);};
}

function shelters(group) {
  const {box,mesh} = parts(), lights = [];
  const trim = {hospital:'#089e8e', school:'#e49d2e', wheel:'#d65849'};
  // Two cantilevered wings leave the kerb and the centre path unobstructed.
  for (const {x,z,id} of exterior) {
    const color = trim[id];
    for (const side of signs) {
      const mid = z+1.62*side;
      for (const offset of [-.59,.59]) {
        box(x+3.98,deckY+.69,mid+offset,.088,1.38,.088,navy);
        box(x+3.13,deckY+1.295,mid+offset,1.8,.092,.078,navy);
      }
      box(x+3.97,deckY+.72,mid,.039,.94,1.11,'#92bdc3');
      box(x+3,deckY+1.404,mid,2.3,.14,1.355,cream,.067);
      box(x+1.89,deckY+1.392,mid,.155,.115,1.322,color,.045);
      for (let j=0;j<4;j++) box(x+3.08,deckY+1.48,mid+(j-1.5)*.29,1.67,.022,.263,'#3a6478');
      lights.push({x:x+2.55,y:deckY+1.328,z:mid,w:.093,h:.024,d:1.06});
    }
    // Seating on one wing only, the other is an open waiting bay.
    for(const delta of [-.44,.44]) box(x+3.63,deckY+.157,z-1.62+delta,.33,.314,.049,navy);
    for(let i=0;i<3;i++) box(x+3.47+.15*i,deckY+.342,z-1.62,.138,.072,1.13,'#b27746',.022);
    box(x+3.856,deckY+.529,z-1.62,.071,.29,1.12,'#c38750',.034);
    box(x+3,deckY+1.765,z+2.264,2.24,.585,.09,navy,.039);
    box(x+3,deckY+2.063,z+2.264,2.17,.043,.085,color);
  }
  mesh('west-bus-shelters',group);
  const lamps = nightBatch(lights);
  group.add(lamps);
  return lamps;
}

function vestibule(vehicle) {
  const leaf = parts();
  leaf.box(0,.558,0,.048,.871,.485,teal);
  leaf.box(0,.682,0,.052,.58,.445,'#234858',.025);
  leaf.box(0,.256,0,.054,.042,.441,gold);
  leaf.box(0,.626,0,.056,.19,.035,cream);
  // Rubber stile, contrast bar, and lower kick strip travel with each leaf.
  for(const end of signs)leaf.box(0,.55,.231*end,.055,.846,.015,navy);
  leaf.box(0,.439,0,.057,.028,.42,cream);
  leaf.box(0,.153,0,.056,.029,.434,'#9ab8bc');
  const doors = new T.InstancedMesh(leaf.geometry(),paint,4);
  doors.name = 'west-bus-doors';
  doors.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Contains both pairs, closed and fully open. Do not recompute per frame.
  doors.boundingSphere = new T.Sphere(new T.Vector3(0,.56,0),1.35);
  const bridge = parts();
  bridge.box(.5,floor-.026,0,1,.04,.873,'#789193');
  for(let i=0;i<6;i++)bridge.box((i+.5)/6,floor-.003,0,.111,.006,.868,'#dce4da');
  bridge.box(.9875,floor-.003,0,.025,.006,.868,gold);
  for (const end of signs) bridge.box(.5,floor-.023,end*.452,1,.046,.031,gold);
  const plate = bridge.mesh('west-bus-plate',vehicle);
  vehicle.add(doors);
  const translation = new T.Matrix4();
  let lastSide, lastAmount;
  return (side,amount) => {
    if (lastSide===side && amount===lastAmount) return;
    let n = 0;
    for(const wall of signs) for(const end of signs) {
      // Plug doors unseat first. Slide outside the glass only after the
      // rubber seal is clear. Reverse both motions on departure.
      const extent = wall===side ? amount : 0;
      const x = .611 + .027*T.MathUtils.smoothstep(extent,0,.24);
      const z = .244 + .498*T.MathUtils.smoothstep(extent,.18,1);
      doors.setMatrixAt(n++,translation.makeTranslation(x*wall,0,z*end));
    }
    doors.instanceMatrix.needsUpdate = true;
    plate.visible = amount>0;
    plate.position.x = side*.608;
    plate.scale.x = (halfWidth-.608)*amount;
    plate.rotation.y = side<0 ? Math.PI : 0;
    lastSide = side;
    lastAmount = amount;
  };
}

export function westBayBus() {
  const group = new T.Group(), vehicle = new T.Group();
  group.name = 'west-bus';
  vehicle.name = 'west-bus-vehicle';
  group.add(vehicle);
  body(vehicle);
  const open = vestibule(vehicle), lamps = shelters(group);
  const display=destinationSigns(group,vehicle);
  const lens = new T.InstancedMesh(new T.BoxGeometry(.173,.065,.031),
    new T.MeshBasicMaterial({toneMapped:false}),14);
  lens.name = 'west-bus-lights';
  const matrix = new T.Matrix4();
  for (const [i,end] of signs.entries()) for(const [j,side] of signs.entries())
    lens.setMatrixAt(i*2+j,matrix.makeTranslation(.345*side,.392,1.709*end));
  // Both door headers share the headlamp batch. Light the boarding
  // side only; the centre bar shows a fully extended boarding plate.
  for(const [i,wall] of signs.entries())for(let j=0;j<3;j++){
    const length=j===1?.52:.145;
    lens.setMatrixAt(4+3*i+j,matrix.makeScale(.014/.173,.74,length/.031)
      .setPosition(.631*wall,1.026,(j-1)*.365));
  }
  // Four small amber lenses beside the running lights. The bus runs
  // both directions so the same side must blink at both ends.
  for(const [i,end] of signs.entries()) for(const [j,wall] of signs.entries())
    lens.setMatrixAt(10+2*i+j,matrix.makeScale(.4,.94,1).setPosition(.475*wall,.392,1.709*end));
  vehicle.add(lens);
  const glow=westBusGlow(group);
  group.traverse(object=>{object.userData.transport = 'west-bus';});
  const white = new T.Color('#fff6d3'), red = new T.Color('#d82829'), brake = new T.Color('#ff674d');
  const dark=new T.Color('#294759'),amber=new T.Color('#ffb330'),mint=new T.Color('#50ffcd');
  let lastForward, lastBrake, lastDoor, lastTurn;
  function update(state,reduced,night) {
    const {x,z,yaw,side,door,velocity,forward,roll=0,t=0,leave,end,next,atStop}=state;
    display(t);
    vehicle.position.set(x,roadY,z);
    vehicle.rotation.set(0, yaw, reduced ? 0 : roll, 'YXZ');
    const stopped = Math.abs(velocity)<.0001;
    const amount = stopped ? T.MathUtils.clamp(door,0,1) : 0;
    open(side,reduced ? Number(amount>=.5) : amount);
    lamps.visible = Boolean(night);
    lens.material.color.setScalar(night?1.32:1);
    const doorSignal=amount===1?2*side:amount>0?side:0;
    // Follow the route's four-second acceleration / deceleration ramps.
    // Signal towards the kerb when entering and away before pulling out.
    const braking=stopped || (!atStop && end-t<=4);
    glow(state,night,braking);
    const turning=!atStop && braking ? (next===0?1:-1) :
      (atStop && leave-t<=1.4 || !atStop && t-leave<3) ? -side :
      Math.abs(roll)>.012 ? Math.sign(roll) : 0;
    const turn=turning && (reduced || Math.cos(t*7.5)>0) ? turning : 0;
    if (forward!==lastForward || braking!==lastBrake || doorSignal!==lastDoor || turn!==lastTurn) {
      for(let i=0;i<4;i++) lens.setColorAt(i,(i>=2)===forward ? white : braking ? brake : red);
      for(let i=0;i<4;i++) lens.setColorAt(10+i,signs[i%2]===turn?amber:dark);
      for(const [i,wall] of signs.entries())for(let j=0;j<3;j++){
        const lit=wall===Math.sign(doorSignal) && (Math.abs(doorSignal)===2)===(j===1);
        lens.setColorAt(4+3*i+j,lit?(j===1?mint:amber):dark);
      }
      lens.instanceColor.needsUpdate = true;
      lastForward = forward;
      lastBrake = braking;
      lastTurn = turn;
      lastDoor = doorSignal;
    }
  }
  update({...stops[0],yaw:0,side:1,door:0,velocity:0,forward:true},false,false);
  return {group,vehicle,update};
}

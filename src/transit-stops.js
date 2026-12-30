import {fitSignLight} from './sign-light.js';
import { t, english } from './language.js';
import {boardingDoor} from './passengers.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { dwell, lap, stations } from './rail-data.js';
import { busStops, shuttleStep } from './okinawa.js';
import { drawBusBoard, legibleBoard, shuttleBoard, transitType } from './bus-displays.js';

// Same clock as the boarding and alighting paths, including overnight wrap.
export function platformStatus(seconds, station, reduced = false) {
  const time = THREE.MathUtils.euclideanModulo(seconds - station.arrival, lap);
  const remaining = dwell - time;
  const stopped = remaining > 0;
  const aperture = reduced ? Number(stopped) : THREE.MathUtils.smoothstep(Math.min(time, remaining), .04, .30);
  return { aperture, message: stopped ? remaining < .45 ? '即將發車' : '列車到站' : Math.ceil(lap - time) + ' 秒' };
}

// Each station uses one existing sign. A single texture upload covers all nine clocks.
export function createPlatformDisplays(infrastructure) {
  const canvas = typeof document !== 'undefined' && document.createElement('canvas');
  const ctx = canvas && canvas.getContext('2d');
  const rows = stations.length, h = 64;
  let texture;
  if (ctx) {
    canvas.width = 320;
    canvas.height = h * rows;
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
  }
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: .42 }), rows * 2 * 4);
  panels.name = 'platform-gates';
  panels.raycast = () => {}; // Underlying station retains its own click action.
  panels.frustumCulled = false;
  infrastructure.add(panels);
  const part = new THREE.Object3D();
  const specs = [
    [.03, .38, .54, -.995, .23, 0, '#68939e'],
    [.055, .052, .54, -.995, .438, 0, '#ffcf62'],
    [.053, .065, .54, -.995, .06, 0, '#284454'],
    [.057, .41, .035, -.995, .24, -.249, '#284454']
  ];
  const displays = [];
  function attach(station, stop, sign, carCenter) {
    const i = displays.length;
    stop.updateMatrix();
    // The lead car has two door pairs, offset along the track. On bends,
    // the platform's centre does not coincide with the car's midpoint.
    const localZ = carCenter.clone().applyMatrix4(stop.matrix.clone().invert()).z;
    const door = boardingDoor(localZ);
    displays.push({ station, name: t(station.name), transform: stop.matrix.clone(), door });
    if (!ctx) return;
    const face = new THREE.PlaneGeometry(1.6, .32);
    const uv = face.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setY(j, (rows - i - 1 + uv.getY(j)) / rows);
    const board = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    fitSignLight(board,station.name,'transit');
    board.position.z = .025;
    sign.add(board);
  }
  // Enamel name and a stop marker on the coastal line stay fixed. Only
  // the recessed amber display at the right repaints with the clock.
  function stationPlate(top,name){
    ctx.fillStyle = '#163e4b';
    ctx.fillRect(0,top,193,h);
    ctx.fillStyle = '#77d8c7';
    ctx.fillRect(10,top,5,h);
    ctx.fillStyle = '#fffbea';
    ctx.fillRect(4,top+24,17,17);
    ctx.fillStyle = '#0c2636';
    ctx.fillRect(8,top+28,9,9);
    ctx.fillStyle = '#fffbea';
    ctx.textAlign = 'left';
    if(english && name.endsWith(' Station')){
      transitType(ctx,20,.3);
      ctx.fillText(name.slice(0,-8),28,top+20,158);
      transitType(ctx,17,2);
      ctx.fillText('Station',28,top+45,158);
    }else{
      transitType(ctx,30,1.5);
      ctx.fillText(name,28,top+32,158);
    }
  }
  let publicTime,publicReduced;
  function update(seconds, reduced, gatesOnly=false) {
    if(!gatesOnly){publicTime=seconds;publicReduced=reduced;}
    displays.forEach((display, i) => {
      const { station, transform } = display;
      const { aperture, message } = platformStatus(seconds, station, reduced);
      if (display.aperture !== aperture) {
        let index = i * 8;
        for (const side of [-1, 1]) for (const [w, height, d, x, y, z, color] of specs) {
          part.position.set(x, y, display.door + side * (.272 + .57 * aperture + z));
          part.scale.set(w, height, d);
          part.updateMatrix();
          panels.setMatrixAt(index, part.matrix.premultiply(transform));
          if (display.aperture === undefined) panels.setColorAt(index, new THREE.Color(color));
          index++;
        }
        panels.instanceMatrix.needsUpdate = true;
        display.aperture = aperture;
      }
      if (gatesOnly || !ctx || display.message === message) return;
      ctx.textBaseline = 'middle';
      if(display.message===undefined)stationPlate(i*h,display.name);
      display.message = message;
      ctx.fillStyle = '#061b27';
      ctx.fillRect(193,i*h,127,h);
      ctx.fillStyle = '#ffda69';
      ctx.textAlign = 'center';
      const countdown = message.endsWith(' 秒');
      if(countdown){
        transitType(ctx,31,1);
        ctx.fillText(t(message),256,i*h+32,115);
      }else if(english){
        transitType(ctx,20,.5);
        t(message).split(' ').forEach((word,line)=>ctx.fillText(word,256,i*h+20+24*line,115));
      }else{
        transitType(ctx,27,1);
        ctx.fillText(message,256,i*h+32,115);
      }
      texture.needsUpdate = true;
    });
  }
  // Express passengers see the gates open with their coach. Leave the
  // shared departure boards and their canvas texture on the public clock.
  function paintAt(seconds,draw){
    if(publicTime==null || publicTime===seconds)return draw();
    try{update(seconds,publicReduced,true);return draw();}
    finally{update(publicTime,publicReduced,true);}
  }
  return { attach, update, paintAt };
}

export function addBusStops(parent, box) {
  let second=null;
  for (const [stop,[turn, distance, title]] of busStops.entries()) {
    const shelter = new THREE.Group();
    shelter.name = 'shuttle-stop-' + title;
    shelter.userData.transport = 'shuttle';
    shelter.position.copy(shuttleStep(turn, false, distance, -1.72));
    const dir = shuttleStep(turn, false, distance + 1, -1.72).sub(shelter.position);
    shelter.rotation.y = Math.atan2(-dir.z, dir.x) + Math.PI;
    for (const x of [-.57, .57]) box(shelter, .06, 1.69, .06, x, .775, -.23, '#22565a');
    box(shelter, 1.46, .07, .77, 0, 1.63, .018, '#237a7c');
    // Keep the roof clear below the sign so people can see it from the
    // pavement as well as the road without mirrored lettering.
    box(shelter, 1.41, .37, .085, 0, 1.85, .31, '#135057');
    box(shelter, 1.17, .085, .29, 0, .265, -.105, '#d39260');
    if(typeof document !== 'undefined'){
      const canvas=document.createElement('canvas');
      canvas.width=512;
      canvas.height=128;
      const ctx=canvas.getContext('2d',{alpha:false});
      if(ctx){
        const map=new THREE.CanvasTexture(canvas);
        map.colorSpace=THREE.SRGBColorSpace;
        const panels=[0,Math.PI].map(angle=>
          new THREE.PlaneGeometry(1.36,.34).translate(0,0,.047).rotateY(angle));
        const face=new THREE.Mesh(mergeGeometries(panels),
          new THREE.MeshBasicMaterial({map,toneMapped:false}));
        fitSignLight(face,title,'transit',1.36,[[0,0,.047,1],[0,0,-.047,-1]]);
        face.name='shuttle-departures-'+stop;
        face.position.set(0,1.85,.31);
        let last;
        face.onBeforeRender=(renderer,scene,camera)=>{
          if(second===last || (last!==undefined && !legibleBoard(renderer,camera,.34)))return;
          last=second;
          drawBusBoard(ctx,0,'B2',title,shuttleBoard(stop,second));
          map.needsUpdate=true;
        };
        shelter.add(face);
      }
    }
    parent.add(shelter);
  }
  return time=>{second=time==null?null:Math.floor(time);};
}

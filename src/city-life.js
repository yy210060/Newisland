import {venueHours,taipeiHour} from './venue-clock.js';
import { streetStalls } from './street-stalls.js';
import * as THREE from 'three';
import { groundById } from './islands.js';
import { groundHeight } from './okinawa.js';
import { placesById } from './places.js';
import { materialFor } from './materials.js';

export function shopOpening(ms, start, end) {
  const hour = taipeiHour(ms);
  return THREE.MathUtils.smoothstep(hour, start, start+.04) *
    (1-THREE.MathUtils.smoothstep(hour, end-.04, end));
}

function site(id) {
  const {island, local:[x,z], size:[w,d]} = placesById.get(id);
  const base = groundById.get(island);
  return {x:base.x+x,z:base.z+z,w,d,y:island==='okinawa' ? Math.max(1.63,groundHeight(x,z)+.05) : 1.63};
}

export function cityLife() {
  const group = new THREE.Group();
  group.name = 'street-trade';
  const box = new THREE.BoxGeometry(), round = new THREE.SphereGeometry(.5,16,10);
  const stamp = new THREE.Object3D(), color = new THREE.Color();
  function parts(parent, geometry, surface, pieces) {
    const mesh = new THREE.InstancedMesh(geometry,materialFor(surface),pieces.length);
    pieces.forEach(([x,y,z,w,h,d,tint],i)=>{
      stamp.position.set(x,y,z);
      stamp.scale.set(w,h,d);
      stamp.updateMatrix();
      mesh.setMatrixAt(i,stamp.matrix);
      mesh.setColorAt(i,color.set(tint));
    });
    parent.add(mesh);
    return mesh;
  }

  // Roll-up sun shades on display bays only. Leave the walk-in entrances clear.
  const shops = [];
  for (const id of ['makishi','souvenir-shop','market']) {
    const {x,y,z,w,d} = site(id);
    const market = id==='market';
    const shades = new THREE.Group();
    shades.position.set(x,market ? 3.06 : y+1.11,z);
    group.add(shades);
    const slats = [];
    for (const side of [-1,1]) {
      const count = market ? 3 : 2;
      for (let i=0;i<count;i++) {
        const cx = market ? (i-1)*w/3 : side*(i+1)*w*.16;
        if (id==='souvenir-shop' && side===-1) continue;
        const front = market ? side*d*.27 + (side>0 ? .52 : -.27) : d*.53+.08;
        for (let j=0;j<8;j++) {
          slats.push([cx,-.05-j*.097,front,market?1.57:w*.15,.093,.045,
            j===7?'#674437':market?'#bf8959':'#73928c']);
        }
      }
    }
    parts(shades,box,'timber',slats);
    shops.push({shades,hours:venueHours[id]});
  }

  // Six bronze-trimmed fabric screens below the 101 canopy. Attach only to
  // display bays, keeping both door jambs free for late and accessible visits.
  const tower=site('tower'),blinds=new THREE.Group(),fabric=[];
  blinds.name='tower-display-blinds';
  blinds.position.set(tower.x,2.88,tower.z+tower.d/2+.236);
  for(let i=0;i<6;i++){
    const x=tower.w*(-.16+.12*i),w=tower.w*.12-.092;
    fabric.push([x,-.577,0,w,1.154,.034,i%2?'#38605d':'#426b68'],
      [x,-1.154,.012,w,.042,.044,'#ca9d65'],
      [x,-.832,.021,w,.032,.012,'#edd4ac']);
  }
  parts(blinds,box,'linen',fabric);
  group.add(blinds);
  shops.push({shades:blinds,hours:venueHours.tower});
  const stall = site('market');
  const oven = new THREE.Group(), tray = new THREE.Group();
  oven.position.set(stall.x-stall.w/3,2.37,stall.z+stall.d*.27);
  group.add(oven);
  oven.add(tray);
  parts(oven,box,'metal',[
    [-.33,.21,-.04,.82,.42,.5,'#42545a'],[-.33,.19,.217,.71,.27,.025,'#33252a'],
    [-.33,.36,.25,.57,.036,.05,'#f2c087'],[.46,.075,.07,.5,.15,.46,'#9f5831']
  ]);
  parts(tray,box,'metal', [[-.33,.082,0,.67,.033,.26,'#bda281']]);
  parts(tray,round,'paint',[-.53,-.33,-.13].map(x=>[x,.174,0,.18,.15,.21,'#efa347']));
  parts(tray,box,'paint',[-.53,-.33,-.13].flatMap(x=>[-1,1].map(s=>[x+s*.03,.243,0,.011,.008,.083,'#ffe1a4'])));
  parts(oven,round,'paint',[-1,0,1].map(i=>[.46+i*.14,.16,.07,.15,.13,.18,'#fff1cb']));

  const vapor = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.22});
  vapor.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 plume;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplume = uv*2.-1.;');
    shader.fragmentShader = 'varying vec2 plume;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= pow(max(0.,1.-dot(plume,plume)),2.);');
  };
  const steam = new THREE.InstancedMesh(new THREE.PlaneGeometry(),vapor,10);
  steam.frustumCulled = false;
  oven.add(steam);
  const stalls=streetStalls(group,parts,box,shopOpening);
  return {group, update(ms,seconds,still,camera,target,zoom,wet=false,duty=seconds,season) {
    stalls(ms,wet,duty,still,season);
    for (const {shades,hours:[start,end]} of shops) {
      const open = shopOpening(ms,start,end);
      shades.scale.y = 1-.91*open;
    }
    const hot = shopOpening(ms,...venueHours.market);
    const close = zoom>2 && Math.hypot(target.x-oven.position.x,target.z-oven.position.z)<30;
    const cycle = still ? 1 : .5+.5*Math.sin(seconds*.58);
    tray.position.z = .055 + .30*hot*THREE.MathUtils.smoothstep(cycle,.28,.78);
    steam.visible = !still && close && hot>0;
    if (!steam.visible) return;
    vapor.opacity = hot*.25;
    stamp.quaternion.copy(camera.quaternion);
    for (let i=0;i<steam.count;i++) {
      const t = (seconds*.55+i*.31)%1, bun = i%2;
      const r = (.17+t*.31)*Math.sin(t*Math.PI)*(bun ? cycle : 1);
      stamp.position.set((bun?-.33:.46)+.085*Math.sin(i*3+t*6),.23+t*.69,bun?tray.position.z:.07);
      stamp.scale.set(r,r*1.38,1);
      stamp.updateMatrix();
      steam.setMatrixAt(i,stamp.matrix);
    }
    steam.instanceMatrix.needsUpdate = true;
  }};
}

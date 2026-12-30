import { districtWeather } from './district-weather.js';
import {windAngle} from './wind.js';
import * as THREE from 'three';
import { placesById } from './places.js';
import { groundById } from './islands.js';
import { campusFootprint,schoolShell } from './entrances.js';
import { levelFor, terraceBase } from './terraces.js';

// All street materials reuse the existing periodic mineral noise. Ground
// coordinates are in world space so the shade travels across district edges.
export const cloudDrift = { value: new THREE.Vector4() };
export const cloudShade = `
  if (!quietGround && cloudDrift.z + cloudDrift.w > .001 && contactStrength > .5) {
    // Follow the two cloud heights used by the sky. The high veil drifts
    // more slowly. Close up, the low layer rolls through it independently.
    vec2 islandPos = groundXZ + districtOrigin;
    float veil = texture2D(mineral, (islandPos - .66*cloudDrift.xy) / 108.).r;
    if (pavementDetails > .001) {
      float lowCloud = texture2D(mineral, (islandPos - 1.30*cloudDrift.xy) / 47.).r;
      veil = mix(veil, lowCloud, .39*pavementDetails);
    }
    float cover = smoothstep(.35, .64, veil);
    groundPaint *= 1. - cloudDrift.z * cover * vec3(1., .85, .62);
    float hollow = 1.-smoothstep(.04,.71,grade.x);
    groundPaint = mix(groundPaint, rainSky, cloudDrift.w * (.21 + .79 * cover) * hollow);
  }
`;

// The orthographic map looks down, so the horizon itself stays out of frame.
// Place this brief bow over open water north of the airport, fading both feet.
function seaBow() {
  const band = new THREE.RingGeometry(21,24,52,10,0,Math.PI);
  const points = band.attributes.position, colors = [], tint = new THREE.Color();
  for (let i=0; i<points.count; i++) {
    const x=points.getX(i), y=points.getY(i);
    const t=THREE.MathUtils.clamp((Math.hypot(x,y)-21)/3,0,1);
    const fade=THREE.MathUtils.smoothstep(Math.min(t,1-t),0,.22);
    tint.setHSL(.75*THREE.MathUtils.clamp((.90-t)/.80,0,1),.91,.58,THREE.SRGBColorSpace);
    colors.push(tint.r,tint.g,tint.b,fade*THREE.MathUtils.smoothstep(y,0,12));
  }
  band.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  const arc = new THREE.Mesh(band,new THREE.MeshBasicMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,vertexColors:true
  }));
  const airport = groundById.get('airport-island');
  arc.name = '雨後海虹';
  arc.position.set(airport.x+27,0,airport.z-24);
  arc.scale.y=.76;
  arc.rotation.x=-.23;
  arc.raycast=()=>{};
  return arc;
}

// The wave runs up quickly and drains back more slowly. Foam breaks into
// short fragments during the return instead of drawing a solid white rim.
export const swash = `
  float phase = time*.84 + .40*sin(dot(p,vec2(.64,.27)));
  float tide = sin(phase + .29*sin(phase));
  float front = .245 - .30*tideHeight - .069*tide*windForce + .016*sin(dot(p,vec2(2.,1.6)) - time);
  float gap = bedProfile.x - front + .014*sin(8.1*p.x+4.5*p.y-time);
  float breakUp = .68+.32*sin(p.x*6.1-time*1.2)*cos(p.y*4.05+time*.91);
  // Match the edge to the projected shelf. The backwash sits seaward of
  // the crest, breaking sooner over rocks and spreading on sandy shelves.
  float feather = .5*fwidth(gap);
  float foamEdge = (1.-smoothstep(.005,.054+feather,abs(gap))) * (.054/(.054+feather));
  float trailing = gap - mix(.095,.062,bedProfile.z) + .19*waves.z;
  float trace = (1.-smoothstep(.004,.049+feather,abs(trailing))) * smoothstep(-.28,.78,-cos(phase));
  float wash = (foamEdge + .48*trace) * smoothstep(-.56,.78,sin(1.19*p.x+.71*p.y+phase+2.*waves.z));
  vec3 spindrift = mix(vec3(.58,.77,.76),vec3(.74,.90,.85),sunlight);
  color = mix(color, spindrift,.40*wash*breakUp*closeWater*(1.-.94*dark));
`;

// Sample the drip line under the modelled canopies and fabric valances.
// Only the nearby wet district will send line segments to the renderer.
function eaves() {
  // The same glass awnings used by students sheltering from the rain.
  const campus=groundById.get('soochow'),[x,z,,depth]=campusFootprint;
  const rows=[-1,1].map(sign=>({x:campus.x+x+sign*3.51,z:campus.z+z+depth/2+.905,
    y:3.30+levelFor('campus'),width:3.26,floor:terraceBase+levelFor('campus')}));
  for (const id of ['school','hospital','office','market']) {
    const place = placesById.get(id), island = groundById.get(place.island);
    const [x,z,w,d] = id === 'school' ? schoolShell(place) : [...place.local,...place.size];
    const edge = (u,y,v,width) => rows.push({
      x:island.x+u, z:island.z+v, y:y+levelFor(id), width, floor:terraceBase+levelFor(id)
    });
    if (id === 'school') edge(x,3.96,z+d/2+1.20,w+.24);
    if (id === 'hospital') edge(x-.45,3.42,z+d*.47+.66,w*.70);
    if (id === 'office') edge(x,2.81,z+d*.55+.32,w+.44);
    if (id === 'market') for (const k of [-1,0,1]) {
      edge(x+k*w/3,3.21-Math.abs(k)*.16,z+d*.531,w/3-.09);
    }
  }
  return rows;
}

function drainLines(rows) {
  const count = 14;
  const points = new THREE.BufferAttribute(new Float32Array(rows.length*count*6),3);
  points.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute('position',points);
  const mesh = new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    color:'#d3eeff', transparent:true, opacity:.64, depthWrite:false
  }));
  mesh.name = '雨簷滴水';
  mesh.frustumCulled = mesh.visible = false;
  mesh.raycast = () => {};
  function update(time, focus,compact) {
    let n = 0;
    for (const row of rows) {
      if ((row.x-focus.x)**2 + (row.z-focus.z)**2 > 24**2) continue;
      for (let i=0; i<count; i+=compact?2:1) {
        const age = (time*(1.19 + .16*(i%3)) + i*.618) % 1;
        const x = row.x + row.width*((i+.5)/count - .5);
        const y = row.y - age*age*.69;
        points.setXYZ(n++,x,y,row.z);
        points.setXYZ(n++,x,y-.052-.17*age,row.z+.068*age);
      }
    }
    mesh.visible = n > 0;
    if (n) {
      geometry.setDrawRange(0,n);
      points.needsUpdate = true;
    }
  }
  return {mesh,update};
}

// The last beads hang on the folded gutter, lengthen and fall under gravity.
// Build a single small batch only after the first shower at street level.
function gutterBeads(group, rows) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),
    new THREE.MeshBasicMaterial({color:'#d9f2ff',transparent:true,opacity:.74,depthWrite:false}), 18);
  mesh.name='after-rain-eaves';
  mesh.raycast=()=>{};
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  const drop = new THREE.Object3D();
  return (time,target,compact,supply) => {
    let n = 0;
    if (supply > 0) {
      for (const row of rows) {
        const dist = (row.x-target.x)**2 + (row.z-target.z)**2;
        if (dist > 22**2) continue;
        const fade = 1 - THREE.MathUtils.smoothstep(dist,14**2,22**2);
        for (let i=0; i<6 && n<(compact?8:18); i+=compact?2:1) {
          const cycle = time*(.40+.067*(i%3)) + row.x*.35 + i*.618;
          const phase = cycle-Math.floor(cycle);
          const fall = Math.max(0,(phase-.64)/.36);
          const radius = .026 * fade * THREE.MathUtils.smoothstep(phase,0,.64)
            * THREE.MathUtils.smoothstep(supply, i*.13, i*.13+.29);
          if (radius < .003) continue;
          const y = row.y - .019 - (row.y-row.floor-.065)*fall*fall;
          drop.position.set(row.x+row.width*((i+.5)/6-.5),y,row.z+.069*fall);
          drop.scale.set(radius,radius*(1.41+1.01*fall),radius);
          drop.updateMatrix();
          mesh.setMatrixAt(n++,drop.matrix);
        }
      }
    }
    mesh.count=n;
    mesh.visible=n>0;
    if (n) mesh.instanceMatrix.needsUpdate=true;
  };
}

export function createWeatherLight(chance = Math.random, landmarks) {
  const rows = eaves(), drops = drainLines(rows), group = new THREE.Group();
  group.add(drops.mesh);
  const local = districtWeather(group,landmarks);
  const drift = cloudDrift.value;
  const wind = new THREE.Vector2();
  let lastFrame=0;
  let wet = false, raining = false, clearAt = -Infinity, bow;
  let beads, runoffStart=-Infinity, runoffDuration=36, previewing=false;
  return {
    group,
    // Called by updateSky, not for each rendered frame. The same air object
    // subsequently sets the fog, the light rig, the sky and the sea.
    sky(now,state,air,weather,preview=false) {
      const cover = THREE.MathUtils.clamp((weather?.cloud ?? 25) / 100,0,1);
      const azimuth = windAngle(weather);
      wind.set(Math.sin(azimuth),-Math.cos(azimuth)).multiplyScalar(.49+.025*(weather?.wind ?? 6));
      const sunrise = air.morning ? state.twilight * (1-air.dark*.6) : 0;
      const sunset = air.morning ? 0 : air.warmth;
      drift.z = air.wet ? 0 : .29 * Math.sin(Math.PI*cover) * (1-air.dark);
      drift.w = .215 * sunrise;
      air.fogRange -= 44*sunrise;
      air.horizon.lerp(new THREE.Color('#ffe2ba'),.39*sunrise);
      air.zenith.lerp(new THREE.Color('#734f9c'),.39*sunset);
      air.ambient.lerp(new THREE.Color('#ffbf9b'),.23*sunset);
      // Warm the western horizon first. After the sun sets keep a cool
      // upper sky while a thin band of rose light remains over the water.
      const afterglow = new THREE.Color('#ff9a53').lerp(new THREE.Color('#ee7794'),
        THREE.MathUtils.smoothstep(air.dark,.36,.78));
      air.horizon.lerp(afterglow,.43*sunset);
      raining = air.wet;
      previewing = preview;
      local.sky(now,air,weather);
      if (preview) {
        if (bow) bow.visible=false;
        return;
      }
      if (air.wet) {
        runoffStart=-Infinity;
        runoffDuration=36+54*THREE.MathUtils.smoothstep(air.rainRate??0,0,7);
      } else if (wet) runoffStart=lastFrame;
      if (air.wet || state.night || cover >= .82) clearAt = -Infinity;
      else if (wet && chance() < .46) {
        clearAt = now;
        if (!bow) {
          bow=seaBow();
          group.add(bow);
        }
      }
      wet = air.wet;
      if (bow) {
        const age = (now-clearAt)/60000;
        bow.visible = age>=0 && age<12;
        bow.material.opacity=.61 * (1-THREE.MathUtils.smoothstep(age,5,12)) * (1-cover*.64);
      }
    },
    frame(seconds,still,close,target,compact=false) {
      local.frame(seconds,still,close,target,compact);
      if (!still) {
        drift.x += (seconds-lastFrame)*wind.x;
        drift.y += (seconds-lastFrame)*wind.y;
      }
      lastFrame=seconds;
      if (raining && !still && close) drops.update(seconds,target,compact);
      else drops.mesh.visible = false;
      const supply = !previewing && !still && close ? 1-(seconds-runoffStart)/runoffDuration : 0;
      if (supply > 0) beads ??= gutterBeads(group, rows);
      beads?.(seconds,target,compact,supply);
    }
  };
}

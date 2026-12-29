import { districtWeather } from './district-weather.js';
import {windAngle} from './wind.js';
import * as THREE from 'three';
import { placesById } from './places.js';
import { groundById } from './islands.js';
import { campusFootprint,schoolShell } from './entrances.js';
import { levelFor } from './terraces.js';

// All street materials reuse the existing periodic mineral noise. Ground
// coordinates are in world space so the shade travels across district edges.
export const cloudDrift = { value: new THREE.Vector4() };
export const cloudShade = `
  if (cloudDrift.z + cloudDrift.w > .001 && contactStrength > .5) {
    float veil = texture2D(mineral,(groundXZ + districtOrigin - cloudDrift.xy) / 78.).r;
    float cover = smoothstep(.38, .66, veil);
    groundPaint *= 1. - cloudDrift.z * cover * vec3(1., .84, .65);
    groundPaint = mix(groundPaint, rainSky, cloudDrift.w * (.42 + .58 * cover));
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
  const rows=[-1,1].map(sign=>({x:campus.x+x+sign*3.51,z:campus.z+z+depth/2+.905,y:3.33,width:3.26}));
  for (const id of ['school','hospital','office','market']) {
    const place = placesById.get(id), island = groundById.get(place.island);
    const [x,z,w,d] = id === 'school' ? schoolShell(place) : [...place.local,...place.size];
    const edge = (u,y,v,width) => rows.push({
      x:island.x+u, z:island.z+v, y:y+levelFor(id), width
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

function drainLines() {
  const rows = eaves(), count = 14;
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

export function createWeatherLight(chance = Math.random, landmarks) {
  const drops = drainLines(), group = new THREE.Group();
  group.add(drops.mesh);
  const local = districtWeather(group,landmarks);
  const drift = cloudDrift.value;
  const wind = new THREE.Vector2();
  let lastFrame=0;
  let wet = false, raining = false, clearAt = -Infinity, bow;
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
      drift.z = air.wet ? 0 : .22 * Math.sin(Math.PI*cover) * (1-air.dark);
      drift.w = .135 * sunrise;
      air.fogRange -= 40*sunrise;
      air.horizon.lerp(new THREE.Color('#ffd6af'),.24*sunrise);
      air.zenith.lerp(new THREE.Color('#814a96'),.33*sunset);
      air.ambient.lerp(new THREE.Color('#ffbf9b'),.19*sunset);
      raining = air.wet;
      local.sky(now,air,weather);
      if (preview) {
        if (bow) bow.visible=false;
        return;
      }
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
        lastFrame=seconds;
      }
      if (raining && !still && close) drops.update(seconds,target,compact);
      else drops.mesh.visible = false;
    }
  };
}

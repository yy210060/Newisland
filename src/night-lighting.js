import * as THREE from 'three';
import { districtLamp } from './district-light.js';
import { memorialId } from './memorial.js';
import { venueHours, taipeiHour } from './venue-clock.js';

const lampMaterial = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
// Frame falloff and an off-centre reading light. The signed offset is
// static per window. Unmarked fixtures in the same draw call stay flat.
function paneLight(shader) {
  shader.vertexShader = 'attribute float paneLamp; varying vec3 paneLight; varying vec2 paneView;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      paneLight = vec3(uv-.5, paneLamp);
      paneView = vec2(0.);
      #ifdef USE_INSTANCING
        // Parallax at the back of a shallow window recess. Use the wide
        // horizontal axis of the actual pane, including rotated side walls.
        mat4 paneModel = modelViewMatrix * instanceMatrix;
        vec3 across = dot(paneModel[0].xyz,paneModel[0].xyz) > dot(paneModel[2].xyz,paneModel[2].xyz)
          ? paneModel[0].xyz : paneModel[2].xyz;
        vec3 paneEye = isOrthographic ? vec3(0.,0.,1.) : -paneModel[3].xyz;
        paneEye /= max(.001,length(paneEye));
        paneView = vec2(dot(paneEye,across)/max(.001,length(across)),
          dot(paneEye,paneModel[1].xyz)/max(.001,length(paneModel[1].xyz)));
      #endif
    `);
  shader.fragmentShader = 'varying vec3 paneLight; varying vec2 paneView;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    vec2 windowUV = paneLight.xy;
    float paneFootprint = length(fwidth(windowUV));
    float visiblePane = 1.-smoothstep(.12,.39,paneFootprint);
    if (paneLight.z > 0. && visiblePane>.01) {
      float frame = smoothstep(.27,.51,max(abs(windowUV.x),abs(windowUV.y)));
      vec2 roomUV = windowUV - .128 * paneView;
      vec2 glow = roomUV - vec2(paneLight.z-.5,.14);
      float light = 1.-smoothstep(.015,.18,dot(glow,glow));
      // Cloth at the frame, a cast shadow on the sill and a pendant set
      // further back. Blend the detail away before it can shimmer.
      float detailed = 1.-smoothstep(.032,.135,paneFootprint);
      float curtain = smoothstep(.21,.37,abs(windowUV.x+.035*paneView.x)+.073*windowUV.y);
      float shade = smoothstep(.023,.048,abs(glow.x)+.35*glow.y)
                  + smoothstep(.043,.075,abs(glow.y));
      float pendant = 1.-min(1.,shade);
      float sill = smoothstep(.19,.39,-roomUV.y);
      vec3 warm = vec3(.96,.91,.84) - .41*frame + vec3(.26,.31,.37)*light;
      warm *= 1.-detailed*(.22*curtain+.19*sill);
      warm += vec3(.33,.30,.24)*detailed*pendant;
      diffuseColor.rgb *= mix(vec3(1.),warm,visiblePane);
    }
  `);
}

const facadeMaterial = lampMaterial.clone();
facadeMaterial.onBeforeCompile = paneLight;
facadeMaterial.customProgramCacheKey = () => 'facade-window-2';
const lampShape = new THREE.BoxGeometry(1, 1, 1);

export function markNightLight(object) {
  object.userData.nightLight = true;
  object.visible = false;
  return object;
}

// A single GPU batch can carry all of a structure's lit surfaces.
export function nightBatch(lamps, geometry = lampShape) {
  const batch = markNightLight(new THREE.InstancedMesh(geometry, lampMaterial, lamps.length));
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  for (const [index, lamp] of lamps.entries()) {
    const { x, y, z, w, h, d, paint = '#ffe0a4', angle = 0, tilt = 0 } = lamp;
    transform.position.set(x, y, z);
    transform.rotation.set(tilt, angle, 0);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    batch.setMatrixAt(index, transform.matrix);
    batch.setColorAt(index, color.set(paint));
  }
  batch.computeBoundingSphere();
  return batch;
}

export function setNightLights(root, on) {
  root?.traverse(object => {
    if (!object.userData.nightLight) return;
    if (object.userData.nightIntensity != null) object.intensity = on ? object.userData.nightIntensity : 0;
    else object.visible = on;
  });
}

// Index facade panes once. Transit, safety signs and street lamps stay lit.
// Only occupied, awake rooms cast a silhouette. Shared lamp geometry must
// stay untouched so shop signs and streetlights never inherit this attribute.
function roomShadows(batch, clock) {
  const awake = new THREE.InstancedBufferAttribute(new Float32Array(batch.count),1);
  batch.geometry.setAttribute('awake', awake);
  const fades = new THREE.InstancedBufferAttribute(new Float32Array(batch.count*4),4);
  batch.geometry.setAttribute('roomFade', fades);
  batch.material = lampMaterial.clone();
  batch.material.customProgramCacheKey = () => 'evening-window-3';
  batch.material.onBeforeCompile = shader => {
    paneLight(shader);
    shader.uniforms.roomTime = clock;
    shader.vertexShader = 'attribute float awake; attribute vec4 roomFade; varying vec3 silhouette; varying float dimmer; uniform float roomTime;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        dimmer = 1.;
        if(roomFade.w > 0. && roomTime > 0.){
          float amount = smoothstep(roomFade.z,roomFade.w,roomTime);
          dimmer = mix(roomFade.x, roomFade.y, amount) / roomFade.y;
        }
        float phase = float(gl_InstanceID)*2.37 + roomTime*.49;
        silhouette = vec3(uv.x-.5-.59*sin(phase),uv.y-.44-.023*sin(phase*6.),awake);
      `);
    shader.fragmentShader = 'varying vec3 silhouette; varying float dimmer;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = silhouette.xy;
      float edge = min(length(p)-.114, length((p+vec2(0.,.40))*vec2(1.,.69))-.222);
      diffuseColor.rgb *= dimmer * (1. - silhouette.z*.62*(1.-smoothstep(-.025,.048,edge)));
    `);
  };
  return {awake, fades};
}

// The village grocer stays lit while the high street shutters in stages.
// These are only lighting cues. Opening hours and shifts remain independent.
const closingHours = { ...venueHours, campus:[7,21], office:[8,20], kokusai:[9,22] };
function windowLevel(group, pane, minute, hour) {
  const { seed, resident } = pane;
  if (group.shop) return .97;
  if (resident) {
    // Local fallback while the resident clock loads. All the panes and the
    // porch of one home use the same light switch.
    const bedtime = 21.5 + resident.delay * 1.42;
    const wake = 5.63 + resident.delay;
    return hour >= wake && hour < bedtime ? .89 : .018;
  }
  if (group.hours) {
    const [open, close] = group.hours;
    const cleanup = (seed % 53) / 60;
    if (hour < open - cleanup || hour >= close + cleanup) {
      // Leave a few security lights, never dim actual signs or path lamps.
      return seed % 8 === 0 ? .44 : .046;
    }
  }
  const period = 14 + seed % 29;
  const slot = Math.floor((minute + seed % period) / period);
  const phase = Math.sin(slot * 21.7 + seed) * 43758.5453;
  const occupancy = phase - Math.floor(phase);
  return occupancy < .19 ? .028 : .53 + occupancy * .47;
}

export function windowSchedule(root, residents = [], clock = {value:0}) {
  const addresses = new Map(residents.map((p,i) => [
    p.home + '/' + (p.floor * 5 + p.room), {id:p.id,delay:(i*17%41)*.039}
  ]));
  const groups = [];
  root.traverse(batch => {
    const panes = batch.userData.windowPanes;
    if (!panes?.length) return;
    // Small porch lamps share the apartment schedule without receiving
    // a second window silhouette.
    let district = batch.parent;
    while (district && !district.userData.area) district = district.parent;
    const area = district?.userData.area;
    if (area === memorialId) return;
    const venue = batch.parent.userData.exterior;
    const tint = districtLamp(area);
    const windows = new Set(panes);
    const paneLamp = new THREE.InstancedBufferAttribute(new Float32Array(batch.count),1);
    batch.geometry = batch.geometry.clone();
    batch.geometry.setAttribute('paneLamp',paneLamp);
    batch.material = facadeMaterial;
    const porch = batch.userData.units?.flatMap((unit,i)=>unit && !windows.has(i) ? [i] : []) ?? [];
    const lights = panes.concat(porch).map(i => {
      const original = new THREE.Color();
      batch.getColorAt(i, original);
      const seed = (Math.imul(groups.length + 13, 73856093) ^ Math.imul(i + 1, 19349663)) >>> 0;
      if (windows.has(i)) {
        paneLamp.setX(i, .27 + (seed % 47)*.01);
        original.lerp(tint,.24 + ((seed >>> 8) % 37)*.01);
      }
      const unit = batch.userData.units?.[i];
      const resident = unit && addresses.get(venue + '/' + unit);
      return { i, original, seed, resident, window:windows.has(i), previous: -1 };
    });
    groups.push({ batch, lights, hours: closingHours[venue], shop: venue === 'village-store',
      ...(lights.some(p => p.resident) ? roomShadows(batch,clock) : {}) });
  });
  const color = new THREE.Color();
  let lastMinute, lastExposure;
  return (minute, atHome, exposureMinute = minute) => {
    const hour = taipeiHour(exposureMinute * 60000);
    const unchanged = lastMinute === minute && lastExposure === exposureMinute;
    lastMinute = minute;
    lastExposure = exposureMinute;
    // Occupancy can change between two samples of the same minute. Share a
    // single reading across facades and porch lamps only for this update.
    const occupancy = new Map();
    for (const group of groups) {
      const { batch, lights, awake, fades } = group;
      // Only home windows need the half-second life update.
      if (unchanged && !awake) continue;
      let changed = false;
      for (const pane of lights) {
        let action;
        if (pane.resident && atHome) {
          const {id} = pane.resident;
          if (!occupancy.has(id)) occupancy.set(id, atHome(id));
          action = occupancy.get(id);
        }
        const level = pane.resident && atHome ? (action && action !== 'sleep' ? 1 : .018)
          : windowLevel(group, pane, minute, hour);
        if (pane.previous === level) continue;
        // The porch and both facades of one address share the same delay.
        // The renderer interpolates between the half-second occupancy samples.
        if (pane.resident && fades) {
          const start = clock.value + pane.resident.delay;
          if (clock.value > 0 && atHome) {
            fades.setXYZW(pane.i, pane.previous < 0 ? .018 : pane.previous, level, start, start + .86);
          } else fades.setXYZW(pane.i, 0, 0, 0, 0);
          fades.needsUpdate = true;
        }
        pane.previous = level;
        if (awake && pane.window) awake.setX(pane.i, action && action !== 'sleep' ? 1 : 0);
        batch.setColorAt(pane.i, color.copy(pane.original).multiplyScalar(level));
        changed = true;
      }
      if (changed) {
        batch.instanceColor.needsUpdate = true;
        if (awake) awake.needsUpdate = true;
      }
    }
  };
}

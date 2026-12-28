import * as THREE from 'three';

const lampMaterial = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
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
    if (object.userData.nightLight) object.visible = on;
  });
}

// Index facade panes once. Transit, safety signs and street lamps stay lit.
// Only occupied, awake rooms cast a silhouette. Shared lamp geometry must
// stay untouched so shop signs and streetlights never inherit this attribute.
function roomShadows(batch, clock) {
  batch.geometry = batch.geometry.clone();
  const awake = new THREE.InstancedBufferAttribute(new Float32Array(batch.count),1);
  batch.geometry.setAttribute('awake', awake);
  batch.material = lampMaterial.clone();
  batch.material.customProgramCacheKey = () => 'evening-window';
  batch.material.onBeforeCompile = shader => {
    shader.uniforms.roomTime = clock;
    shader.vertexShader = 'attribute float awake; varying vec3 silhouette; uniform float roomTime;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = float(gl_InstanceID)*2.37 + roomTime*.49;
        silhouette = vec3(uv.x-.5-.59*sin(phase),uv.y-.44-.023*sin(phase*6.),awake);
      `);
    shader.fragmentShader = 'varying vec3 silhouette;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = silhouette.xy;
      float edge = min(length(p)-.114, length((p+vec2(0.,.40))*vec2(1.,.69))-.222);
      diffuseColor.rgb *= 1. - silhouette.z*.62*(1.-smoothstep(-.025,.048,edge));
    `);
  };
  return awake;
}

export function windowSchedule(root, residents = [], clock = {value:0}) {
  const addresses = new Map(residents.map(p => [p.home + '/' + (p.floor * 5 + p.room), p.id]));
  const groups = [];
  root.traverse(batch => {
    const panes = batch.userData.windowPanes;
    if (!panes?.length) return;
    // Small porch lamps share the apartment schedule without receiving
    // a second window silhouette.
    const windows = new Set(panes);
    const porch = batch.userData.units?.flatMap((unit,i)=>unit && !windows.has(i) ? [i] : []) ?? [];
    const lights = panes.concat(porch).map(i => {
      const original = new THREE.Color();
      batch.getColorAt(i, original);
      const seed = (Math.imul(groups.length + 13, 73856093) ^ Math.imul(i + 1, 19349663)) >>> 0;
      const unit = batch.userData.units?.[i];
      const resident = unit && addresses.get(batch.parent.userData.exterior + '/' + unit);
      return { i, original, seed, resident, window:windows.has(i), previous: -1 };
    });
    groups.push({ batch, lights, awake: lights.some(p => p.resident) ? roomShadows(batch,clock) : null });
  });
  const color = new THREE.Color();
  return (minute, atHome) => {
    for (const { batch, lights, awake } of groups) {
      let changed = false;
      for (const pane of lights) {
        const period = 14 + pane.seed % 29;
        const slot = Math.floor((minute + pane.seed % period) / period);
        const phase = Math.sin(slot * 21.7 + pane.seed) * 43758.5453;
        const occupancy = phase - Math.floor(phase);
        const action = pane.resident && atHome?.(pane.resident);
        const level = pane.resident && atHome ? (action && action !== 'sleep' ? 1 : .018)
          : occupancy < .19 ? .028 : .53 + occupancy * .47;
        if (pane.previous === level) continue;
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

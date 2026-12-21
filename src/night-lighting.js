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
export function windowSchedule(root, residents = []) {
  const addresses = new Map(residents.map(p => [p.home + '/' + (p.floor * 5 + p.room), p.id]));
  const groups = [];
  root.traverse(batch => {
    const panes = batch.userData.windowPanes;
    if (!panes?.length) return;
    const lights = panes.map(i => {
      const original = new THREE.Color();
      batch.getColorAt(i, original);
      const seed = (Math.imul(groups.length + 13, 73856093) ^ Math.imul(i + 1, 19349663)) >>> 0;
      const unit = batch.userData.units?.[i];
      const resident = unit && addresses.get(batch.parent.userData.exterior + '/' + unit);
      return { i, original, seed, resident, previous: -1 };
    });
    groups.push({ batch, lights });
  });
  const color = new THREE.Color();
  return (minute, atHome) => {
    for (const { batch, lights } of groups) {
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
        batch.setColorAt(pane.i, color.copy(pane.original).multiplyScalar(level));
        changed = true;
      }
      if (changed) batch.instanceColor.needsUpdate = true;
    }
  };
}

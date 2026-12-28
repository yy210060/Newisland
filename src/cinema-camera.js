import { MathUtils, Vector3 } from 'three';
import { scenicViews } from './scenic-views.js';
import { northHill } from './north-hill-site.js';

const along = new Vector3();
const up = new Vector3(0, 1, 0);
const radians = Math.PI / 180;

// Absolute time, no accumulated drift or easing on entry. A paused shot is
// reproducible at any viewport size and the manual pan still works at t=0.
export function cameraShot(mode, seconds, aspect, vehicle, view, focus, yaw = 0, sky) {
  const eye = view.position;
  const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  const portrait = 1 - MathUtils.smoothstep(ratio, .52, 1.65);
  let fov, near;
  if (vehicle && (mode === 'train' || mode === 'bus')) {
    const bus = mode === 'bus';
    // B1 uses alternate driving ends. Follow the active cab even at a stop.
    const sign = bus && vehicle.userData.forward === false ? -1 : 1;
    vehicle.updateWorldMatrix(true, false);
    eye.set(0, bus ? .81 : .79, bus ? 1.74 * sign : 1.26).applyMatrix4(vehicle.matrixWorld);
    along.set(0, 0, sign).transformDirection(vehicle.matrixWorld);
    // Hold the horizon level through banked corners. Follow rail gradients,
    // keeping the focal plane close on steep descents and inside tunnels.
    const distance = bus ? 4.7 : 5.1;
    focus.copy(eye).addScaledVector(along, distance);
    focus.y = Math.max(.74, focus.y - .57);
    fov = 58 + portrait * 21;
    near = .045;
  } else if (scenicViews.has(mode)) {
    const site = scenicViews.get(mode);
    const { x, z } = site.island;
    eye.set(x + site.eye[0], site.eye[1], z + site.eye[2]);
    focus.set(x + site.target[0], site.target[1], z + site.target[2]);
    fov = MathUtils.lerp(site.fov, 78, portrait);
    near = .06;
  } else if (mode === 'yanbaru') {
    // A fixed eye point at the deck rail lets visitors turn without drifting
    // through the platform. It also stays still when animations are paused.
    eye.fromArray(northHill.eye);
    focus.fromArray(northHill.target);
    fov = 53 + 22 * portrait;
    near = .06;
  } else if (mode === 'street') {
    // Dolly parallel to the open campus forecourt, below the two pennants.
    const slide = Math.sin(seconds * .109 - .85);
    eye.set(1 + slide * 2.45, 2.88, 5.57 + .17 * Math.cos(seconds * .109));
    focus.set(1 + .34 * slide, 3.72, 1.2);
    fov = 63 + 19 * portrait;
    near = .08;
  } else if (mode === 'sunset') {
    // Track the visible sun (422 units from world origin). The camera is
    // offshore so the beach stays in the foreground even at the solstices.
    const bearing = sky?.x < -.55 ? Math.atan2(sky.z * 422 - 99, -sky.x * 422 - 5) : -.22;
    const drift = Math.sin(seconds * .082);
    const angle = bearing - (.22 - .135 * drift) * (.96 - .39 * portrait);
    const radius = 16 + 2.3 * Math.sin(seconds * .062);
    eye.set(-5 + radius * Math.cos(angle), 5.11 + .37 * drift, 99 - radius * Math.sin(angle));
    focus.set(-5, 2.12, 99);
    fov = 46 + 20 * portrait;
    near = .12;
  } else {
    // High elliptical orbit outside the memorial district and above the skyline.
    const angle = seconds * .035 + .36;
    eye.set(-8 + 65 * Math.sin(angle), 61 + 8 * Math.sin(angle * 2) + 12 * portrait, 12 + 76 * Math.cos(angle));
    focus.set(-8 + 6 * Math.sin(angle), 2.4, 12 + 12 * Math.cos(angle));
    fov = 48 + 27 * portrait;
    near = .42;
  }
  if (yaw) focus.sub(eye).applyAxisAngle(up, -MathUtils.clamp(yaw, -35, 35) * radians).add(eye);
  if (view.aspect !== ratio || view.fov !== fov || view.near !== near || view.far !== 950) {
    view.aspect = ratio;
    view.fov = fov;
    view.near = near;
    view.far = 950;
    view.updateProjectionMatrix();
  }
  view.up.copy(up);
  view.lookAt(focus);
  view.updateMatrixWorld();
}

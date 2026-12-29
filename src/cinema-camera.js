import {cityLenses,streetDetail} from './city-lenses.js';
import { MathUtils, Vector3 } from 'three';
import {groundById} from './islands.js';
import { scenicViews } from './scenic-views.js';
import { gateZ } from './entrances.js';
import { northHill } from './north-hill-site.js';

const along = new Vector3();
const up = new Vector3(0, 1, 0);
const radians = Math.PI / 180;

// Absolute time, no accumulated drift or easing on entry. A paused shot is
// reproducible at any viewport size and the manual pan still works at t=0.
export function cameraShot(mode, seconds, aspect, vehicle, view, focus, yaw = 0, sky, pitch = 0) {
  const eye = view.position;
  const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  const portrait = 1 - MathUtils.smoothstep(ratio, .52, 1.65);
  let fov, near;
  if (vehicle && mode === 'cable') {
    // Look through the same valley-side window on both legs, even at a stop.
    vehicle.updateWorldMatrix(true, false);
    eye.set(0,-.81,.18).applyMatrix4(vehicle.matrixWorld);
    const bank = scenicViews.get('shamao').island;
    const crossing=MathUtils.smoothstep(eye.x-bank.x,2,9.35);
    focus.set(bank.x+3.9-5.2*crossing, 6.16-.92*portrait+.40*crossing, bank.z+5.28);
    fov = 68+15*portrait;
    near = .048;
  } else if (vehicle && (mode === 'train' || mode === 'bus' || mode === 'forest')) {
    const bus = mode === 'bus', forest = mode === 'forest';
    // B1 uses alternate driving ends. Follow the active cab even at a stop.
    const sign = bus && vehicle.userData.forward === false ? -1 : 1;
    vehicle.updateWorldMatrix(true, false);
    eye.set(0, forest ? .84 : bus ? .81 : .79, forest ? .83 : bus ? 1.74 * sign : 1.26).applyMatrix4(vehicle.matrixWorld);
    along.set(0, 0, sign).transformDirection(vehicle.matrixWorld);
    // Hold the horizon level through banked corners. Follow rail gradients,
    // keeping the focal plane close on steep descents and inside tunnels.
    const distance = forest ? 3.5 : bus ? 4.7 : 5.1;
    focus.copy(eye).addScaledVector(along, distance);
    focus.y = Math.max(.74, focus.y - (forest ? .34 : .57));
    fov = forest ? 70 + portrait*14 : 58 + portrait * 21;
    near = .045;
  } else if(mode==='sunrise' || mode==='cloudbank'){
    const dawn=mode==='sunrise';
    const {island}=scenicViews.get(dawn?'tashan':'hehuan');
    if(dawn)eye.set(island.x-.6,14.91,island.z-11.57);
    else eye.set(island.x+1.59,10.09,island.z+7.26);
    // Face the actual rising/setting sun. Keep the same side of the ridge
    // when the visitor changes the hour or takes a night photograph.
    const side=dawn?1:-1;
    const dir=sky?.x*side>.42?sky:null;
    focus.set(eye.x+(dir?.x??side)*8,eye.y-1.26-portrait*.76,eye.z+(dir?.z??.25)*8);
    fov=54+22*portrait;
    near=.066;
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
  } else if (cityLenses.has(mode)) {
    fov = streetDetail(cityLenses.get(mode),ratio,eye,focus);
    near = .065;
  } else if (mode === 'street') {
    // Frame the arch as well as the entrance. Back up on narrow screens
    // so the outer characters remain in frame throughout the dolly.
    const {x,z} = groundById.get('soochow');
    const slide = Math.sin(seconds * .109 - .85);
    fov = 52 + 29 * portrait + 12 * (1 - MathUtils.smoothstep(ratio, .32, .44));
    const distance = MathUtils.clamp(4.1 / (ratio * Math.tan(fov * radians / 2)), 6.05, 11.4);
    // Once behind the waterfront walk, see over passing residents.
    const height = 3.18 + .72 * MathUtils.smoothstep(distance, 6.05, 7.3);
    eye.set(x + slide * 1.4, height, z + gateZ + distance + .17 * Math.cos(seconds * .109));
    focus.set(x, 3.72, z + 2.2);
    near = .08;
  } else if (mode === 'sunset') {
    // Track the visible sun (422 units from world origin). The camera is
    // offshore so the beach stays in the foreground even at the solstices.
    const {x,z}=groundById.get("beach-island");
    const bearing = sky?.x < -.55 ? Math.atan2(sky.z * 422 - z, -sky.x * 422 + x) : -.22;
    const drift = Math.sin(seconds * .082);
    const angle = bearing - (.22 - .135 * drift) * (.96 - .39 * portrait);
    const radius = 16 + 2.3 * Math.sin(seconds * .062);
    eye.set(x + radius * Math.cos(angle), 5.11 + .37 * drift, z - radius * Math.sin(angle));
    focus.set(x, 2.12, z);
    fov = 46 + 20 * portrait;
    near = .12;
  } else {
    // High elliptical orbit outside the memorial district and above the skyline.
    const angle = seconds * .035 + .36;
    eye.set(-8 + 76 * Math.sin(angle), 69 + 8 * Math.sin(angle * 2) + 12 * portrait, 12 + 88 * Math.cos(angle));
    focus.set(-8 + 6 * Math.sin(angle), 2.4, 12 + 12 * Math.cos(angle));
    fov = 48 + 27 * portrait;
    near = .42;
  }
  if (yaw || pitch) {
    focus.sub(eye).applyAxisAngle(up, -(yaw%360)*radians);
    if (pitch) {
      const horizontal=Math.hypot(focus.x,focus.z);
      const angle=MathUtils.clamp(Math.atan2(focus.y,horizontal)+pitch*radians,-1.42,1.42);
      const radius=focus.length();
      focus.multiplyScalar(radius*Math.cos(angle)/Math.max(1e-8,horizontal));
      focus.y=radius*Math.sin(angle);
    }
    focus.add(eye);
  }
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

import {lampView} from './lamp-view.js';
import {taipeiHour} from './venue-clock.js';
import {signProjector,signFitting,signLevel} from './sign-light.js';
import { lampSearch } from './lamp-search.js';
import * as THREE from 'three';
import { groundById, links, dailyLinks } from './islands.js';
import { elevation } from './terrain.js';
import { places } from './places.js';
import { terraces, terraceBase } from './terraces.js';
import { bridgePath } from './bridges.js';
import { markNightLight } from './night-lighting.js';
import { pathStuds } from './night-streets.js';

// One depth-tested batch. Keep a small core visible in the aerial view, with
// the softer halo taking over as the physical lantern fills the same pixels.
function lightHalos(sources) {
  const geometry = new THREE.PlaneGeometry(1,1);
  const material = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    toneMapped: false, uniforms: { screenHeight: { value: 800 } },
    vertexShader: `
      uniform float screenHeight;
      varying vec2 offset;
      varying vec3 tint;
      varying float farView;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix[3];
        float pixels = projectionMatrix[1][1] * screenHeight * .5;
        farView = 1. - smoothstep(3., 17., pixels);
        float diameter = max(1.16, 13. / pixels) * instanceMatrix[0][0];
        center.xy += position.xy * diameter;
        center.z += .09;
        gl_Position = projectionMatrix * center;
        tint = instanceColor;
        offset = position.xy * 2.;
      }`,
    fragmentShader: `
      varying vec2 offset;
      varying vec3 tint;
      varying float farView;
      void main() {
        float r2 = dot(offset,offset);
        float core = exp(-r2*36.);
        float aura = exp(-r2*5.) * (1.-smoothstep(.6,1.,r2));
        vec3 light = tint * (core * (.42 + farView*.62) + aura * (.29 + farView*.13));
        gl_FragColor = vec4(light,1.);
      }`
  });
  const halo = markNightLight(new THREE.InstancedMesh(geometry, material, sources.length));
  halo.name = 'aerial-lantern-glow';
  halo.frustumCulled = false;
  halo.raycast = () => {};
  const matrix = new THREE.Matrix4();
  sources.forEach(({x,y,z,tint,scale},i) => {
    halo.setMatrixAt(i,matrix.makeScale(scale,scale,scale).setPosition(x,y,z));
    halo.setColorAt(i,new THREE.Color(...tint));
  });
  halo.onBeforeRender = renderer => { material.uniforms.screenHeight.value = renderer.domElement.height; };
  return halo;
}

export function makeStreetLights(posts, railLights, landmarks, infrastructure, {steady=false}={}) {
  const group = new THREE.Group();
  const studs = [...groundById.values()].flatMap(island =>
    pathStuds(island, posts.filter(p => p.island === island.id)));
  const anchors = posts.map(({x,y,z,height}) => [x,y+.095,z,height<1 ? 1.6 : 2.28]);
  const entries=[];
  for (const place of places) {
    if(place.interior){
      const fitting=signFitting(place.name,place.model);
      const seed=.5+.5*Math.sin(place.local[0]*1.972+place.local[1]*8.31);
      // Small porches already have a lantern next to the entrance.
      // Reduce the fill under the eave so wet stone keeps its texture.
      const porch=place.model==='village-home';
      entries.push({i:anchors.length,fitting,seed,porch});
    }
    const island = groundById.get(place.island);
    const t = terraces[place.id];
    if (t) {
      // Light the real doorway. The former street-level pool would float
      // above the lower landing and wash out the safety stripes.
      anchors.push([island.x+t.x, terraceBase+t.rise+.02, island.z+t.door+.31, 1.32, true]);
      continue;
    }
    const [x, z] = place.local;
    const front = z + place.size[1] / 2 + .39;
    if (place.id !== 'yanbaru') anchors.push([island.x + x, Math.max(1.68, elevation(x, front, island) + .13), island.z + front, 2.2]);
  }
  for (const [from, to] of [...links, ...dailyLinks]) {
    const points = bridgePath(from, to);
    const raised = points.length === 4;
    const center = Math.floor(points.length/2);
    const middle = points[center].clone().lerp(points[points.length-1-center], .5);
    anchors.push([middle.x, middle.y + .025, middle.z, raised ? 2.15 : 1.22]);
  }

  const size = 64, bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.min(1, Math.hypot(x / (size - 1) * 2 - 1, y / (size - 1) * 2 - 1));
    bytes.set([255, 255, 255, 185 * (1 - r * r) ** 3], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(bytes, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const pools = markNightLight(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide
  }), anchors.length));
  // Flat additive decals need a single double-sided pass.
  pools.material.forceSinglePass=true;
  const wet = {value:0};
  pools.material.onBeforeCompile = shader => {
    shader.uniforms.film = wet;
    shader.fragmentShader = 'uniform float film;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (film>.001) {
        // The pool plane's V axis points north. Draw the short glint
        // towards the viewer from each actual lamp, fading near overhead.
        vec2 eye = vec2(viewMatrix[0][2],-viewMatrix[2][2]);
        float tilt = length(eye);
        eye /= max(.001,tilt);
        vec2 offset = vMapUv-.5;
        float along = dot(offset,eye);
        float across = dot(offset,vec2(-eye.y,eye.x));
        float lengthwise = (along-.118*tilt)/(.085+.165*tilt);
        float glint = exp(-across*across*255.-lengthwise*lengthwise);
        diffuseColor.a *= 1.+film*(.064+.59*glint*tilt);
      }
    `);
  };
  pools.raycast = () => {};
  const stamp = new THREE.Object3D();
  stamp.rotation.x = -Math.PI / 2;

  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.036, .064, 1, 8), new THREE.MeshStandardMaterial({ color: '#35505a' }), posts.length);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.179,.085,10), stems.material, posts.length);
  const tops = new THREE.InstancedMesh(new THREE.CylinderGeometry(.124,.10,.215,10),
    new THREE.MeshStandardMaterial({color:'#ffedbf', roughness:.35}), posts.length);
  const markers = markNightLight(new THREE.InstancedMesh(new THREE.CylinderGeometry(.083,.089,.039,8),
    new THREE.MeshBasicMaterial({color:'#ffc37e',toneMapped:false}), studs.length));
  const white = new THREE.Color('#ffd087'), soft = white.clone().multiplyScalar(.22);
  anchors.forEach(([x, y, z, size, landing], i) => {
    pools.setColorAt(i, landing ? soft : white);
    stamp.position.set(x, y, z);
    stamp.scale.set(size * 1.28, size * 1.28, 1);
    stamp.updateMatrix();
    pools.setMatrixAt(i, stamp.matrix);
  });
  stamp.rotation.x = 0;
  stamp.scale.setScalar(1);
  const sources = [];
  posts.forEach(({x,y,z,height}, i) => {
    stamp.position.set(x, y + height/2 - .06, z);
    stamp.scale.set(1,height+.02,1);
    stamp.updateMatrix();
    stems.setMatrixAt(i, stamp.matrix);
    stamp.scale.setScalar(1);
    stamp.position.y = y + height;
    stamp.updateMatrix();
    tops.setMatrixAt(i, stamp.matrix);
    stamp.position.y += .137;
    stamp.updateMatrix();
    caps.setMatrixAt(i, stamp.matrix);
    sources.push({ x, y:y+height+.16, z, scale:height<1 ? .72 : 1, tint:[1,.71,.31] });
  });
  studs.forEach(({x,y,z},i) => {
    stamp.position.set(x,y,z);
    stamp.updateMatrix();
    markers.setMatrixAt(i,stamp.matrix);
    sources.push({x,y,z,scale:.66,tint:[.88,.48,.16]});
  });
  for (const {x,y,z} of railLights) sources.push({x,y,z,scale:.79,tint:[.87,.82,.61]});
  group.add(pools,stems,caps,tops,markers,lightHalos(sources));
  const nearestLamps=lampSearch(anchors), empty=[];
  const lights = Array.from({ length: 4 }, () => {
    const light = new THREE.PointLight('#ffd8a1', 0, 10, 2);
    group.add(light);
    return light;
  });
  // Keep four dynamic street lights on the night lens. The fourth is a
  // cut-off luminaire, reused for a sign or the furthest active street post.
  const spot = new THREE.SpotLight('#ffd8a1',0,10,1.28,.74,2);
  spot.visible=false;
  if (landmarks) group.add(spot,spot.target);
  const {signs,project}=signProjector([landmarks,infrastructure].filter(Boolean),spot);
  const lightTint=new THREE.Color();
  let minute,dusk,focusKey;
  return {
    group,
    view:lampView([stems,caps,tops,markers]),
    signs(target,dark,now,close,inside){
      signs(target,dark,now,close,inside);
      const tick=Math.floor(now/60000);
      if(minute===tick && dusk===dark)return;
      minute=tick;
      dusk=dark;
      if(!dark)return;
      // These thin pools are visible from the aerial map, long before
      // a visitor is near enough to load an actual shop front.
      const hour=taipeiHour(now);
      for(const {i,fitting,seed,porch} of entries){
        const point=anchors[i];
        const level=signLevel(fitting,hour,dark,seed);
        point.fitting=fitting;
        point.level=level;
        point.porch=porch;
        pools.setColorAt(i,lightTint.copy(fitting.spill).multiplyScalar((point[4] ? .22 : porch ? .27 : .77)*level));
      }
      pools.instanceColor.needsUpdate=true;
    },
    wetness(amount) { wet.value = amount; },
    focus(target, night, close, mobile=false) {
      // Only a nearby night lens depends on the target and sign schedule.
      const fixedKey=(night?4:0)+(close?2:0)+(mobile?1:0);
      if(focusKey===fixedKey)return;
      focusKey=night && close ? undefined : fixedKey;
      tops.material.emissive.set(night ? 0xffc974 : 0x000000);
      const nearest = night && close ? nearestLamps(target) : empty;
      for (const [i, light] of lights.entries()) {
        // Reserve the same slots for both day and night at street level.
        // Aerial views need none of these, even on desktop.
        light.visible = steady ? close && (i<3 || !landmarks) : !mobile || (night && close);
        const point = nearest[i];
        const landing = point?.[4];
        light.intensity = point ? (landing ? 5.5 : 10) : 0;
        if(point?.fitting){
          light.color.copy(point.fitting.spill);
          light.intensity*=(.2+.58*point.level)*(point.porch ? .34 : 1);
        }else light.color.set('#ffd8a1');
        if (point) light.position.set(point[0], point[1] + 1.46, point[2]);
      }
      if(landmarks){
        const use=Boolean(night&&close);
        if(use)lights[3].visible=false;
        project(use,lights[3]);
        if(steady && close && !use){
          spot.visible=true;
          spot.intensity=0;
        }
      }
    }
  };
}

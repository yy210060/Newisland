import * as THREE from 'three';
import { markNightLight } from './night-lighting.js';
import { windAngle } from './wind.js';
import { seaLevel } from './ocean.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadCloseModel } from './close-models.js';

// Short reaches outside the transport routes, measured against the island shorelines.
import { planScale } from './islands.js';
const offshorePoint = ([x,z])=>[x*planScale,z*planScale];
export const marineReaches = [
  [[60, 92], [75, 100]], [[-70, -100], [-49, -101]],
  [[-109, 0], [-94, 7]], [[99, -2], [118, 10]]
].map(pair=>pair.map(offshorePoint));
export const windFarm = [[27, 86], [38, 91], [49, 98]].map(offshorePoint);
const waveSites = [
  [15, 87], [30, 99], [40, 83], [52, 89], [67, 77], [82, 70], [96, 25], [110, -4],
  [81, -36], [54, -96], [-13, -86], [-58, -105], [-92, -9], [-106, 6],
  [-97, 38], [-81, 73], [-55, 105]
].map(offshorePoint);

function noise(seed, index) {
  let n = Math.imul(seed ^ Math.imul(index + 1, 0x9e3779b1), 0x85ebca6b);
  n = Math.imul(n ^ n >>> 13, 0xc2b2ae35);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}

export function marinePassageAt(seconds, seed) {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const slot = Math.floor(seconds / 32);
  const start = 4 + noise(seed, slot * 11) * 6;
  const progress = (seconds % 32 - start) / 14;
  if (progress < 0 || progress >= 1) return null;
  const count = marineReaches.length;
  const reach = (Math.floor(noise(seed, 31) * count) + slot + Math.floor(slot / count)) % count;
  const [a, b] = marineReaches[reach];
  const order = noise(seed, slot * 11 + 2) < .5 ? 1 : -1;
  const t = order === 1 ? progress : 1 - progress;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const cross = (noise(seed, slot * 11 + 3) - .5) * 2.6 / Math.hypot(dx, dz);
  return {
    kind: slot % 2 === 0 ? 'dolphin' : 'whale', reach, progress,
    x: a[0] + dx * t + dz * cross, z: a[1] + dz * t - dx * cross,
    yaw: Math.atan2(dx * order, dz * order)
  };
}

const globe = new THREE.SphereGeometry(.5, 14, 10);
const column = new THREE.CylinderGeometry(.43, .60, 1, 12);
const material = color => new THREE.MeshStandardMaterial({ color, roughness: .78 });

function part(parent, geometry, paint, x, y, z, w, h, d, roll = 0) {
  const mesh = new THREE.Mesh(geometry, paint);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.rotation.z = roll;
  parent.add(mesh);
  return mesh;
}

function turbines(group) {
  const white = material('#dbe7e3'), gray = material('#789493'), safety = material('#d4ab54');
  return windFarm.map(([x, z], i) => {
    const base = new THREE.Group();
    base.name = 'offshore-turbine-' + (i + 1);
    base.position.set(x, seaLevel, z);
    part(base, column, gray, 0, .30, 0, 1.45, 1.64, 1.45);
    part(base, column, safety, 0, .69, 0, 1.22, .29, 1.22);
    part(base, column, white, 0, 4.47, 0, .86, 7.55, .86);
    const head = new THREE.Group();
    head.position.y = 8.23;
    part(head, globe, white, 0, 0, -.08, .98, .68, 1.83);
    const rotor = new THREE.Group();
    rotor.position.z = .91;
    part(rotor, globe, white, 0, 0, 0, .62, .62, .77);
    for (let blade = 0; blade < 3; blade++) {
      const arm = new THREE.Group();
      arm.rotation.z = Math.PI * 2 * blade / 3;
      part(arm, globe, white, .06, 1.65, -.06, .48, 3.27, .12, -.074);
      rotor.add(arm);
    }
    const lamp = markNightLight(new THREE.Mesh(new THREE.SphereGeometry(.145, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#e14e42', toneMapped: false })));
    lamp.position.set(0, .40, -.48);
    head.add(rotor, lamp);
    base.add(head);
    group.add(base);
    return { head, rotor };
  });
}

function waterCrests(group) {
  const uniforms = { time: { value: 0 }, night: { value: 0 }, force: { value: .9 } };
  const paint = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      uniform float time, force;
      varying vec2 pattern;
      varying float activity, height, crest;
      void main() {
        pattern=uv;
        float phase=fract(time*.13+sin(instanceMatrix[3].x*.23+instanceMatrix[3].z*.171)*2.1);
        activity=smoothstep(.03,.36,phase)*(1.-smoothstep(.66,.98,phase));
        float envelope=pow(max(0.,sin(uv.x*3.14159)),1.6);
        crest=.64+.14*sin(uv.x*5.+phase*2.);
        float width=uv.y<crest ? .31 : .12;
        height=exp(-pow((uv.y-crest)/width,2.))*envelope;
        vec3 p=vec3(position.x, -.045+height*activity*.42*force,
          position.y+.52*phase+.20*(1.-envelope)+sin(uv.x*6.28)*.055);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float night;
      varying vec2 pattern;
      varying float activity, height, crest;
      void main() {
        float taper=sin(pattern.x*3.14159);
        float edge=1.-smoothstep(.019,.095,abs(pattern.y-crest-.026*sin(pattern.x*56.)));
        float trail=(1.-smoothstep(.010,.034,abs(pattern.y-crest+.14+.028*sin(pattern.x*30.))))*.31;
        float streak=(.28+.72*smoothstep(-.24,.85,sin(pattern.x*35.+pattern.y*16.)));
        float foam=(edge+trail)*streak*smoothstep(.29,.69,height);
        vec3 blue=mix(vec3(.028,.14,.22),vec3(.025,.055,.10),night);
        vec3 white=mix(vec3(.68,.76,.65),vec3(.21,.32,.41),night);
        gl_FragColor=vec4(mix(blue,white,foam),activity*taper*max(.34*height,.64*foam));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 1, 22, 13), paint, waveSites.length);
  mesh.name = 'ukiyo-e-wave-crests';
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  group.add(mesh);
  const transform = new THREE.Object3D();
  return {
    uniforms,
    face(angle) {
      for (const [i, [x, z]] of waveSites.entries()) {
        transform.position.set(x, seaLevel + .02, z);
        transform.rotation.y = angle + Math.sin(i * 2.7) * .28;
        transform.scale.set(1.46 + (i % 4) * .31, 1, 1.21 + (i % 3) * .30);
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

function taperedBody(profile, top, bottom) {
  const positions = [], colors = [], indices = [];
  const detail = 16;
  const upper = new THREE.Color(top), lower = new THREE.Color(bottom), shade = new THREE.Color();
  for (const [r, [z, y, width, height]] of profile.entries()) {
    for (let i = 0; i < detail; i++) {
      const angle = i / detail * Math.PI * 2;
      const t = Math.sin(angle);
      positions.push(Math.cos(angle) * width, y + t * height, z);
      shade.copy(lower).lerp(upper, THREE.MathUtils.smoothstep(t, -.72, -.17));
      colors.push(shade.r, shade.g, shade.b);
      if (!r) continue;
      const a = (r - 1) * detail + i, b = (r - 1) * detail + (i + 1) % detail;
      indices.push(a, b, a + detail, b, b + detail, a + detail);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const whaleBody = taperedBody([
  [-2.27,-.21,.13,.10],[-1.74,-.19,.28,.25],[-1.06,-.14,.50,.40],
  [-.23,-.09,.69,.56],[.57,-.10,.76,.57],[1.24,-.14,.67,.44],
  [1.82,-.18,.50,.33],[2.13,-.21,.30,.22],[2.24,-.23,.001,.001]
], '#385266', '#96a9b1');
const dolphinBody = taperedBody([
  [-2.23,-.20,.12,.11],[-1.69,-.18,.24,.23],[-1.02,-.14,.42,.39],
  [-.15,-.13,.57,.46],[.64,-.12,.53,.47],[1.30,-.13,.41,.38],
  [1.65,-.16,.27,.25],[1.77,-.29,.19,.13],[2.18,-.33,.12,.08],[2.29,-.33,.001,.001]
], '#547a90', '#c1d0d1');
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42 });
const finSketch = new THREE.Shape().moveTo(-.45, 0)
  .quadraticCurveTo(.02, .22, .43, .79).quadraticCurveTo(.45, .47, .27, .18)
  .quadraticCurveTo(.32, .04, .44, 0).lineTo(-.45, 0);
const sweptFin = new THREE.ExtrudeGeometry(finSketch, {
  depth: .024, bevelEnabled: true, bevelSize: .019, bevelThickness: .019, bevelSegments: 1, curveSegments: 5
});
const eye = material('#263847');

function swimmer(whale) {
  const group = new THREE.Group(), flukes = new THREE.Group();
  const dark = material(whale ? '#3d5669' : '#638b9a');
  const pale = material(whale ? '#8ea6ae' : '#b7ceca');
  const size = whale ? 1 : .47;
  const body = (p, g, m, x, y, z, w, h, d, angle) =>
    part(p, g, m, x * size, y * size, z * size, w * size, h * size, d * size, angle);
  body(group, whale ? whaleBody : dolphinBody, skin, 0, 0, 0, 1, 1, 1);
  const dorsal = body(group, sweptFin, dark, 0, whale ? .34 : .25, -.64, .85, whale ? .45 : .89, 1);
  dorsal.rotation.y = Math.PI / 2;
  for (const side of [-1, 1]) {
    const fin = body(group, sweptFin, pale, side * (whale ? .60 : .46), -.37, .69, .71, whale ? 1.46 : .91, .97);
    fin.rotation.set(-Math.PI / 2, side * -.24, side * -Math.PI / 2);
    const tail = body(flukes, sweptFin, dark, side * .10, 0, .02, .74, whale ? 1.80 : 1.28, .97);
    tail.rotation.set(Math.PI / 2, 0, side * -Math.PI / 2);
    body(group, globe, eye, side * (whale ? .55 : .36), -.20, whale ? 1.53 : 1.45, .064, .060, .061);
  }
  flukes.position.set(0, -.22 * size, -2.12 * size);
  group.add(flukes);
  return { group, flukes };
}

// The opening 32-second slot is always a dolphin. Leave the first 20
// seconds to the islands, still prefetching at least 16 s before surfacing.
export const whaleDue=(time,reduced)=>!reduced&&time>=20;

function wildlife(group, invalidate, deferred) {
  const whale = swimmer(true), dolphins = [swimmer(false), swimmer(false), swimmer(false)];
  const whaleRoot = new THREE.Group();
  whaleRoot.name = 'surfacing-whale';
  whaleRoot.add(whale.group);
  const tailAxis = new THREE.Vector3(1, 0, 0);
  const tailAngle = new THREE.Quaternion();
  let whaleTail, tailRest, detailed = false;
  let request;
  const prepare=()=>request??=(typeof document === 'undefined' ? Promise.resolve() :
    loadCloseModel('atlas-whale').then(template => {
      if (!template) return;
      const model = clone(template);
      model.name = 'atlas-whale';
      whaleTail = model.getObjectByName('WhaleTail');
      if (whaleTail) tailRest = whaleTail.quaternion.clone();
      model.traverse(part => { part.raycast = () => {}; });
      whaleRoot.add(model);
      whale.group.visible = false;
      detailed = true;
      invalidate?.();
    }));
  const ready=deferred?Promise.resolve():prepare();
  dolphins.forEach((dolphin, i) => { dolphin.group.name = 'leaping-dolphin-' + (i + 1); });
  group.add(whaleRoot, ...dolphins.map(dolphin => dolphin.group));
  const foam = new THREE.MeshBasicMaterial({ color: '#a9d3d7', transparent: true, opacity: .36, depthWrite: false });
  const wake = new THREE.Mesh(new THREE.RingGeometry(.70, .81, 22), foam);
  wake.rotation.x = -Math.PI / 2;
  group.add(wake);
  const spout = new THREE.Group();
  const spray = new THREE.MeshBasicMaterial({ color: '#c8e2df', transparent: true, opacity: .57, depthWrite: false });
  for (let i = -2; i <= 2; i++) part(spout, globe, spray, i * .10, .40 - Math.abs(i) * .075, 0,
    .095, .46 - Math.abs(i) * .07, .085, i * -.20);
  group.add(spout);
  function update(event) {
    whaleRoot.visible = wake.visible = spout.visible = false;
    for (const dolphin of dolphins) dolphin.group.visible = false;
    if (!event) return;
    const { kind, x, z, yaw, progress } = event;
    if (kind === 'whale') {
      const lift = Math.sin(progress * Math.PI);
      whaleRoot.visible = true;
      const height = detailed ? 1.75 * lift - 1.39 : .72 * lift - .39;
      whaleRoot.position.set(x, seaLevel + height, z);
      whaleRoot.rotation.set(.27 * THREE.MathUtils.smoothstep(progress, .60, .88) - .07, yaw, 0, 'YXZ');
      const stroke = -.38 * THREE.MathUtils.smoothstep(progress, .60, .80) + .18 * Math.sin(progress * 19);
      whale.flukes.rotation.x = stroke;
      if (whaleTail) whaleTail.quaternion.copy(tailRest).multiply(tailAngle.setFromAxisAngle(tailAxis, stroke));
      wake.visible = true;
      wake.position.set(x - .8 * Math.sin(yaw), seaLevel + .013, z - .8 * Math.cos(yaw));
      wake.scale.set(1.08 + lift, .73 + lift, 1);
      foam.opacity = .31 * lift;
      spout.visible = progress > .24 && progress < .40;
      spout.position.set(x + .70 * Math.sin(yaw), seaLevel + (detailed ? height + 1.21 : .82), z + .70 * Math.cos(yaw));
      spout.scale.setScalar(.38 + .77 * Math.sin((progress - .24) / .16 * Math.PI));
      return;
    }
    const forward = Math.sin(yaw), along = Math.cos(yaw);
    for (const [i, dolphin] of dolphins.entries()) {
      const leap = (progress * 4.5 + i * .27) % 1;
      const arc = Math.max(0, Math.sin(Math.PI * (leap - .18) / .65)) *
        THREE.MathUtils.smoothstep(progress, 0, .10) * (1 - THREE.MathUtils.smoothstep(progress, .88, 1));
      dolphin.group.visible = arc > .10;
      dolphin.group.position.set(x - i * 1.42 * forward + (i - 1) * .8 * along,
        seaLevel - .19 + arc * (1.02 - i * .12), z - i * 1.42 * along - (i - 1) * .8 * forward);
      dolphin.group.rotation.set((leap - .48) * 1.38, yaw, .08 * (i - 1), 'YXZ');
      dolphin.flukes.rotation.x = Math.sin(leap * Math.PI * 2) * .5;
    }
  }
  return { update, ready, prepare };
}

export function makeMarineScenery(seed = Math.floor(Math.random() * 0x100000000), invalidate, deferred=false) {
  const group = new THREE.Group();
  const machines = turbines(group), crests = waterCrests(group), animals = wildlife(group, invalidate, deferred);
  let wind = 7;
  function weather(data) {
    wind = data?.wind ?? 7;
    const angle = windAngle(data);
    for (const { head } of machines) head.rotation.y = -angle;
    crests.face(Math.PI - angle);
    crests.uniforms.force.value = THREE.MathUtils.clamp(.75 + wind * .036, .72, 1.3);
  }
  weather();
  animals.update(null);
  group.traverse(object => { object.raycast = () => {}; });
  return {
    group, weather, ready: animals.ready,
    night(on) { crests.uniforms.night.value = Number(on); },
    update(time, reduced) {
      crests.uniforms.time.value = reduced ? 1.65 : time;
      for (const [i, { rotor }] of machines.entries()) rotor.rotation.z = i * .47 +
        (reduced ? 0 : time * THREE.MathUtils.clamp(wind * .13, 0, 1.8));
      if(deferred&&whaleDue(time,reduced)){deferred=false;animals.prepare();}
      animals.update(reduced ? null : marinePassageAt(time, seed));
    }
  };
}

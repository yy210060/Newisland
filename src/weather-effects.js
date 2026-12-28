import * as THREE from 'three';
import { random } from './terrain.js';
import {windAngle} from './wind.js';
import {shower} from './shower.js';
import { loadCloseModel } from './close-models.js';

export function createWeather(invalidate) {
  const group = new THREE.Group();
  const rng = random(127);
  const cloudGeometry = new THREE.SphereGeometry(1, 12, 8);
  const cloudMaterial = new THREE.MeshStandardMaterial({ color: '#dfe5dd', transparent: true, opacity: .58, depthWrite: false, roughness: 1 });
  const clouds = Array.from({ length: 16 }, (_, index) => {
    const cloud = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(cloudGeometry, cloudMaterial);
      mesh.position.set((i - 2) * 3.4, rng() * .85, rng() * 3);
      mesh.scale.set(2.5 + rng() * 2, .85 + rng() * 1.2, 2.1 + rng() * 1.3);
      cloud.add(mesh);
    }
    cloud.position.set(-78 + rng() * 156, 19 + (index % 2 ? 12 : 0) + rng() * 8, -80 + rng() * 160);
    cloud.userData = { x: cloud.position.x, z: cloud.position.z, index };
    group.add(cloud);
    return cloud;
  });
  const rain=shower(rng);
  group.add(rain.mesh);
  let data, last=0;
  const drift=new THREE.Vector2();
  function configure(next) {
    data = next;
    const azimuth = windAngle(data);
    const n = data ? Math.max(1, Math.round((data.cloud ?? 20) / 7)) : 4;
    clouds.forEach((cloud, i) => {
      cloud.visible = i < n;
      cloud.rotation.y = Math.PI - azimuth;
    });
    rain.configure(data);
  }
  const wrap = value => ((value + 116) % 232 + 232) % 232 - 116;
  function update(time) {
    const azimuth = windAngle(data);
    const wind = .49 + (data?.wind ?? 6) * .025;
    // Accumulate displacement, never multiply a new bearing by the whole
    // session length. Refreshing the forecast cannot teleport the clouds.
    const elapsed=time-last;
    last=time;
    if(time===0)drift.set(0,0);
    else {
      drift.x+=elapsed*wind*Math.sin(azimuth);
      drift.y-=elapsed*wind*Math.cos(azimuth);
    }
    // Keep world positions current even behind the close-view veil.
    for (const cloud of clouds) if (cloud.visible) {
      const distance = (cloud.userData.index % 2 ? .66 : 1.30);
      cloud.position.x = wrap(cloud.userData.x + distance * drift.x);
      cloud.position.z = wrap(cloud.userData.z + distance * drift.y);
    }
  }
  configure(null);
  update(0);
  const ready = typeof document === 'undefined' ? Promise.resolve() : loadCloseModel('atlas-cloud').then(template => {
    if (!template) return;
    template.traverse(part => {
      if (part.isMesh) part.material = cloudMaterial;
    });
    for (const [i, cloud] of clouds.entries()) {
      const model = template.clone(true);
      model.name = 'atlas-cloud';
      const width = 12 + i % 5 * 2.5;
      model.scale.set(width, width * (.63 + i % 3 * .12), width * 1.35);
      cloud.clear();
      cloud.add(model);
    }
    invalidate?.();
  });
  function precipitation(time,focus,zoom,still,lightRain=false){
    // At street scale, high clouds would cover most of a city block.
    // Retain their shadows while the camera descends through the layer.
    const veil=1-THREE.MathUtils.smoothstep(zoom,1.1,2.85);
    cloudMaterial.opacity=.47*veil;
    cloudMaterial.visible=veil>.002;
    rain.frame(time,focus,zoom,still,lightRain);
  }
  return { group, configure, update, ready, precipitation };
}

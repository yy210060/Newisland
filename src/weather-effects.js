import * as THREE from 'three';
import { random } from './terrain.js';
import { wetWeather } from './weather.js';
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
  const count = 530;
  const positions = new Float32Array(count * 6);
  const fall = Array.from({ length: count }, () => [rng() * 190 - 95, rng() * 37, rng() * 172 - 86]);
  const rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#b7d7d6', transparent: true, opacity: .36, depthWrite: false }));
  rain.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  rain.frustumCulled = false;
  group.add(rain);
  let data;
  function configure(next) {
    data = next;
    const azimuth = ((data?.windDirection ?? 253) + 180) * Math.PI / 180;
    const n = data ? Math.max(1, Math.round((data.cloud ?? 20) / 7)) : 4;
    clouds.forEach((cloud, i) => {
      cloud.visible = i < n;
      cloud.rotation.y = Math.PI - azimuth;
    });
    rain.visible = wetWeather(data);
  }
  function update(time) {
    const azimuth = ((data?.windDirection ?? 253) + 180) * Math.PI / 180;
    const wind = .49 + (data?.wind ?? 6) * .025;
    const wrap = value => ((value + 116) % 232 + 232) % 232 - 116;
    for (const cloud of clouds) if (cloud.visible) {
      const distance = time * wind * (cloud.userData.index % 2 ? .66 : 1.30);
      cloud.position.x = wrap(cloud.userData.x + distance * Math.sin(azimuth));
      cloud.position.z = wrap(cloud.userData.z - distance * Math.cos(azimuth));
    }
    if (!rain.visible) return;
    for (const [index, seed] of fall.entries()) {
      const y = ((seed[1] - time * 14) % 37 + 37) % 37;
      const x = seed[0] + (time * wind) % 30;
      const z = seed[2];
      positions.set([x, y, z, x - .13 - wind * .17, y + .9, z + .07], index * 6);
    }
    rain.geometry.attributes.position.needsUpdate = true;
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
  return { group, configure, update, ready };
}

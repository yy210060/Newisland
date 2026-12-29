import * as THREE from 'three';
import { harborWharf } from './harbor-wharf.js';
import { groundById } from './islands.js';
import { flowerBeds } from './pocket-details.js';
import { shore, elevation } from './terrain.js';
import { seaLevel } from './ocean.js';

const { smoothstep } = THREE.MathUtils;
const sides = [-1, 1];
const gardens = [...groundById.values()].flatMap((g) =>
  flowerBeds(g).map(([kind, x, z, s]) => ({
    x: g.x + x,
    z: g.z + z,
    y: elevation(x, z, g) + s * (kind === 'sunflowers' ? 1.54 : 1.29),
    seed: g.seed
  }))
);

// Limit shoals to small, seaward-facing arcs. Keep the ferry channel and memorial quiet.
const shoals = [
  ['soochow', 1.63],
  ['beach-island', 0.34],
  ['harbor-island', 0.54],
  ['environment', 0.27],
  ['learning-island', 2.68],
  ['leisure-island', 1.52],
  ['plaza', 2.98],
  ['mall-island', -0.36],
  ['red-tile-village', 1.72],
  ['housing-services-island', 0.55]
].map(([id, bearing]) => ({ g: groundById.get(id), bearing }));

function fishPosition(g, bearing, time, i, out) {
  const phase = time * 0.37 + g.seed;
  // Stagger two rows along the contour so they stay apart at turnarounds.
  const row = i < 3 ? 0 : 1;
  const offset = ((i % 3) - 1) * 0.65 + (row - 0.5) * 0.36;
  const angle = bearing + (Math.sin(phase) * 1.85 + offset) / g.radius;
  const r = shore(angle, g.radius, g.seed) * 1.11 + 0.53 + row * 0.57 + 0.35 * Math.cos(phase);
  return out.set(g.x + r * Math.cos(angle), seaLevel + 0.036, g.z + r * Math.sin(angle) * g.along);
}

// A single instance buffer per layer keeps the work independent of the island count.
function layer(group, name, capacity, water = false) {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.5, 10, 7),
    new THREE.MeshStandardMaterial({ roughness: 0.84, transparent: true, depthWrite: !water }),
    capacity
  );
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = water ? 2 : 4;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  const pose = new THREE.Object3D(),
    parent = new THREE.Object3D(),
    paint = new THREE.Color();
  return {
    start(alpha) {
      mesh.count = 0;
      mesh.visible = alpha > 0.01;
      mesh.material.opacity = alpha;
    },
    at(x, y, z, yaw, roll = 0) {
      parent.position.set(x, y, z);
      parent.rotation.set(0, yaw, roll, 'YXZ');
      parent.updateMatrix();
    },
    part(color, x, y, z, w, h, d, roll = 0, yaw = 0) {
      pose.position.set(x, y, z);
      pose.rotation.set(0, yaw, roll, 'YXZ');
      pose.scale.set(w, h, d);
      pose.updateMatrix();
      pose.matrix.premultiply(parent.matrix);
      mesh.setMatrixAt(mesh.count, pose.matrix);
      mesh.setColorAt(mesh.count++, paint.set(color));
    },
    finish() {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) return;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  };
}

function butterfly(part, color, flap) {
  part('#422e29', 0, 0, 0, 0.058, 0.056, 0.29);
  for (const q of sides) {
    for (const j of [0, 1]) {
      const w = j ? 0.245 : 0.34,
        z = j ? -0.072 : 0.092;
      const x = q * w * 0.49 * Math.cos(flap),
        y = w * 0.49 * Math.sin(flap);
      part('#332a42', x, y, z, w, 0.033, w * 0.72, q * flap);
      part(color, x, y, z, w * 0.79, 0.047, w * 0.55, q * flap);
    }
  }
}

function pollinators({ at, part }, bed, t) {
  const phase = t * 1.28 + bed.seed;
  const height = 0.23 + 0.17 * Math.sin(phase * 1.7);
  at(bed.x + 0.68 * Math.sin(phase), bed.y + height, bed.z + 0.35 * Math.sin(phase * 2), phase);
  butterfly(part, bed.seed % 2 ? '#56d5ff' : '#ff9a26', 0.62 + 0.59 * Math.sin(t * 13 + bed.seed));
  const buzz = t * 2.14 + bed.seed;
  at(bed.x + 0.51 * Math.cos(buzz), bed.y + 0.12 + 0.08 * Math.sin(buzz * 2), bed.z + 0.19 * Math.sin(buzz), -buzz);
  part('#452b20', 0, 0, 0, 0.12, 0.12, 0.223);
  for (const q of sides) {
    part('#ffbb19', 0, 0, q * 0.043, 0.129, 0.128, 0.049);
    part('#e0f5ff', q * 0.067, 0.061, -0.012, 0.12, 0.031, 0.12, q * (0.47 + 0.4 * Math.sin(19 * t)));
  }
}

function gull({ at, part }, post, t) {
  const g = groundById.get(post.island);
  const theta = Math.atan2(post.z - g.z, post.x - g.x);
  const age = (t + g.seed * 1.34) % 31;
  const progress = smoothstep(age, 5, 29);
  const turn = progress * 2 * Math.PI;
  const lift = smoothstep(age, 5, 8) * (1 - smoothstep(age, 26, 29));
  const angle = theta + turn,
    radius = 5.8;
  const x = post.x + radius * (Math.cos(theta) - Math.cos(angle));
  const z = post.z + radius * (Math.sin(theta) - Math.sin(angle));
  const y = post.y + post.height + 0.33 + lift * (5.7 + 0.42 * Math.sin(turn * 3));
  at(x, y, z, Math.PI - angle, 0.19 * lift);
  gullBody(part, t, lift);
}

function gullBody(part, t, lift, nod = 0) {
  part('#f6f5e9', 0, 0, 0, 0.29, 0.26, 0.61);
  part('#ffffff', 0, 0.138 + nod, 0.22, 0.226, 0.235, 0.241);
  part('#ef992a', 0, 0.119 + nod * 1.6, 0.37, 0.082, 0.072, 0.19);
  part('#cfdbe1', 0, 0.01, -0.32, 0.21, 0.067, 0.31);
  const flap = (0.29 + 0.55 * Math.sin(t * 6.5) * (0.5 + 0.5 * Math.cos(t * 1.4))) * lift;
  for (const side of sides) {
    part('#182933', side * 0.087, 0.162 + nod, 0.283, 0.041, 0.041, 0.041);
    if (lift < 0.8) part('#ed9b31', side * 0.06, -0.113, 0.018, 0.036, 0.114, 0.054);
    const span = 0.15 + 0.44 * lift;
    part(
      '#bdced7',
      side * (0.09 + span * 0.4 * Math.cos(flap)),
      0.04 + span * 0.4 * Math.sin(flap),
      -0.046,
      span,
      0.092,
      0.44 - 0.19 * lift,
      side * flap
    );
    const tip = flap - 0.43;
    part(
      '#394957',
      side * (0.09 + span * 0.81 * Math.cos(flap) + 0.12 * lift * Math.cos(tip)),
      0.04 + span * 0.81 * Math.sin(flap) + 0.12 * lift * Math.sin(tip),
      -0.185,
      0.065 + 0.37 * lift,
      0.062,
      0.26,
      side * tip,
      side * 0.52
    );
  }
}

export function createCoastalLife(posts) {
  const group = new THREE.Group();
  const wharf = harborWharf();
  const perches = ['environment', 'plaza', 'learning-island', 'leisure-island', 'okinawa', 'housing-services-island']
    .map((id) => posts.filter((p) => p.island === id).sort((a, b) => b.z - a.z)[0])
    .filter(Boolean);
  // Reserve one local cast. Its placement and foam are loaded with the
  // fishing marker, so the map need not import the walking controls.
  const insects = layer(group, 'garden-pollinators', gardens.length * 14 + 9);
  const birds = layer(group, 'coastal-gulls', perches.length * 12 + 12);
  const fish = layer(group, 'inshore-shoals', shoals.length * 6 * 4 + 30, true);
  const cast = { insects, birds, fish, gullBody, butterfly };
  const p = new THREE.Vector3(),
    next = new THREE.Vector3();
  return {
    group, harbor: wharf.group,
    update(t, target, zoom, night, rain, fishingShore) {
      wharf.update(t, target, zoom);
      const detail = smoothstep(zoom, 1.48, 2.65);
      group.visible = detail > 0 && !night;
      if (!group.visible) {
        fishingShore?.hide();
        return;
      }
      const near = (obj) => Math.hypot(target.x - obj.x, target.z - obj.z) < 39;
      insects.start(detail);
      birds.start(detail);
      fish.start(0.64 * detail);
      fishingShore?.draw(cast, t, rain);
      if (!rain) for (const garden of gardens) if (near(garden)) pollinators(insects, garden, t);
      for (const post of perches) if (near(post) && post.island !== fishingShore?.area) gull(birds, post, rain ? -groundById.get(post.island).seed * 1.34 : t);
      for (const { g, bearing } of shoals)
        if (near(g) && g.id !== fishingShore?.area)
          for (let i = 0; i < 6; i++) {
            fishPosition(g, bearing, t, i, p);
            fishPosition(g, bearing, t + 0.08, i, next);
            const swim = Math.sin(t * 6.1 + i);
            fish.at(p.x, p.y, p.z, Math.atan2(next.x - p.x, next.z - p.z) + swim * 0.063);
            fish.part(i % 3 ? '#124f59' : '#efb74d', 0, 0, 0, 0.145, 0.018, 0.478);
            fish.part('#94d3c0', 0, 0.003, 0.06, 0.036, 0.018, 0.266);
            for (const q of sides) fish.part('#20636f', q * 0.043 + swim * 0.045, 0, -0.246, 0.066, 0.014, 0.165, 0, -q * 0.6);
          }
      insects.finish();
      birds.finish();
      fish.finish();
    }
  };
}

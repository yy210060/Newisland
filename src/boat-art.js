import * as THREE from 'three';
import { reflectMaterial } from './art-light.js';
import { nightBatch } from './night-lighting.js';
import { seaLevel } from './ocean.js';

const hullStations = [
  [-1.30, .32, .24], [-1.15, .45, .12], [-.79, .53, .04], [-.26, .55, 0],
  [.35, .52, 0], [.83, .39, .05], [1.14, .23, .17], [1.38, .055, .28], [1.45, .011, .34]
];

function hull(paint, trail) {
  const positions = [], indices = [], span = 17;
  for (let row = 0; row < hullStations.length; row++) {
    const [z, width, rise] = hullStations[row];
    for (let i = 0; i < span; i++) {
      const angle = Math.PI * 2 * i / span;
      positions.push(Math.sin(angle) * width, .11 + rise * .29 + Math.max(-.25, Math.cos(angle) * .31), z);
      if (!row) continue;
      const a = (row - 1) * span + i, b = (row - 1) * span + (i + 1) % span;
      indices.push(a, b + span, b, a, a + span, b + span);
    }
  }
  for (let i = 1; i < span - 1; i++) {
    const end = (hullStations.length - 1) * span;
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: paint, roughness: .57, metalness: .055, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.x = trail;
  return mesh;
}

const sailMaterial = new THREE.MeshStandardMaterial({ color: '#e6d8b1', side: THREE.DoubleSide, roughness: .92 });
function sailCloth() {
  const p = [], ix = [];
  const columns = 7, rows = 10;
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= columns; col++) {
    const v = row / rows, u = col / columns;
    p.push(Math.sin(u * Math.PI) * Math.sin(v * Math.PI * .88) * .25,
      .41 + v * 1.36, .11 - u * (1.05 * (1 - v) + .045));
    if (row && col) {
      const a = (row - 1) * (columns + 1) + col - 1, c = a + columns + 1;
      ix.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setIndex(ix);
  geometry.computeVertexNormals();
  const cloth = new THREE.Mesh(geometry, sailMaterial);
  cloth.userData.initial = Float32Array.from(p);
  return cloth;
}

export function makeInshoreBoat(kind, box, beam) {
  const group = new THREE.Group();
  group.userData.transport = kind;
  group.rotation.order = 'YXZ';
  const duck = kind === 'duck', ferry = kind === 'ferry';
  const shell = hull(duck ? '#ebbb42' : ferry ? '#315e6e' : '#cdd8c8', duck ? 1.38 : 1);
  group.add(shell);
  const metal = '#b7bfb7', wood = '#ba9b6d';
  const lamps = [];
  const add = (w, h, d, x, y, z, paint) => box(group, w, h, d, x, y, z, paint);
  const rod = (a, b, width, paint) => beam(group, new THREE.Vector3(...a), new THREE.Vector3(...b), width, paint);
  const oval = (x, y, z, w, h, d, paint) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.5, 20, 14), new THREE.MeshStandardMaterial({ color: paint, roughness: .62 }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    group.add(mesh);
  };
  if (duck) {
    oval(0, .60, .65, .73, 1.12, .72, '#eec14b');
    oval(0, 1.19, .86, .81, .78, .86, '#f4cb56');
    oval(0, 1.08, 1.235, .62, .19, .51, '#d38039');
    oval(0, 1.025, 1.225, .56, .08, .48, '#be6734');
    for (const s of [-1, 1]) {
      oval(s * .31, 1.33, 1.024, .088, .115, .09, '#2f3533');
      oval(s * .322, 1.365, 1.056, .024, .024, .023, '#eae6cf');
      oval(s * .65, .32, -.46, .27, .27, 1.26, '#ddab38');
      for (const z of [-.45, -.80]) {
        add(.34, .105, .25, s * .24, .451, z, '#bc864d');
        add(.34, .21, .050, s * .24, .544, z - .108, '#ae774c');
      }
    }
    add(1.00, .076, 1.19, 0, .367, -.45, '#9e8662');
    for (let i = 0; i < 6; i++) add(.91, .021, .045, 0, .418, -1.02 + i * .181, '#b8a17a');
    add(.45, .06, .20, 0, .305, -1.28, '#b3a189');
  } else if (ferry) {
    add(.93, .074, 2.27, 0, .421, -.05, '#ccb78e');
    add(.82, .605, 1.46, 0, .744, -.15, '#eee1c7');
    add(.89, .12, 1.61, 0, 1.105, -.10, '#6c908c');
    add(.64, .27, .56, 0, .945, .64, '#f1e7d5');
    const glass = reflectMaterial(new THREE.MeshStandardMaterial({ color: '#4a727d', roughness: .23 }), .87);
    add(.56, .154, .025, 0, .992, .933, '#497483').material = glass;
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = side * .421, z = -.65 + i * .332;
      add(.025, .30, .265, x, .848, z, '#5a797c').material = glass;
      add(.031, .058, .27, x, .674, z, '#b4ae9a');
      lamps.push({ x: x + side * .015, y: .85, z, w: .015, h: .24, d: .22, paint: '#ffd9a6' });
    }
    for (const side of [-1, 1]) {
      add(.075, .094, 1.84, side * .48, .33, -.16, '#344947');
      for (const z of [-.84, .62]) add(.065, .19, .07, side * .45, .51, z, metal);
    }
    add(.082, .34, .07, 0, 1.26, .36, metal);
    add(.31, .052, .063, 0, 1.43, .36, '#dcd5c1');
  } else {
    add(.80, .077, 1.93, 0, .406, -.04, wood);
    add(.53, .10, .78, 0, .45, -.27, '#787765');
    rod([0,.43,.12],[0,1.82,.10],.038, metal);
    rod([0,.47,.11],[0,.47,-.98],.041, metal);
    rod([-.49,.42,-.32],[0,1.69,.10],.012, '#b9afa0');
    rod([.49,.42,-.32],[0,1.69,.10],.012, '#b9afa0');
    rod([0,.42,1.12],[0,1.69,.10],.012, '#b9afa0');
    add(.06,.26,.19,0,.23,-1.28,'#5d6b61');
    const cloth = sailCloth();
    group.add(cloth);
    group.userData.cloth = cloth;
  }
  for (const [x, paint] of [[-.31, '#ec7667'], [.31, '#77c8a3']]) {
    if (!duck) lamps.push({ x, y: .53, z: .92, w: .057, h: .050, d: .061, paint });
  }
  lamps.push({ x: 0, y: .47, z: -1.25, w: .067, h: .058, d: .051, paint: '#ffe1a8' });
  group.add(nightBatch(lamps));
  return group;
}

export function makeInshoreWake() {
  const line = [];
  for (let i = 0; i < 12; i++) for (const side of [-1, 1]) {
    const t = i / 12, x = side * (.18 + t * .78), z = -1.18 - t * 2.5;
    line.push(x, 0, z, x + side * (.23 + t * .28), 0, z - .26);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  const wake = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: '#bdedf0', opacity: .63, transparent: true, depthWrite: false
  }));
  wake.raycast = () => {};
  return wake;
}

export function poseInshoreBoat(boat, wake, time, travelling, reduced) {
  const phase = time * 2.2 + (boat.userData.transport === 'duck' ? .6 : 0);
  boat.rotation.x = reduced ? 0 : Math.sin(phase) * (travelling ? .022 : .012);
  boat.rotation.z = reduced ? 0 : Math.sin(phase * .59 + .3) * (travelling ? .037 : .012);
  boat.position.y += reduced ? 0 : Math.sin(phase * .81) * .031;
  const cloth = boat.userData.cloth;
  if (cloth && !reduced) {
    const positions = cloth.geometry.attributes.position;
    const normal = cloth.userData.initial;
    for (let i = 0; i < positions.count; i++) {
      positions.setX(i, normal[i * 3] * (1 + Math.sin(phase + normal[i * 3 + 1] * 2.1) * .13));
    }
    positions.needsUpdate = true;
  }
  wake.visible = travelling && !reduced;
  if (wake.visible) {
    wake.position.copy(boat.position).y = seaLevel + .031;
    wake.rotation.y = boat.rotation.y;
    wake.material.opacity = .42 + .14 * Math.sin(phase);
  }
}

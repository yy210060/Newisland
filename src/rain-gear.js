import { BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, Quaternion, MeshStandardMaterial, Vector3 } from 'three';

// A shared eight-panel canopy. Origin is the grip, with the shaft outside
// the character's cheek and a short offset at the crown for head coverage.
function canopy() {
  const xyz = [], colors = [];
  function paint(vertices, color) {
    const c = new Color(color);
    for (const p of vertices) {
      xyz.push(p.x, p.y, p.z);
      colors.push(c.r, c.g, c.b);
    }
  }
  const up = new Vector3(0, 1, 0);
  function rod(a, b, radius, color) {
    const axis = b.clone().sub(a);
    const g = new CylinderGeometry(radius, radius, axis.length(), 8).toNonIndexed();
    const mid = a.clone().lerp(b, .5);
    const rotation = new Quaternion().setFromUnitVectors(up, axis.normalize());
    g.applyQuaternion(rotation).translate(mid.x, mid.y, mid.z);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) paint([new Vector3().fromBufferAttribute(pos, i)], color);
    g.dispose();
  }
  function point(i, r) {
    const angle = i * Math.PI / 16;
    return new Vector3(-.17 + .535 * r * Math.cos(angle),
      .815 - .17 * r * r + .018 * r * Math.cos(i * Math.PI / 2), -.115 + .535 * r * Math.sin(angle));
  }
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 4; j++) {
      const a = point(i, j / 4), b = point(i + 1, j / 4);
      const c = point(i, (j + 1) / 4), d = point(i + 1, (j + 1) / 4);
      const color = Math.floor(i / 4) % 2 ? '#f5ad39' : '#ffcf66';
      paint([a, d, c], color);
      if (j) paint([a, b, d], color);
    }
  }
  const hinge = new Vector3(.081, .695, .08), crown = point(0, 0);
  const shoulder = new Vector3(.081, .145, .08);
  rod(new Vector3(), shoulder, .011, '#394257');
  rod(shoulder, hinge, .011, '#394257');
  rod(hinge, crown, .011, '#394257');
  rod(crown, crown.clone().addScaledVector(up, .041), .018, '#77472c');
  rod(new Vector3(0, -.1, 0), new Vector3(0, .037, 0), .022, '#945626');
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createUmbrellas(group) {
  let geometry, material;
  const items = new Map();
  return (index, hand, angle, scale, roll=0) => {
    let item = items.get(index);
    if (!hand) {
      if (item) item.visible = false;
      return;
    }
    if (!item) {
      geometry ??= canopy();
      material ??= new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .76 });
      item = new Mesh(geometry, material);
      item.name = 'umbrella-' + index;
      items.set(index, item);
      group.add(item);
    }
    item.visible = true;
    item.position.copy(hand);
    item.rotation.set(0,angle,roll,'YXZ');
    item.scale.setScalar(scale);
  };
}

import { ACESFilmicToneMapping, Box3, Color, DirectionalLight, HemisphereLight, OrthographicCamera,
  Scene, Vector3, WebGLRenderer } from 'three';
import { loadCloseModel } from './close-models.js';
import { buildCozyPerson, disposeCozyPerson } from './cozy-people.js';
import { cozyLook } from './cozy-looks.js';
import { residentAppearance } from './resident-appearance.js';
import { buildGuestResident } from './guest-residents.js';
import { guestResident } from './guest-resident-looks.js';
import { mountWheelchair, poseCozyWheelchair, wheelchairModel } from './wheelchair-art.js';

let stage;

function makeStage() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setSize(180, 206, false);
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  scene.background = new Color('#e7ece0');
  const key = new DirectionalLight('#fff1d9', 2.4);
  key.position.set(3, 6, 5);
  scene.add(key, new HemisphereLight('#f3f7fb', '#b39381', 1.75));
  return { renderer, scene, camera: new OrthographicCamera(-1, 1, 1, -1, .01, 30) };
}

export async function cozyOutfitImage(person, outfit) {
  const guest = guestResident(person);
  const [template, chair] = await Promise.all([
    loadCloseModel(guest?.model ?? 'cozy-wardrobe'), person.usesWheelchair ? loadCloseModel(wheelchairModel) : null
  ]);
  if (!template) return null;
  stage ??= makeStage();
  const { renderer, scene, camera } = stage;
  const appearance = residentAppearance(person, outfit);
  const rig = guest ? buildGuestResident(template, person) :
    buildCozyPerson(template, person, cozyLook(person, appearance.index), appearance);
  if (!rig) return null;
  scene.add(rig.model);
  try {
    if (guest) {
      rig.pose(new Vector3(), { angle: 0, phase: 0, motion: 0 }, 1, appearance.shirt, 'walk');
    } else if (mountWheelchair(rig, chair)) {
      rig.model.scale.setScalar(rig.scale);
      poseCozyWheelchair(rig, rig.scale, { chairDistance: 0 });
    } else {
      const seated = person.usesWheelchair;
      if (seated) rig.hips.position.y -= .083;
      for (const [i, arm] of rig.arms.entries()) {
        const shoulder = rig.shoulder[i];
        arm.solve(shoulder.x + (i ? -.023 : .023), shoulder.y - rig.armLengths[i] * (seated ? .65 : .92) - (seated ? .083 : 0), seated ? .12 : .04);
        if (seated) {
          const { x, y, z } = rig.legs[i].foot;
          rig.legs[i].solve(x, y + .096, z + .145, 0);
        }
      }
    }
    rig.model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(rig.model, true);
    const center = box.getCenter(new Vector3());
    const half = Math.max((box.max.y - box.min.y) * .57, (box.max.x - box.min.x) * .62);
    Object.assign(camera, { left: -half * 180 / 206, right: half * 180 / 206, top: half, bottom: -half });
    camera.position.copy(center).add(new Vector3(2.4, 1.3, 6.3));
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL();
  } finally {
    disposeCozyPerson(rig);
  }
}

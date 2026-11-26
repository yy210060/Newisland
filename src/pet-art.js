import { Color, MathUtils } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadCloseModel } from './close-models.js';
import { petAppearance } from './pet-appearance.js';
import { quadrupedStep } from './walking-animation.js';

function bendLeg({ hip, knee, paw, thigh, shin, upperAtRest, lowerAtRest, restDrop, restReach },
  { lift, swing }, bounce, index) {
  const reach = restReach + swing;
  const drop = Math.max(.1, restDrop + bounce - lift);
  const distance = Math.min(Math.hypot(drop, reach), (thigh + shin) * .999);
  const direction = Math.atan2(reach, drop);
  const sign = index < 2 ? -1 : 1;
  const bend = (a, b) => Math.acos(MathUtils.clamp((a * a + distance * distance - b * b) / (2 * a * distance), -1, 1));
  hip.rotation.x = MathUtils.clamp(upperAtRest - direction - sign * bend(thigh, shin), -.84, .84);
  knee.rotation.x = lowerAtRest - direction + sign * bend(shin, thigh) - hip.rotation.x;
  paw.rotation.set(-hip.rotation.x - knee.rotation.x, 0, 0);
}

export function makePetArt(group, animals, invalidate) {
  const loaded = new Map();
  const pending = new Set();
  const rigs = new Map();
  const appearances = new Map(animals.map(pet => [pet.id, petAppearance(pet)]));

  function prepare(name) {
    if (pending.has(name) || typeof document === 'undefined') return;
    pending.add(name);
    void loadCloseModel(name).then(model => {
      if (!model) return;
      loaded.set(name, model);
      invalidate?.();
    });
  }

  function create(pet, template) {
    const model = clone(template);
    model.name = 'detailed-' + pet.id;
    model.userData.animal = pet;
    model.traverse(part => {
      if (!part.isSkinnedMesh) return;
      part.receiveShadow = true;
      // The bounds baked into the GLB describe the standing pose.
      part.boundingSphere = null;
      part.computeBoundingSphere();
      part.boundingSphere.radius *= 1.32;
      if (pet.kind === 'dog' && part.material.name === 'pigmented-coat') {
        part.material = part.material.clone();
        part.material.color.lerp(new Color(pet.color), .37);
      }
    });
    const bone = name => model.getObjectByName(name);
    const chain = (name, count) => Array.from({ length: count }, (_, i) => bone(name + i));
    const pair = name => ['l', 'r'].map(side => bone(name + side));
    const legs = chain('leg_', 4).map((hip, i) => {
      const knee = bone('knee_' + i), paw = bone('paw_' + i);
      return {
        hip, knee, paw,
        thigh: Math.hypot(knee.position.y, knee.position.z),
        shin: Math.hypot(paw.position.y, paw.position.z),
        upperAtRest: Math.atan2(knee.position.z, -knee.position.y),
        lowerAtRest: Math.atan2(paw.position.z, -paw.position.y),
        restDrop: -knee.position.y - paw.position.y, restReach: knee.position.z + paw.position.z
      };
    });
    const body = bone('body');
    const rig = { model, legs, body, height: body.position.y, head: bone('head'),
      tail: chain('tail_', 3), ears: pair('ear_'), eyes: pair('blink_') };
    rigs.set(pet.id, rig);
    group.add(model);
    return rig;
  }

  return {
    show(target, near, positions) {
      let changed = false;
      for (const pet of animals) {
        const visible = near && positions.get(pet.id).distanceToSquared(target) < 121;
        let rig = rigs.get(pet.id);
        if (visible && !rig) {
          const name = appearances.get(pet.id).model;
          const template = loaded.get(name);
          if (template) {
            rig = create(pet, template);
            changed = true;
          } else prepare(name);
        }
        if (rig && rig.model.visible !== visible) {
          rig.model.visible = visible;
          changed = true;
        }
      }
      return changed;
    },
    pose(pet, point, gait, size, seconds, index) {
      const rig = rigs.get(pet.id);
      if (!rig?.model.visible) return false;
      rig.model.position.copy(point);
      rig.model.scale.setScalar(size);
      rig.model.rotation.y = gait.angle;
      const dog = pet.kind === 'dog';
      const rest = 1 - gait.motion;
      const breathing = Math.sin(seconds * 3.2 + index * .7) * .0025 * rest;
      const bounce = (Math.sin(gait.phase * 2) * .004 - (dog ? .026 : .023)) * gait.motion + breathing;
      rig.body.position.y = rig.height + bounce;
      rig.body.rotation.z = Math.sin(gait.phase) * .014 * gait.motion;
      rig.head.rotation.x = Math.sin(gait.phase + .7) * .038 * gait.motion + breathing * 4;
      rig.head.rotation.y = Math.sin(seconds * 1.1 + index) * (.065 + rest * .11);
      const blinkPhase = (seconds + index * 1.37) % (4.8 + (index % 3) * .73);
      const blink = blinkPhase < .17 && seconds > .2 ? Math.sin(Math.PI * blinkPhase / .17) ** 2 : 0;
      for (const eye of rig.eyes) eye.scale.y = 1 - blink * .94;
      for (const [side, ear] of rig.ears.entries()) {
        ear.rotation.z = Math.sin(seconds * 2.3 + side * .53 + index) * (dog ? .043 : .026) *
          (dog ? gait.motion + .4 : 1);
      }
      for (const [i, tail] of rig.tail.entries()) {
        const turn = seconds * (dog ? 5.9 : 2.7) + index - i * .52;
        tail.rotation.y = Math.sin(turn) * (dog ? .24 : .11) * (1 - i * .12);
        tail.rotation.x = Math.sin(turn + .53) * .037;
      }
      for (const [i, leg] of rig.legs.entries()) {
        bendLeg(leg, quadrupedStep(gait.phase, i, pet.kind, gait.motion), bounce, i);
      }
      return true;
    }
  };
}

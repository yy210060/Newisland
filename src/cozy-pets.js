import { AnimationClip, AnimationMixer, Box3, CanvasTexture, Color, Quaternion, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { endOfLimb, makeLimb } from './character-rig.js';
import { loadCloseModel } from './close-models.js';
import { petAppearance } from './pet-appearance.js';
import { quadrupedStep } from './walking-animation.js';

const petModels = { cat: 'cozy-cat-vuena', dog: 'cozy-biscuit-puppy' };

function recolor(material, coat, cat) {
  const result = material.clone();
  if (!material.map?.image?.width) return result;
  const image = material.map.image;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const colors = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const tint = new Color(coat).getHex();
  const destination = [(tint >> 16) & 255, (tint >> 8) & 255, tint & 255];
  for (let i = 0; i < colors.data.length; i += 4) {
    const [r, g, b] = [colors.data[i], colors.data[i + 1], colors.data[i + 2]];
    const light = (r + g + b) / (3 * 255);
    const warmth = (r - b) / Math.max(32, r);
    // Keep eye whites, noses and pink cheeks intact when changing the coat.
    if (r < 64 || warmth < .15 || g < r * .37) continue;
    const weight = Math.min(.92, Math.max(0, (warmth - .15) * 4)) * (cat ? .88 : .77);
    for (const [channel, value] of destination.entries()) {
      const paint = value * (.49 + light * .82);
      colors.data[i + channel] += (paint - colors.data[i + channel]) * weight;
    }
  }
  ctx.putImageData(colors, 0, 0);
  const map = new CanvasTexture(canvas);
  map.flipY = material.map.flipY;
  map.colorSpace = material.map.colorSpace;
  map.repeat.copy(material.map.repeat);
  map.offset.copy(material.map.offset);
  map.center.copy(material.map.center);
  map.rotation = material.map.rotation;
  map.wrapS = material.map.wrapS;
  map.wrapT = material.map.wrapT;
  map.channel = material.map.channel;
  result.map = map;
  return result;
}

function pawProbes(model, upper, lower) {
  const candidates = [];
  const point = new Vector3();
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const joints = [mesh.skeleton.bones.indexOf(upper), mesh.skeleton.bones.indexOf(lower)];
    const ids = mesh.geometry.getAttribute('skinIndex');
    const weights = mesh.geometry.getAttribute('skinWeight');
    if (joints[1] < 0) return;
    for (let i = 0; i < ids.count; i++) {
      let weight = 0;
      for (let n = 0; n < 4; n++) if (joints.includes(ids.getComponent(i, n))) weight += weights.getComponent(i, n);
      if (weight < .70) continue;
      mesh.getVertexPosition(i, point);
      mesh.localToWorld(point);
      model.worldToLocal(point);
      candidates.push({ mesh, index: i, y: point.y, z: point.z });
    }
  });
  if (!candidates.length) return [];
  candidates.sort((a, b) => a.y - b.y);
  const sole = candidates.filter(point => point.y - candidates[0].y < .019).sort((a, b) => a.z - b.z);
  return [candidates[0], sole[0], sole[Math.floor(sole.length / 3)], sole[Math.floor(sole.length * 2 / 3)], sole.at(-1)];
}

// Authoring axes differ between the two GLBs. Convert the model axes into
// each parent joint once, so the same look direction works with both rigs.
export function petFace(model, cat, rest) {
  const faceOnly = rest?.tracks.filter(track =>
    /^(?:Lids|Jaw|Head|Ear_|Tail_|head|ear_|eye_|happy_|shut_|mouth_|tail)/.test(track.name));
  const mixer = new AnimationMixer(model);
  if (faceOnly?.length) mixer.clipAction(new AnimationClip('face-and-tail', rest.duration, faceOnly)).play();
  const delta=new Quaternion(), neutral={ pitch:0, yaw:0, ear:0, tail:0 };
  function joint(name) {
    const bone=model.getObjectByName(name);
    if(!bone) return null;
    const origin=bone.parent.worldToLocal(model.localToWorld(new Vector3()));
    const axis=v=>bone.parent.worldToLocal(model.localToWorld(v)).sub(origin).normalize();
    const x=axis(new Vector3(1,0,0)), y=axis(new Vector3(0,1,0)), z=axis(new Vector3(0,0,1));
    const base=bone.quaternion.clone();
    return {
      restore(){ bone.quaternion.copy(base); },
      pose(pitch,yaw,roll) {
        base.copy(bone.quaternion);
        if(pitch) bone.quaternion.premultiply(delta.setFromAxisAngle(x,pitch));
        if(yaw) bone.quaternion.premultiply(delta.setFromAxisAngle(y,yaw));
        if(roll) bone.quaternion.premultiply(delta.setFromAxisAngle(z,roll));
      }
    };
  }
  const head=joint(cat?'Head':'head'),tail=joint(cat?'Tail_1':'tail');
  const left=joint(cat?'Ear_L':'ear_L'),right=joint(cat?'Ear_R':'ear_R');
  const moving=[head,tail,left,right].filter(Boolean);
  return (time,p)=>{
    // A mixer skips properties that have the same value as the last frame.
    // Restore the last unmodified sample before asking it for another frame.
    for(const part of moving) part.restore();
    mixer.setTime(time);
    if(!p) p=neutral;
    head?.pose(p.pitch,p.yaw,-p.yaw*.19);
    left?.pose(p.ear,0,p.ear*.61);
    right?.pose(-p.ear,0,-p.ear*.61);
    tail?.pose(0,p.tail,p.tail*.34);
  };
}

function buildPet(template, pet, index) {
  const model = clone(template);
  model.name = 'detailed-' + pet.id;
  model.userData.animal = pet;
  const cat = pet.kind === 'cat', id = index >> 1;
  const tint = petAppearance(pet).coat;
  model.traverse(part => {
    if (!part.isSkinnedMesh) return;
    part.material = recolor(part.material, tint, cat);
    part.boundingSphere = null;
    part.computeBoundingSphere();
    part.boundingSphere.radius *= 1.25;
  });

  const bone = name => model.getObjectByName(name);
  const legs = [];
  for (const [front, suffix] of [[true, 'L'], [true, 'R'], [false, 'L'], [false, 'R']]) {
    const limb = cat ? front ? 'Front' : 'Back' : front ? 'F' : 'B';
    const upper = bone(cat ? limb + 'UpperLeg_' + suffix : 'leg_' + limb + suffix);
    const lower = bone(cat ? limb + 'LowerLeg_' + suffix : 'paw_' + limb + suffix);
    if (!upper || !lower) return null;
    const tip = endOfLimb(model, lower, new Vector3(0, cat ? -.044 : -.031, cat ? .012 : .009));
    const chain = makeLimb(model, upper, lower, tip, new Vector3(0, 0, front ? -1 : 1));
    legs.push({ chain, lower, probes: pawProbes(model, upper, lower) });
  }
  const hips = bone(cat ? 'Hips' : 'body');
  const hipsRest = hips.position.clone();
  const moveDown = model.localToWorld(new Vector3(0, -1, 0));
  hips.parent.worldToLocal(moveDown).sub(hips.parent.worldToLocal(model.localToWorld(new Vector3()))).normalize();
  const bounds = new Box3().setFromObject(model, true);
  const height = bounds.max.y - bounds.min.y;
  const rest = template.animations.find(clip => clip.name === 'idle');
  const ears = cat ? ['Ear_L', 'Ear_R'] : ['ear_L', 'ear_R'];
  for (const name of ears) {
    const ear = bone(name);
    if (ear) ear.scale.setScalar((cat ? [.96, .85, 1.01, .92, 1.1, .94] : [1, 1.08, .89, 1.04, .92, 1.11])[id % 6]);
  }
  const head = bone(cat ? 'Head' : 'head');
  if (head) head.scale.set(cat ? [1, 1.075, 1, .96, .925, 1.08][id % 6] : 1 + (id % 3 - 1) * .055, 1, 1);
  return { model, legs, hips, hipsRest, moveDown, face:petFace(model, cat, rest), id, ground: bounds.min.y,
    fit: (cat ? .505 : .570) / height, cat };
}

export function makeCozyPets(group, animals, invalidate) {
  const sources = new Map();
  const requested = new Set();
  const rigs = new Map();
  const sample = new Vector3();
  let active = new Set();

  function groundOf(model, probes) {
    let lowest = Infinity;
    for (const { mesh, index } of probes) {
      mesh.getVertexPosition(index, sample);
      mesh.localToWorld(sample);
      lowest = Math.min(lowest, model.worldToLocal(sample).y);
    }
    return lowest;
  }

  return {
    show(target, near, positions, followed, allow = () => true) {
      const next = new Set();
      if (near && typeof document !== 'undefined') {
        const close = animals.map((pet, index) => ({
          pet, index, distance: positions.get(pet.id).distanceToSquared(target), followed: pet.id === followed
        })).filter(item => allow(item.pet.id) && (item.followed || item.distance < 121));
        close.sort((a, b) => Number(b.followed) - Number(a.followed) || a.distance - b.distance);
        for (const { pet, index } of close.slice(0, 4)) {
          if (!rigs.has(pet.id)) {
            const asset = petModels[pet.kind];
            const template = sources.get(asset);
            if (template) {
              const rig = buildPet(template, pet, index);
              if (rig) {
                rig.model.visible = false;
                group.add(rig.model);
                rigs.set(pet.id, rig);
              }
            } else if (!requested.has(asset)) {
              requested.add(asset);
              void loadCloseModel(asset).then(model => {
                if (model) sources.set(asset, model);
                invalidate?.();
              });
            }
          }
          if (rigs.has(pet.id)) next.add(pet.id);
        }
      }
      for (const id of active) if (!next.has(id)) rigs.get(id).model.visible = false;
      const changed = active.size !== next.size || [...next].some(id => !active.has(id));
      active = next;
      return changed;
    },
    hide(id) { const rig = rigs.get(id); if (rig) rig.model.visible = false; },
    pose(pet, point, gait, size, seconds) {
      const rig = rigs.get(pet.id);
      if (!rig || !active.has(pet.id)) return false;
      const { model, fit, hips, hipsRest, moveDown, cat } = rig;
      const down = gait.motion * ((cat ? .013 : .017) - Math.sin(gait.phase * 2) * .0025);
      model.rotation.y = gait.angle;
      // Shared silhouettes stay at the established scale and height in the map.
      const width = cat ? [1, 1.12, .95, 1, .90, 1.10][rig.id % 6] : [1, .94, 1.07, 1.04, .93, 1.1][rig.id % 6];
      const height = cat ? [.98, .96, 1, .98, 1.04, 1.02][rig.id % 6] : 1;
      model.scale.set(size * fit * width, size * fit * height, size * fit);
      model.position.copy(point);
      model.position.y -= rig.ground * model.scale.y;
      hips.position.copy(hipsRest).addScaledVector(moveDown, down);
      rig.face(seconds * .85 + rig.id * .31, gait.gesture);
      model.updateMatrixWorld(true);
      let floor = Infinity;
      for (const [index, { chain, lower, probes }] of rig.legs.entries()) {
        const { lift, swing } = quadrupedStep(gait.phase, index, pet.kind, gait.motion);
        const height = lift / fit * .84;
        const { x, y, z } = chain.foot;
        const reach = z + swing / fit * (cat ? .56 : .45);
        const pitch = cat ? null : 0;
        chain.solve(x, y + height, reach, pitch);
        lower.updateWorldMatrix(true, true);
        let kneelift = 0;
        let lowest = groundOf(model, probes);
        for (let pass = 0; pass < 2; pass++) {
          const correction = rig.ground + height + .004 - lowest;
          if (!Number.isFinite(correction) || Math.abs(correction) < .004) break;
          kneelift += Math.max(-.018, Math.min(correction, .043));
          chain.solve(x, y + height + kneelift, reach, pitch);
          lower.updateWorldMatrix(true, true);
          lowest = groundOf(model, probes);
        }
        floor = Math.min(floor, lowest);
      }
      if (floor < rig.ground) model.position.y += Math.min(.055, (rig.ground - floor) * model.scale.y);
      model.visible = true;
      model.updateMatrixWorld(true);
      return true;
    }
  };
}

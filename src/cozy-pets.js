import { AnimationClip, AnimationMixer, Box3, CanvasTexture, Color, Quaternion, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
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
  const body=joint(cat?'Hips':'body');
  const moving=[head,tail,left,right,body].filter(Boolean);
  // Borrow the authored closed-eye and smiling mouth positions from the idle
  // clip. Restore animated tracks before sampling to avoid cumulative drift.
  const eyelids=[];
  for(const name of cat ? ['Lids'] : ['eye_L','eye_R','shut_L','shut_R','mouth_smile','mouth_open']) {
    const bone=model.getObjectByName(name);
    const track=faceOnly?.find(t=>t.name===name+'.position');
    if(!bone || !track)continue;
    let frame=0;
    const sign=cat || name.startsWith('shut') ? 1 : -1;
    for(let i=0;i<track.values.length;i+=3)
      if(sign*track.values[i+2]>sign*track.values[frame+2])frame=i;
    eyelids.push({bone,base:bone.position.clone(),closed:new Vector3().fromArray(track.values,frame)});
  }
  return (time,p)=>{
    // A mixer skips properties that have the same value as the last frame.
    // Restore the last unmodified sample before asking it for another frame.
    for(const part of moving) part.restore();
    for(const e of eyelids)e.bone.position.copy(e.base);
    mixer.setTime(time);
    if(!p) p=neutral;
    const sleep=p.sleep ?? 0, calm=1-(p.focus??0);
    for(const e of eyelids){
      e.base.copy(e.bone.position);
      e.bone.position.lerp(e.closed,p.closed??sleep);
    }
    body?.pose(p.lean,0,p.rock??0);
    head?.pose(p.pitch*calm+(p.nod??0),p.yaw*calm+(p.turn??0),-p.yaw*.19+sleep*.23+(p.roll??0));
    const flap=p.flap??0;
    left?.pose(p.ear+.5*flap,0,p.ear*.61+flap);
    right?.pose(-p.ear-.5*flap,0,-p.ear*.61+flap);
    tail?.pose((p.bow??0)*.31-sleep*.25+(p.upright??0)*.46,p.tail*(1-sleep)+(p.wag??0),p.tail*.34*calm);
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
    // Each animal has a single upper segment and a paw. There is no
    // third foot joint. Keep the authored segment length and paw angles.
    const orientation = model.getWorldQuaternion(new Quaternion()).invert();
    const ankle = model.worldToLocal(lower.getWorldPosition(new Vector3()));
    const shoulder = model.worldToLocal(upper.getWorldPosition(new Vector3()));
    const length = ankle.distanceTo(shoulder);
    const angle = Math.asin((ankle.z-shoulder.z)/length);
    const upperRest = orientation.clone().multiply(upper.getWorldQuaternion(new Quaternion()));
    const pawRest = orientation.multiply(lower.getWorldQuaternion(new Quaternion()));
    legs.push({upper,lower,upperRest,pawRest,angle,length,ankle,start:upper.position.clone(),
      probes:pawProbes(model,upper,lower)});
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
  const facing=new Quaternion(), turn=new Quaternion(), parent=new Quaternion();
  const lateral=new Vector3(1,0,0), shoulder=new Vector3(), slide=new Vector3();

  function plant(model, joint, roll, pitch, raise, stride) {
    const {upper,lower,upperRest,pawRest,length,angle,ankle,start,probes}=joint;
    upper.position.copy(start);
    model.worldToLocal(upper.getWorldPosition(shoulder));
    upper.parent.getWorldQuaternion(parent).invert().multiply(facing);
    // During stance the paw travels backwards by the exact distance the
    // root advances. The short single-segment rigs split the reach between
    // the leg arc and a small fore-aft glide at the shoulder, not bone scale.
    if(stride){
      const sine=Math.sin(angle)+.81*stride/length;
      const step=Math.asin(Math.max(-.9,Math.min(.9,sine)))-angle;
      slide.set(0,0,1).applyQuaternion(parent);
      upper.position.addScaledVector(slide,.19*stride);
      roll+=step;
    }
    const movement=angle+roll;
    // The shoulder blade glides slightly as the animal transfers weight.
    // Keep that motion bounded, even while reaching a paw towards the nose.
    const dy=ankle.y+raise-shoulder.y+length*Math.cos(movement);
    slide.set(0,1,0).applyQuaternion(parent);
    upper.position.addScaledVector(slide,Math.max(-.034,Math.min(.042,dy)));
    upper.quaternion.copy(parent).multiply(turn.setFromAxisAngle(lateral,-roll)).multiply(upperRest);
    lower.parent.getWorldQuaternion(parent).invert().multiply(facing);
    lower.quaternion.copy(parent).multiply(turn.setFromAxisAngle(lateral,pitch)).multiply(pawRest);
    lower.updateWorldMatrix(false,true);
    return groundOf(model,probes);
  }

  function groundOf(model, probes) {
    let lowest = Infinity;
    for (const { mesh, index } of probes) {
      mesh.getVertexPosition(index, sample);
      mesh.localToWorld(sample);
      lowest = Math.min(lowest, model.worldToLocal(sample).y);
    }
    return lowest;
  }

  function request(asset){
    if(requested.has(asset))return;
    requested.add(asset);
    void loadCloseModel(asset).then(model=>{
      if(model)sources.set(asset,model);
      invalidate?.();
    });
  }
  return {
    prepare(target,positions){
      if(requested.size===2)return;
      for(const pet of animals){
        const point=positions.get(pet.id);
        if(point && Math.hypot(point.x-target.x,point.z-target.z)<14)request(petModels[pet.kind]);
      }
    },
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
            } else request(asset);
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
      const pose=gait.gesture;
      const down = (pose?.lower??0) + gait.motion * ((cat ? .013 : .017) - Math.sin(gait.phase * 2) * .0025);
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
      model.getWorldQuaternion(facing);
      for (const [index, joint] of rig.legs.entries()) {
        const { lift, swing } = quadrupedStep(gait.phase, index, pet.kind, gait.motion);
        const front=index<2, side=index===0?1:-1;
        const preferred=front && side===(pose?.pawSide??1);
        const grooming=preferred ? pose?.groom??0 : 0;
        const wipe=preferred ? pose?.wipe??0 : 0;
        const liftPaw=front ? Math.max(0,side*(pose?.knead??0))+(preferred?(pose?.tracking??0):0) : 0;
        const tuck=pose?.tuck??0, bow=pose?.bow??0, sleep=pose?.sleep??0;
        const pivot=Math.max(0,(pose?.pivot??0)*(index===0 || index===3 ? 1 : -1));
        const raise=lift*.75/fit + grooming*.086 + tuck*.022 + pivot*.019 + liftPaw*.024;
        const roll=(front ? (pose?.reach??0)*(cat ? 18.8 : 9.8) + grooming*1.86 + wipe*.32 + liftPaw*(cat?-.29:.28) + tuck*.71
          : -sleep*.97 - bow*(cat ? .68 : .03) - tuck*.76);
        const pitch=-grooming*.48-lift*3-wipe*.44-liftPaw*.16;
        const lowest=plant(model,joint,roll,pitch,raise,swing/fit);
        floor = Math.min(floor, lowest);
      }
      if (floor < rig.ground) model.position.y += Math.min(.055, (rig.ground - floor) * model.scale.y);
      model.visible = true;
      model.updateMatrixWorld(true);
      return true;
    }
  };
}

import {deskReach, supperReach} from './resident-manner.js';
import { gestureHand } from './life-gestures.js';
import { Box3, Color, Group, Quaternion, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { makeLimb } from './character-rig.js';
import { bodyStep, bootStep, humanStep } from './human-gait.js';
import { guestResident } from './guest-resident-looks.js';

const xAxis = new Vector3(1, 0, 0), up = new Vector3(0, 1, 0), forward = new Vector3(0, 0, 1);
const elbows = new Vector3(0, -.06, -1);
const umbrellaElbow = new Vector3(0, -1, -.2);
const sides = ['L', 'R'];
const rotation = new Quaternion();

function localDirection(root, parent, axis) {
  const origin = parent.worldToLocal(root.getWorldPosition(new Vector3()));
  return parent.worldToLocal(root.localToWorld(axis.clone())).sub(origin);
}

function jointAngles(root, bone) {
  const rest = bone.quaternion.clone();
  const pitchAxis = localDirection(root, bone.parent, xAxis).normalize();
  const yawAxis = localDirection(root, bone.parent, up).normalize();
  return (pitch, yaw) => {
    bone.quaternion.copy(rest)
      .premultiply(rotation.setFromAxisAngle(pitchAxis, pitch))
      .premultiply(rotation.setFromAxisAngle(yawAxis, yaw));
  };
}

const accentMasks = {
  coat: 'smoothstep(0.055, 0.24, base.r - max(base.g, base.b))',
  cloak: 'smoothstep(0.008, 0.075, base.g - max(base.r, base.b))',
  tabard: '1.0'
};

function makeAccent(source, accent, tint, enabled) {
  const material = source.clone();
  material.customProgramCacheKey = () => 'resident-outfit-' + accent;
  material.onBeforeCompile = shader => {
    shader.uniforms.residentOutfit = tint;
    shader.uniforms.residentOutfitBlend = enabled;
    shader.fragmentShader = 'uniform vec3 residentOutfit;\nuniform float residentOutfitBlend;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 base = diffuseColor.rgb;
        float garmentMask = ${accentMasks[accent]};
        float shading = clamp(max(max(base.r, base.g), base.b) * 2.8, 0.20, 1.30);
        diffuseColor.rgb = mix(base, residentOutfit * shading, garmentMask * residentOutfitBlend);
      `);
  };
  return material;
}

export function buildGuestResident(template, person) {
  const config = guestResident(person);
  if (!config) return null;
  const model = new Group();
  const visual = clone(template);
  model.name = 'guest-' + person.id;
  model.userData.person = person;
  model.add(visual);
  model.updateMatrixWorld(true);
  const joints = new Map();
  visual.traverse(part => { if (part.isBone) joints.set(part.name, part); });
  const hips = joints.get('hips'), chest = joints.get('chest'), head = joints.get('head');
  if (!hips || !chest || !head || sides.some(side =>
    ['upperLeg', 'lowerLeg', 'foot', 'upperArm', 'lowerArm', 'hand'].some(label => !joints.has(label + side)))) return null;
  const materials = [];
  const skeletons = new Set();
  const tint = { value: new Color() }, enabled = { value: 0 };
  visual.traverse(part => {
    if (!part.isMesh) return;
    if (part.isSkinnedMesh) {
      skeletons.add(part.skeleton);
      part.frustumCulled = false;
    }
    const accent = 'outfit_' + config.accent;
    const select = material => {
      if (material.name !== accent) return material;
      const copy = makeAccent(material, config.accent, tint, enabled);
      materials.push(copy);
      return copy;
    };
    part.material = Array.isArray(part.material) ? part.material.map(select) : select(part.material);
  });
  const bounds = new Box3().setFromObject(model, true);
  const scale = config.height / (bounds.max.y - bounds.min.y);
  // Heel and toe distances from each imported rig's ankle in bind space.
  const [heel,toe] = {tabard:[.054,.105],coat:[.034,.152],cloak:[.024,.108]}[config.accent];
  const hipStart = hips.position.clone(), hipLift = localDirection(model, hips.parent, up);
  const standingHip = model.worldToLocal(hips.getWorldPosition(new Vector3())).y-bounds.min.y;
  const pelvis = jointAngles(model, hips);
  const torso = jointAngles(model, chest), gaze = jointAngles(model, head);
  const limbs = sides.map(side => {
    const joint = label => joints.get(label + side);
    const upperArm = joint('upperArm'), elbow = joint('lowerArm'), wrist = joint('hand');
    const shoulder = model.worldToLocal(upperArm.getWorldPosition(new Vector3()));
    const elbowPoint = model.worldToLocal(elbow.getWorldPosition(new Vector3()));
    const wristPoint = model.worldToLocal(wrist.getWorldPosition(new Vector3()));
    return {
      leg: makeLimb(model, joint('upperLeg'), joint('lowerLeg'), joint('foot'), forward),
      arm: makeLimb(model, upperArm, elbow, wrist, elbows),
      shoulder, boot:{}, step:{},
      armLength: shoulder.distanceTo(elbowPoint) + elbowPoint.distanceTo(wristPoint)
    };
  });

  return {
    model, materials, skeletons, grip: joints.get('handL'),
    pose(point, gait, bodySize, outfit, mode, feet) {
      const walking = mode === 'walk' || mode === 'umbrella';
      const bike = mode === 'bike';
      const seated = mode === 'seat' || bike;
      const resting = mode === 'rest';
      const lying = resting && gait.inBed;
      model.rotation.set(lying ? -Math.PI/2 : resting ? Math.PI/2 : 0, gait.angle + (lying ? Math.PI : 0), 0, 'YXZ');
      model.position.copy(point);
      model.position.y += resting ? (lying ? .35 : .19) : -bounds.min.y * scale * bodySize;
      model.scale.setScalar(scale * bodySize);
      const grade = walking ? gait.grade ?? 0 : 0;
      const { rise, hipTurn, shoulderTurn, lean } = bodyStep(gait.phase, walking ? gait.motion : 0, grade);
      const settle = mode === 'seat' ? (gait.sit ?? 1) : 1;
      // Uploaded guests have longer legs than the wardrobe figures. Work
      // from their bind-space pelvis to keep each chair's cushion in contact.
      const seat=mode==='seat' && gait.seatHeight!=null;
      // The long coat is bound to the pelvis. Its hem cannot fold under a seat.
      const minDrop=config.accent==='coat' ? -.148 : -Infinity;
      const drop = seat ? Math.max(minDrop,gait.seatHeight/(bodySize*scale)+.09-standingHip)*settle :
        seated ? -.10 * settle : walking ? rise - (.024 + Math.abs(grade)*.142)*gait.motion : 0;
      pelvis(0, hipTurn);
      hips.position.copy(hipStart).addScaledVector(hipLift, drop);
      torso((bike ? .20 : lean)+(gait.gesture?.tilt??0)-.012*(gait.gesture?.breath??0),
        shoulderTurn - hipTurn+(gait.gesture?.salute??0));
      gaze(bike ? -.10 : (gait.gesture?.pitch ?? 0) - lean*.8, -shoulderTurn * .75 + (gait.gesture?.yaw ?? 0)+(gait.gesture?.look??0));
      for (const [i, { leg, arm, shoulder, armLength, boot, step }] of limbs.entries()) {
        const sign = i ? -1 : 1;
        humanStep(gait.phase, sign, walking ? gait.motion : 0, (gait.style?.stride??.78) / bodySize, step);
        const { x, y, z } = leg.foot;
        if (walking) {
          bootStep(step, feet?.[1 - i], grade, scale, y-bounds.min.y, heel, toe, boot);
          leg.solve(x+boot.x, y+boot.y+grade*z, z+boot.z, boot.pitch);
        } else if (seated) {
          const cycle = gait.pedal + i * Math.PI;
          const lift = bike ? .16 + Math.sin(cycle) * .071 : y;
          const reach = bike ? .043 + Math.cos(cycle) * .076 : z + (seat ? .247 : .16) * settle;
          leg.solve(x, lift, reach, bike ? .095 : 0);
        } else leg.solve(x, y, z, 0);
        const hold = mode === 'umbrella' && i === 0;
        const armSide = shoulder.x + sign * (config.accent === 'tabard' ? .04 : .02);
        const handHeight = shoulder.y - armLength * (bike ? .72 : seated ? .82 : .95) + drop + step.swing*step.swing*1.6;
        const handReach = bike ? .24 : seated ? .12 : .025 + step.swing * .94*(gait.style?.swing??1);
        if (hold) arm.solve(.27 / scale, shoulder.y - .035, .18 / scale, null, umbrellaElbow);
        else if (i === 0 && (gait.gesture?.lift || gait.gesture?.reach)) {
          const target = gestureHand(gait.gesture, armSide, handHeight,
            shoulder.z + handReach - shoulder.x * shoulderTurn, shoulder.y, scale);
          arm.solve(target.x, target.y, target.z);
        } else if(i===0 && gait.gesture?.dining){
          const wrist=supperReach(gait.gesture);
          const s=bodySize*scale;
          arm.solve(wrist.x/s,bounds.min.y+wrist.y/s,wrist.z/s);
        }else if(gait.home?.action==='computer'||gait.home?.action==='plant'){
          const wrist=deskReach(gait.home,sign),s=bodySize*scale;
          arm.solve(wrist.x/s,bounds.min.y+wrist.y/s,wrist.z/s);
        } else if (mode === 'seat') arm.solve(shoulder.x, shoulder.y - armLength * .7 + drop, shoulder.z + .15 * settle / scale);
        else arm.solve(armSide, handHeight, shoulder.z + handReach - shoulder.x * shoulderTurn);
      }
      enabled.value = outfit ? .88 : 0;
      if (outfit) tint.value.set(outfit);
      model.updateMatrixWorld(true);
    }
  };
}

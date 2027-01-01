import {loadLevels} from './model-levels.js';
import {tagGarment,outfitView,repaintOutfit} from './wardrobe-overview.js';
import {deskReach, supperReach} from './resident-manner.js';
import { holdResident } from './pose-budget.js';
import {addAccessories,disposeAccessories,fittedHair} from './look-accessories.js';
import {lookTint,occasionLook,designedLook} from './look-design.js';
import {residentAppearance} from './resident-appearance.js';
import { wardrobePart, shadeWardrobe, shirtPattern } from './wardrobe-finish.js';
import { gestureHand } from './life-gestures.js';
import { Box3, Color, Group, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { loadCloseModel } from './close-models.js';
import { makeLimb } from './character-rig.js';
import { cozyLook } from './cozy-looks.js';
import { bodyStep, bootStep, humanStep } from './human-gait.js';
import { buildGuestResident } from './guest-residents.js';
import { guestResident } from './guest-resident-looks.js';
import { mountWheelchair, poseCozyWheelchair, wheelchairModel } from './wheelchair-art.js';

const modelName = 'cozy-wardrobe';
const forward = new Vector3(0, 0, 1);
const elbows = new Vector3(0, -.06, -1);
const umbrellaElbow = new Vector3(0, -1, -.2);
const forEachSide = ['L', 'R'];

export function buildCozyPerson(template, person, look, appearance) {
  const parts = new Map(template.children.filter(child => child.userData.part).map(child => [child.userData.part, child]));
  const skeletonRoot = template.children.find(child => child.getObjectByName('hips'));
  if (!skeletonRoot) return null;
  const model = new Group();
  const bonesRoot = skeletonRoot.clone(true);
  model.add(bonesRoot);
  if (person.kind !== 'staff' && person.kind !== 'scenery') model.userData.person = person;
  const selected = ['body_' + look.body, 'head_' + look.face, 'hair_' + look.hair,
    'top_' + look.top, 'bottom_' + look.bottom, 'shoes_' + look.shoes, look.accessory];
  const design=look.design;
  if(design?.glasses&&design.glasses!=='none')selected.push('face_glasses');
  if(design?.beard==='full')selected.push('face_beard');
  const shirts = [], eyelids = [];
  const palette = new Map();
  const skeletons = new Map();
  for (const id of selected) {
    const group = parts.get(id);
    if (!group) continue;
    group.traverse(source => {
      if (!source.isSkinnedMesh) return;
      const role = source.material.userData.palette;
      if (role === 'fix_blush') return; // Painted on the skin, replacing the raised cheek discs.
      const part = wardrobePart(source, id, role);
      const isTop = id.startsWith('top_') && role === 'primary';
      const uniformHat = id.startsWith('hat_') && role === 'primary';
      const trim=!design?null:
        role==='eyes'?lookTint('eyes',design.eyes):
        role==='primary'&&id.startsWith('bottom_')?lookTint('pants',design.pants):
        role==='primary'&&id.startsWith('shoes_')?lookTint('shoeColor',design.shoeColor):
        role==='accent'||uniformHat?lookTint('accent',design.accent):
        id==='face_glasses'&&design.glasses!=='gold'?'#2c2633':null;
      const tint = trim??(role === 'skin' ? appearance.skin : role === 'hair' || uniformHat ? appearance.hair :
        role === 'eyes' ? ['#623c29','#3f4943','#513333','#61442e'][appearance.index%4] :
        isTop ? appearance.shirt : id==='shoes_sneakers' && role==='primary' ?
          ['#ab604b','#588485','#9a7555','#625478','#5a7592'][appearance.index%5] : null);
      let material = source.material;
      if (tint) {
        const key = trim?role+':'+tint:isTop ? 'shirt' : uniformHat ? 'hat' : part.kind ?? role;
        if (!palette.has(key)) {
          const colored = material.clone();
          colored.color.set(tint);
          shadeWardrobe(colored, part, role);
          if(design&&isTop)shirtPattern(colored,design.top);
          palette.set(key, colored);
          if (isTop) shirts.push(colored);
        }
        material = palette.get(key);
      }
      const geometry=design&&id.startsWith('hair_')?fittedHair(part.geometry,design.hat):part.geometry;
      const mesh = new SkinnedMesh(geometry, material);
      tagGarment(mesh,source);
      if(mesh.morphTargetDictionary?.blink===0)eyelids.push(mesh);
      // Use the moving silhouette, skipping tiny facial and clothing details.
      mesh.castShadow = role === 'skin' || role === 'hair' || role === 'primary';
      mesh.receiveShadow = true;
      mesh.position.copy(source.position);
      mesh.quaternion.copy(source.quaternion);
      mesh.scale.copy(source.scale);
      // Wardrobe pieces can share one bone texture when their bind poses match.
      if (!skeletons.has(source.skeleton)) {
        const bones = source.skeleton.bones.map(bone => bonesRoot.getObjectByName(bone.name));
        const inverses = source.skeleton.boneInverses;
        const shared = [...skeletons.values()].find(s => s.bones.length === bones.length &&
          bones.every((bone, i) => bone === s.bones[i] && inverses[i].equals(s.boneInverses[i])));
        skeletons.set(source.skeleton, shared ?? new Skeleton(bones, inverses));
      }
      mesh.bind(skeletons.get(source.skeleton), source.bindMatrix);
      if (mesh.morphTargetDictionary && look.body in mesh.morphTargetDictionary) {
        mesh.morphTargetInfluences[mesh.morphTargetDictionary[look.body]] = 1;
      }
      mesh.frustumCulled = false;
      model.add(mesh);
    });
  }
  if (!model.children.some(child => child.isSkinnedMesh)) return null;
  model.updateMatrixWorld(true);
  // Authored heads have the same bind height. Hair and hats must not
  // shorten an avatar or alter its stride when the clothing changes.
  const bounds = design?{min:{y:0},max:{y:1.065}}:new Box3().setFromObject(model, true);
  const bone = (label, side = '') => bonesRoot.getObjectByName(label + side);
  const hips = bone('hips'), chest = bone('chest'), head = bone('head');
  const start = hips.position.clone();
  const legs = forEachSide.map(side => makeLimb(model, bone('upperLeg', side), bone('lowerLeg', side), bone('foot', side), forward));
  for (const leg of legs) {
    leg.target = new Vector3();
    leg.step = {};
  }
  const arms = forEachSide.map(side => makeLimb(model, bone('upperArm', side), bone('lowerArm', side), bone('hand', side), elbows));
  const shoulder = forEachSide.map(side => {
    const joint = bone('upperArm', side);
    return model.worldToLocal(joint.getWorldPosition(new Vector3()));
  });
  const armLengths = forEachSide.map(side => bone('lowerArm', side).position.length() + bone('hand', side).position.length());
  const height = bounds.max.y - bounds.min.y;
  const rig={ model, accessories:[], eyelids, chestY:chest.position.y, grip: bone('hand', 'L'), hips, spine: bone('spine'), chest, neck: bone('neck'), head, start, legs, arms, shoulder, armLengths, shirts,
    skeletons: [...new Set(skeletons.values())], materials: [...palette.values()], scale: 1.075 / height, ground: bounds.min.y, color: new Color() };
  if(design){
    addAccessories(rig,design,person.usesWheelchair);
    if(design.bag!=='none')rig.bag=rig.chest.getObjectByName('studio-bag');
  }
  return rig;
}

export function disposeCozyPerson(rig) {
  rig.model.removeFromParent();
  rig.overview?.draw.geometry.dispose();
  disposeAccessories(rig);
  for (const skeleton of rig.skeletons) skeleton.dispose();
  for (const material of rig.materials) material.dispose();
}

export function makeCozyPeople(group, people, appearances, invalidate) {
  let levels;
  const templates = new Map();
  const requested = new Map();
  const rigs = new Map();
  let selected = new Set();
  const fallback = new Set();
  // Keep private dress snapshots. Roster polls often replace every object
  // despite all the selected garments being the same. Compare IDs only on
  // changes, and rebuild only the affected on-screen skeleton.
  const clothes=people.map((person,i)=>({
    look:cozyLook(person,appearances[i].index??i),design:person.design,wardrobe:person.wardrobe,
    mode:'daily',signature:JSON.stringify(appearances[i].design)
  }));
  const bounds = new Sphere(new Vector3(), 1.8);

  function request(name) {
    if (!requested.has(name)) {
      requested.set(name, loadCloseModel(name).then(result => {
        templates.set(name, result);
        if(result&&name===modelName)loadLevels(name)?.then(data=>{levels=data;invalidate?.();});
        invalidate?.();
      }));
    }
    return requested.get(name);
  }
  const ready = typeof document === 'undefined' ? Promise.resolve() : Promise.all([
    request(modelName),
    ...people.flatMap(person => guestResident(person) ? [request(guestResident(person).model)] : []),
    ...(people.some(person => person.usesWheelchair) ? [request(wheelchairModel)] : [])
  ]);

  function create(index) {
    const person = people[index], guest = guestResident(person);
    let rig;
    if (guest) {
      if (!templates.has(guest.model)) return;
      const model = templates.get(guest.model);
      if (model) rig = buildGuestResident(model, person);
    }
    if (!rig) {
      if (!templates.has(modelName)) return;
      const template = templates.get(modelName);
      if (template) rig = buildCozyPerson(template, person, clothes[index].look, appearances[index]);
    }
    if (!rig) {
      fallback.add(index);
      return;
    }
    if (!rig.pose) rig.model.name = 'cozy-' + person.id;
    rig.model.visible = false;
    group.add(rig.model);
    rigs.set(index, rig);
  }

  function select(index, next) {
    if (fallback.has(index)) return false;
    if (!rigs.has(index)) create(index);
    const rig = rigs.get(index);
    if (!rig) return fallback.has(index);
    next.add(index);
    if (people[index].usesWheelchair && !rig.chairChecked && templates.has(wheelchairModel)) {
      rig.chairChecked = true;
      return mountWheelchair(rig, templates.get(wheelchairModel));
    }
    return false;
  }

  return {
    ready,
    show(positions, view, followed, overview=false, preview) {
      if (typeof document === 'undefined') return false;
      const next = new Set();
      let changed = false;
      // Keep the same rig across zoom, crowding and camera movements. A
      // padded sphere includes the feet, chair and head at the frame edge.
      for (const [index, person] of people.entries()) {
        bounds.center.copy(positions.get(person.id));
        if (view && person.id !== followed && !view.intersectsSphere(bounds)) continue;
        changed = select(index, next) || changed;
        const rig=rigs.get(index);
        if(rig&&!rig.pose)outfitView(rig,levels,overview&&person.id!==followed&&person.id!==preview);
      }
      for (const index of selected) {
        if (!next.has(index) && rigs.has(index)) rigs.get(index).model.visible = false;
      }
      changed ||= selected.size !== next.size || [...next].some(i => !selected.has(i));
      selected = next;
      return changed;
    },
    dress(index,mode){
      const cached=clothes[index],person=people[index];
      if(cached.design===person.design&&cached.wardrobe===person.wardrobe&&cached.mode===mode)return;
      cached.design=person.design;
      cached.wardrobe=person.wardrobe;
      cached.mode=mode;
      const design=occasionLook(designedLook(person),mode,person.wardrobe)??undefined;
      const signature=JSON.stringify(design);
      if(signature===cached.signature)return;
      cached.signature=signature;
      const mannequin={...person,design};
      appearances[index]=residentAppearance(mannequin);
      cached.look=cozyLook(mannequin,appearances[index].index);
      const previous=rigs.get(index);
      if(!previous)return;
      const visible=previous.model.visible;
      disposeCozyPerson(previous);
      rigs.delete(index);
      if(!selected.has(index))return;
      create(index);
      const rig=rigs.get(index);
      if(rig){
        rig.model.visible=visible;
        if(person.usesWheelchair&&templates.has(wheelchairModel)){
          mountWheelchair(rig,templates.get(wheelchairModel));
          rig.chairChecked=true;
        }
      }
    },
    grip(index, out) {
      const wrist = rigs.get(index)?.grip;
      if (wrist) group.worldToLocal(wrist.getWorldPosition(out));
      return out;
    },
    // The primitive body is for asset errors only, never loading or zoom.
    fallback(index) { return typeof document === 'undefined' || fallback.has(index); },
    active(index) { return selected.has(index); },
    setVisible(index, visible) {
      const rig = rigs.get(index);
      if (rig) {
        rig.model.visible = visible && selected.has(index);
        if (!rig.model.visible) rig.lastPose=null;
      }
    },
    hasWheelchair(index) { return Boolean(rigs.get(index)?.chair); },
    pose(index, point, gait, bodySize, outfit, mode, feet, guestOutfit, umbrella, distantTime) {
      const rig = rigs.get(index);
      if (!rig || !selected.has(index)) return false;
      if (rig.bag) rig.bag.visible=!gait.home&&!gait.inBed;
      rig.model.visible = true;
      if (distantTime!=null) {
        if (holdResident(rig,distantTime,index,point,gait,mode,outfit,guestOutfit)) return true;
      } else rig.lastPose=null;
      if (rig.pose) rig.pose(point, gait, bodySize, guestOutfit, mode, feet);
      else poseCozyPerson(rig, point, gait, bodySize, outfit, mode, feet, umbrella);
      if (distantTime!=null) {
        rig.lastPose.lift=rig.model.position.y-point.y;
        rig.lastPose.turn=rig.model.rotation.y-gait.angle;
      }
      return true;
    }
  };
}

// Short legs cannot reach both anchors at full stride with a rigid high hip.
// Lower the pelvis just enough for the longer leg, before solving either.
// Anticipate heel contact to avoid a sudden dip, especially downhill.
function stride(rig, gait, bodySize, feet, motion) {
  const {shift, roll, hipTurn} = motion;
  const c = Math.cos(hipTurn), s = Math.sin(hipTurn);
  const grade = gait.grade ?? 0;
  // Centre the hips between the two supporting feet on a gradient.
  rig.hips.position.z -= grade*.11*gait.motion;
  const contact = Math.cos(gait.phase - .05 - Math.max(0, grade));
  const settle = .016 + .16 * Math.max(0, 1-rig.scale) + .041*Math.max(0,-grade) - .019*Math.max(0,grade);
  let up = motion.rise - (.031 + .047*Math.abs(grade) + settle*contact*contact)*gait.motion;
  for (const [i, leg] of rig.legs.entries()) {
    const step = humanStep(gait.phase, i ? -1 : 1, gait.motion, (gait.style?.stride??.78)/bodySize, leg.step);
    const target = bootStep(step, feet?.[1-i], gait.grade ?? 0, rig.scale,
      leg.foot.y-rig.ground, .052, .108, leg.target);
    target.add(leg.foot);
    const hip = leg.socket.x;
    const dx = target.x - (shift + c*hip);
    const dz = target.z + s*hip - rig.hips.position.z;
    const reach = leg.span-.001*gait.motion;
    const drop = Math.sqrt(Math.max(0,reach*reach-dx*dx-dz*dz));
    up = Math.min(up, target.y+drop-leg.socket.y-hip*roll);
  }
  return up;
}

export function poseCozyPerson(rig, point, gait, bodySize, outfit, mode, feet, umbrella = false) {
  const scale = bodySize * rig.scale;
  const { model, hips, spine, start, chest, neck, head, chair } = rig;
  const gesture=gait.gesture;
  const blink=gesture?.blink ?? (gait.inBed?1:0);
  for(const eye of rig.eyelids){
    eye.morphTargetInfluences[0]=blink;
    eye.visible=!rig.overview?.draw.visible&&(blink<.84 || eye.material.userData.palette!=='fix_white');
  }
  // Inhale from the ribs only. Keep the floor, chair and wrist targets fixed.
  const breath=gesture?.breath ?? 0;
  chest.position.y=rig.chestY+.004*breath;
  const useChair = mode === 'chair' && Boolean(chair);
  if (chair) chair.model.visible = useChair;
  const lying = mode === 'rest' && gait.inBed;
  const pitch = mode === 'rest' ? (lying ? -Math.PI / 2 : Math.PI / 2) : useChair ? -(gait.chairPitch ?? 0) : 0;
  model.rotation.set(pitch, gait.angle + (lying ? Math.PI : 0), 0, 'YXZ');
  model.position.copy(point);
  model.position.y += mode === 'rest' ? (lying ? .35 : .19) : -rig.ground * scale;
  model.scale.setScalar(scale);
  rig.color.set(outfit);
  for (const shirt of rig.shirts) if (!shirt.color.equals(rig.color)){
    shirt.color.copy(rig.color);
    repaintOutfit(rig);
  }
  const walk = mode === 'walk' || mode === 'umbrella';
  const motion = bodyStep(gait.phase, walk ? gait.motion : 0, gait.grade);
  const { hipTurn, shoulderTurn, roll, shift } = motion;
  const lean=motion.lean+(gesture?.tilt??0);
  // Rotations accumulate along hips -> spine -> chest -> neck -> head.
  // Split counter-rotation between spine and chest and stabilize the gaze.
  const reading = gait.home?.action === 'read';
  const twist = shoulderTurn - hipTurn;
  hips.rotation.set(0, hipTurn, roll);
  spine.rotation.set(lean*.48, twist*.45, -roll*.76);
  neck.rotation.x = -lean*.87;
  neck.rotation.y = -shoulderTurn * .75 + (gesture?.yaw ?? 0) + (gesture?.look ?? 0);
  if (useChair) {
    poseCozyWheelchair(rig, scale, gait, umbrella);
    model.updateMatrixWorld(true);
    return true;
  }
  hips.position.copy(start);
  const crouch = gait.gesture?.crouch ?? 0;
  const settle = mode === 'seat' ? (gait.sit ?? 1) : 1;
  const weightShift=mode==='seat'?.15*Math.sin(settle*Math.PI):0;
  chest.rotation.set((crouch ? .26*crouch : mode === 'bike' ? .21 : mode === 'chair' ? .06 : reading ? .085 : lean*.52)
    +weightShift-.009*breath,
    twist * .55 + (gesture?.salute??0), (gait.gesture?.lean ?? 0) - roll*.48);
  head.rotation.x = mode === 'bike' ? -.11 : mode === 'seat' ? -.045 : walk ? .018 * Math.sin(gait.phase) * gait.motion : 0;
  head.rotation.x += (gait.gesture?.pitch ?? 0) + (reading ? .23 : 0);
  const sit = mode === 'seat' || mode === 'chair' || mode === 'bike';
  if(mode==='seat' && gait.seatHeight!=null){
    // Bring the underside of the trousers to the actual bench or cushion.
    const target=rig.ground+gait.seatHeight/scale+.078;
    hips.position.y+=settle*(target-start.y);
    head.rotation.x-=.65*weightShift;
  }else if (sit) hips.position.y -= .095 * settle;
  else if (walk) {
    hips.position.x += shift;
    hips.position.y += stride(rig, gait, bodySize, feet, motion) - .07*crouch/rig.scale;
  }
  else if (mode === 'rest') hips.position.y += .12;
  for (const [side, leg] of rig.legs.entries()) {
    const swing = walk ? leg.step.swing*(gait.style?.swing??1) : 0;
    const foot = leg.foot;
    let y = foot.y, z = foot.z, pitch = 0, x = foot.x;
    if (walk) {
      ({x,y,z,pitch} = leg.target);
    } else if (mode === 'bike') {
      const phase = gait.pedal + side * Math.PI;
      y = (.155 + Math.sin(phase) * .074) / rig.scale;
      z = (.041 + Math.cos(phase) * .081) / rig.scale;
    } else if (sit) {
      // High sofas leave the shoes hanging naturally above the rug.
      if(mode==='seat' && gait.seatHeight!=null)y+=Math.max(0,gait.seatHeight-.234)*settle/scale;
      else y += mode === 'chair' ? .092 : 0;
      z += mode === 'chair' ? .15 : .171 * settle / rig.scale;
    } else if (mode === 'rest') y += .12;
    leg.solve(x, y, z, pitch);
    const shoulder = rig.shoulder[side];
    const arm = rig.arms[side];
    const extent = rig.armLengths[side];
    const right = side === 0 ? 1 : -1;
    const hold = mode === 'umbrella' && side === 0;
    // Arc around the shoulder, with a relaxed elbow on the forward swing.
    const bend = hips.position.z - shoulder.x*shoulderTurn + (mode === 'bike' ? .20 : mode === 'chair' ? .12 :
      sit ? .09 : .040 + swing*.83 + lean*.14);
    const down = mode === 'bike' ? extent*.64 : sit ? extent*.72 :
      extent*.92 - swing*swing*1.74 - Math.max(0,swing)*.17;
    const up = hips.position.y-start.y - shoulder.x*roll*.24;
    const handX = shoulder.x + right*.054 + shift;
    if (hold) {
      // Let the wrist absorb some of the step so that the canopy stays steady.
      arm.solve(.216/rig.scale+.30*shift,rig.ground+.506/rig.scale+.21*up,
        .128/rig.scale+.043*swing,null,umbrellaElbow);
    }
    else if (side === 0 && (gait.gesture?.lift || gait.gesture?.reach)) {
      const target = gestureHand(gait.gesture, handX, shoulder.y - down + up,
        bend, shoulder.y, rig.scale);
      arm.solve(target.x, target.y, target.z);
    } else if (gait.home?.playing) {
      const catchBall = Math.cos((gait.home.elapsed-8)*Math.PI)*(gait.home.guest?-1:1);
      arm.solve(right*.098/rig.scale,rig.ground+(.45+.06*catchBall)/rig.scale,(.195+.068*catchBall)/rig.scale);
    }
    else if(side===0 && gait.gesture?.dining){
      const wrist=supperReach(gait.gesture);
      arm.solve(wrist.x/scale,rig.ground+wrist.y/scale,wrist.z/scale);
    }else if(gait.home?.action==='computer'||gait.home?.action==='plant'){
      const wrist=deskReach(gait.home,right);
      arm.solve(wrist.x/scale,rig.ground+wrist.y/scale,wrist.z/scale);
    }
    else if (gait.home?.action === 'collect' || gait.home?.action === 'meal' || gait.home?.action === 'read') {
      const { action, gesture } = gait.home;
      const reach = action === 'collect' ? .22 + .075*gesture : .18;
      const lift = action === 'meal' && side === 0 ? .134*gesture : 0;
      const seatRise = action==='collect'?0:Math.max(0,(gait.seatHeight??0)-.234)*settle/scale;
      arm.solve(right*.113/rig.scale,rig.ground+((action==='collect'?.45:.327)+lift)/rig.scale + seatRise,
        (reach-lift*.65)/rig.scale);
    }
    else if (mode === 'seat') arm.solve(right * .128 / rig.scale,
      (shoulder.y - extent * .92) * (1 - settle) + (rig.ground + .279 / rig.scale) * settle,
      .035 + (.144 / rig.scale - .035) * settle);
    else arm.solve(handX, shoulder.y - down + up, bend);
  }
  model.updateMatrixWorld(true);
}

import { Matrix4, MathUtils, Object3D, Quaternion, Vector3 } from 'three';

function pointIn(root, object, result = new Vector3()) {
  return root.worldToLocal(object.getWorldPosition(result));
}

export function endOfLimb(root, bone, worldOffset) {
  const tip = new Object3D();
  const end = root.localToWorld(pointIn(root, bone).add(worldOffset));
  tip.position.copy(bone.worldToLocal(end));
  bone.add(tip);
  return tip;
}

// The position goal and knee direction are defined in the character's axes.
// Original joint rotations, bind poses and segment lengths remain intact.
export function makeLimb(root, upper, lower, tip, kneeDirection) {
  const a = lower.position.length(), b = tip.position.length();
  const upperRest = upper.quaternion.clone(), lowerRest = lower.quaternion.clone(), tipRest = tip.quaternion.clone();
  const upperAxis = lower.position.clone().normalize().applyQuaternion(upperRest);
  const lowerAxis = tip.position.clone().normalize().applyQuaternion(lowerRest);
  const footAtRest = pointIn(root, tip);
  const footRotation = root.getWorldQuaternion(new Quaternion()).invert().multiply(tip.getWorldQuaternion(new Quaternion()));
  const inverse = new Matrix4(), goal = new Vector3(), direction = new Vector3(), bend = new Vector3();
  const knee = new Vector3(), world = new Vector3(), rotation = new Quaternion(), wanted = new Quaternion();
  const xAxis = new Vector3(1, 0, 0), scale = new Vector3();

  return {
    foot: footAtRest,
    socket: pointIn(root, upper),
    span: a+b,
    solve(x, y, z, pitch = null, pole = kneeDirection) {
      // Refresh the chain from the scene root only once. Calling worldToLocal
      // or getWorldQuaternion per joint also recomputes every ancestor.
      const parent = upper.parent;
      parent.updateWorldMatrix(true, false);
      world.set(x,y,z).applyMatrix4(root.matrixWorld);
      goal.copy(world).applyMatrix4(inverse.copy(parent.matrixWorld).invert());
      direction.subVectors(goal, upper.position);
      const length = direction.length();
      const distance = MathUtils.clamp(length, Math.abs(a - b) + .0002, a + b - .0002);
      direction.divideScalar(length || 1);
      bend.copy(pole).transformDirection(root.matrixWorld);
      parent.matrixWorld.decompose(goal, rotation, scale);
      rotation.invert();
      bend.applyQuaternion(rotation).addScaledVector(direction, -bend.dot(direction)).normalize();
      const along = (a * a + distance * distance - b * b) / (2 * distance);
      knee.copy(direction).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along))).normalize();
      upper.quaternion.copy(rotation.setFromUnitVectors(upperAxis, knee).multiply(upperRest));
      upper.updateWorldMatrix(false, false);
      goal.copy(world).applyMatrix4(inverse.copy(upper.matrixWorld).invert()).sub(lower.position).normalize();
      lower.quaternion.copy(rotation.setFromUnitVectors(lowerAxis, goal).multiply(lowerRest));
      if (pitch !== null) {
        lower.updateWorldMatrix(false, false);
        lower.matrixWorld.decompose(goal, rotation, scale);
        root.matrixWorld.decompose(goal, wanted, scale);
        wanted.multiply(tip.quaternion.setFromAxisAngle(xAxis, pitch)).multiply(footRotation);
        tip.quaternion.copy(rotation.invert().multiply(wanted));
      } else tip.quaternion.copy(tipRest);
    }
  };
}

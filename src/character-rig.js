import { MathUtils, Object3D, Quaternion, Vector3 } from 'three';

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
  const goal = new Vector3(), start = new Vector3(), direction = new Vector3(), bend = new Vector3();
  const knee = new Vector3(), world = new Vector3(), rotation = new Quaternion(), wanted = new Quaternion();
  const xAxis = new Vector3(1, 0, 0);

  return {
    foot: footAtRest,
    socket: pointIn(root, upper),
    span: a+b,
    solve(x, y, z, pitch = null, pole = kneeDirection) {
      upper.quaternion.copy(upperRest);
      lower.quaternion.copy(lowerRest);
      tip.quaternion.copy(tipRest);
      root.localToWorld(world.set(x, y, z));
      const parent = upper.parent;
      parent.worldToLocal(goal.copy(world));
      start.copy(upper.position);
      direction.subVectors(goal, start);
      const distance = MathUtils.clamp(direction.length(), Math.abs(a - b) + .0002, a + b - .0002);
      direction.normalize();
      bend.copy(pole).transformDirection(root.matrixWorld);
      parent.getWorldQuaternion(rotation).invert();
      bend.applyQuaternion(rotation).addScaledVector(direction, -bend.dot(direction)).normalize();
      const along = (a * a + distance * distance - b * b) / (2 * distance);
      knee.copy(direction).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along))).normalize();
      upper.quaternion.copy(upperRest).premultiply(rotation.setFromUnitVectors(upperAxis, knee));
      upper.worldToLocal(goal.copy(world));
      goal.sub(lower.position).normalize();
      lower.quaternion.copy(lowerRest).premultiply(rotation.setFromUnitVectors(lowerAxis, goal));
      if (pitch !== null) {
        lower.getWorldQuaternion(rotation).invert();
        root.getWorldQuaternion(wanted);
        wanted.multiply(tip.quaternion.setFromAxisAngle(xAxis, pitch)).multiply(footRotation);
        tip.quaternion.copy(rotation).multiply(wanted);
      }
    }
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { mapSkeleton, poseMapSide } from '../src/map-skeleton.js';
import { bodyStep, humanStep } from '../src/human-gait.js';

test('map joints stay attached and retain bone lengths throughout each pose', () => {
  const sides = mapSkeleton();
  for (const mode of ['walk', 'umbrella', 'seat', 'chair', 'bike', 'rest']) {
    for (let i = 0; i < 120; i++) {
      const phase = i / 120 * Math.PI * 2;
      const motion = bodyStep(phase, 1);
      for (const rig of sides) {
        const step = humanStep(phase, rig.side, 1, .78 / 1.45);
        poseMapSide(rig, mode, { pedal: phase }, motion, { reach: step.reach, offset: 0 }, step, i < 60);
        for (const [chain, upper, lower] of [[rig.arm, .176, .149], [rig.leg, .184, .186]]) {
          assert.ok(Math.abs(chain.root.distanceTo(chain.joint) - upper) < 1e-6, mode);
          assert.ok(Math.abs(chain.joint.distanceTo(chain.end) - lower) < 1e-6, mode);
          assert.ok(chain.end.x * rig.side > 0);
        }
        if (mode === 'walk' && step.stance) assert.ok(rig.leg.end.y >= .046);
      }
      if (mode === 'bike') assert.ok(Math.abs(sides[0].leg.end.y + sides[1].leg.end.y - .31) < .001);
    }
  }
});

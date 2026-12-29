import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityArt } from '../src/activity-art.js';
import { urbanPlots } from '../src/city-beautification.js';
import { districtPlots, layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { groundById } from '../src/islands.js';
import { footPath } from '../src/routes.js';
import { activity, additions, prepareActivity } from '../src/scene-activities.js';
import { extras } from '../src/scene-routine.js';
import { footwayWidth, overlapsCorridor } from '../src/street-layout.js';
import { gatePiers } from '../src/entrances.js';

const campus = groundById.get('soochow');
const cast = extras.concat(additions).filter(actor => actor.island === campus.id);

test('campus gate piers clear the courtyard, stairs, accessible route and street actors', () => {
  const constraints = layoutConstraints(campus);
  constraints.boxes.push(districtPlots.soochow, ...urbanPlots.soochow.map(p => [...p.local, ...p.size]));
  assert.equal(gatePiers.length, 2);
  for (const { local: [x,z], size: [w,d] } of gatePiers) {
    assert.ok(publicPlotFits(campus, [x,z,w,d], constraints), `pier at ${x},${z}`);
    const corners = [[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v]) => [x+u*w/2,z+v*d/2]);
    function checkPath(path, width, name) {
      for (const [i,point] of path.entries()) {
        const line = [path[i-1] ?? point, point];
        assert.ok(!overlapsCorridor(corners, { line, width }), `${name} by pier ${x},${z}`);
      }
    }
    for (const ramp of [false,true]) {
      const path = footPath('campus', 'soochow:3', true, ramp);
      assert.ok(path.length > 2);
      checkPath(path.map(p => [p.x-campus.x,p.z-campus.z]), footwayWidth, ramp ? 'ramp' : 'stairs');
    }
    for (const actor of cast) {
      checkPath(prepareActivity(actor)?.path ?? actor.points, .70, actor.id);
    }
  }
});

test('the student can open the umbrella, turn and walk back without clipping a pier', () => {
  const student = cast.find(actor => actor.job?.action === 'shelter');
  const job = prepareActivity(student);
  // Sample the canopy drawn by the actual prop, including its offset from the hand.
  let pose, widest = 0, clearance = Infinity;
  const art = activityArt({
    ball: 'canopy',
    put(shape, color, dx, y, dz, diameter) {
      if (shape !== 'canopy') return;
      const c = student.scale*Math.cos(pose.angle), s = student.scale*Math.sin(pose.angle);
      const x = pose.x + c*dx + s*dz, z = pose.z - s*dx + c*dz;
      const radius = student.scale*diameter/2;
      widest = Math.max(widest, radius);
      for (const { local: [px,pz], size: [w,d] } of gatePiers) {
        const distance = Math.hypot(Math.max(0,Math.abs(x-px)-w/2), Math.max(0,Math.abs(z-pz)-d/2));
        clearance = Math.min(clearance, distance-radius);
      }
    }
  });
  // The trip straddles the clock wrap, with the turn at the far end.
  const fps = 60, halfTrip = Math.ceil(job.away * fps / 2);
  for (let frame = -halfTrip; frame <= halfTrip; frame++) {
    pose = activity(student, job, student.departure + frame/fps, false, null, { hour: 10, rain: true });
    assert.ok(!pose.hidden);
    art.pose(pose, student);
  }
  assert.ok(widest > .5);
  assert.ok(clearance > .05, `umbrella clearance ${clearance}`);
});

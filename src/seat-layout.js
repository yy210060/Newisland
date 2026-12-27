// Seat centres in building coordinates. Positive facing looks along +Z.
export function seatsFor(id, w, d) {
  const sides = [-1, 1];
  switch (id) {
    case 'park':
    case 'garden': return [-1, 1, 0].map(side => [side * w * .26, .8, -1]);
    case 'airport': return sides.flatMap(side => [0, -1, 1].map(i => [side * w * .28 + i * .56, -.46, 1]));
    // Leave a cross aisle inside the recessed school entrance.
    case 'school': return [-.30, -1.12].flatMap(z => [-w * .28, 0, w * .28].map(x => [x, z, -1]));
    case 'hospital': return [d * .16, -d * .13].flatMap(z => sides.map(s => [-w * .28 + s * .49, z, 1]));
    case 'market': return sides.flatMap(s => sides.map(i => [s * w * .34 + i * w * .062, d * .26 + .48, -1]));
    case 'office': return sides.map(s => [s * w * .26, d * .05 + .27, -1]);
    default: return [];
  }
}

// The class keeps five shared desks. The middle seat by the door is reserved
// for visitors, with two observer chairs beyond the left and right desks.
export function schoolSeating(width) {
  const desks=seatsFor('school',width);
  const observers=[-1,1].map(side=>[width*.427*side,-1.13,1]);
  const [visitor]=desks.splice(1,1);
  return {pupils:desks,observers,residents:[visitor,...observers]};
}

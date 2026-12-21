// Local centre lines only. No transport graph edges until crossings and
// turnarounds are designed. One-way clear width plus two planting setbacks.
const alignments = {
  'housing-services-island': [[-2,-6],[5.5,-6]],
  'mall-island': [[.5,0],[7,0]],
  'learning-island': [[-5.75,1],[3.5,1]],
  'care-island': [[4.25,-5],[4.25,-.5]],
  'leisure-island': [[-1.25,-7.75],[-1.25,1.75]],
  'airport-island': [[-3.5,-5.25],[.75,-5.25]]
};

export function scooterReserve(id) {
  const line = alignments[id];
  if (!line) return null;
  const width = 1.5, buffer = .25;
  const [[x,z],[u,v]] = line;
  const clearance = width + 2*buffer;
  return {line, width, buffer, local:[(x+u)/2,(z+v)/2],
    size:[Math.abs(u-x)+clearance,Math.abs(v-z)+clearance]};
}

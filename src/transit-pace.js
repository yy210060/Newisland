// Cubic start and stop with a unit slope at the joins. Preserve every timetable
// landmark in the cruise section, including the old through-station time.
export function transitPace(t) {
  const edge = .12;
  const d = Math.min(t, 1 - t);
  if (d >= edge) return t;
  const u = Math.max(0, d) / edge;
  const offset = edge * u * u * (2 - u);
  return t < .5 ? offset : 1 - offset;
}

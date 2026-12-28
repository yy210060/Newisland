import { footPath, pathDistance } from './routes.js';

const cache = new WeakMap();
export const bikeTopSpeed = 2.4;
export const bikeCornerSpeed = 1.2;

export function bikeProfile(path, narrow = false) {
  if (cache.has(path)) {
    const cached = cache.get(path);
    if (cached.narrow === narrow) return cached;
  }
  let distance = 0, time = 0;
  const segments = [];
  const slow = (a, b) => Math.abs(b.y - a.y) > a.distanceTo(b) * .42;
  const turn = at => {
    if (at < 1 || at >= path.length - 1) return true;
    const [a, b, c] = [path[at - 1], path[at], path[at + 1]];
    if (slow(a, b) || slow(b, c) || a.distanceTo(b) < 1.9 || b.distanceTo(c) < 1.9) return true;
    const ax = b.x - a.x, az = b.z - a.z, bx = c.x - b.x, bz = c.z - b.z;
    return (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1) < .78;
  };
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const length = from.distanceTo(to);
    if (length < .001) continue;
    const edge = Math.min(.95, length / 2);
    const entry = turn(i - 1), exit = turn(i);
    const speed = Math.min(bikeTopSpeed, Math.sqrt(bikeCornerSpeed ** 2 + 4.5 * edge));
    const add = (size, startSpeed, endSpeed = startSpeed) => {
      if (size <= .0001) return;
      const duration = size * 2 / (startSpeed + endSpeed);
      segments.push({ distance, time, end: time + duration, speed: startSpeed, acceleration: (endSpeed - startSpeed) / duration });
      time += duration;
      distance += size;
    };
    if (narrow || slow(from, to)) add(length, bikeCornerSpeed);
    else {
      if (entry) add(edge, bikeCornerSpeed, speed);
      add(length - edge * (Number(entry) + Number(exit)), entry || exit ? speed : bikeTopSpeed);
      if (exit) add(edge, speed, bikeCornerSpeed);
    }
  }
  const profile = { segments, distance, time, narrow };
  cache.set(path, profile);
  return profile;
}

export function bikeProgress(path, progress, duration, narrow) {
  const { segments, distance, time } = bikeProfile(path, narrow);
  if (!distance || progress >= 1) return 1;
  const t = Math.max(0, progress) * Math.min(time, duration);
  // Raised entrances add a short walk to the fixed commute window. Blend
  // the normal clock with travel at the speed cap, preserving the position
  // of every turn instead of jumping the remaining distance at arrival.
  const cap = narrow ? bikeCornerSpeed : bikeTopSpeed;
  const fastest = distance / cap;
  if (duration <= fastest) return Math.max(0, progress);
  const weight = duration < time ? (time - duration) / (time - fastest) : 0;
  const clock = 1 - weight, pace = weight / cap;
  let low = 0, high = segments.length;
  while (low + 1 < high) {
    const mid = (low + high) >> 1, segment = segments[mid];
    if (segment.time * clock + segment.distance * pace <= t) low = mid;
    else high = mid;
  }
  // Solve the blended clock on this constant-acceleration segment.
  const segment = segments[low];
  const remaining = t - segment.time * clock - segment.distance * pace;
  const rate = clock + segment.speed * pace;
  const elapsed = 2 * remaining / (rate + Math.sqrt(rate * rate + 2 * segment.acceleration * pace * remaining));
  return (segment.distance + elapsed * (segment.speed + segment.acceleration * elapsed / 2)) / distance;
}

export function requiredCommute(from, to, homePhase, narrow) {
  // Fastest legal travel before easing. bikeProgress spends any time above
  // this floor slowing into bends. The fixed ledger slots remain independent.
  const path = footPath(from, to, false);
  const distance=pathDistance(path);
  const minTravel = distance < 22 ? 9 : distance / (narrow ? bikeCornerSpeed : bikeTopSpeed);
  return Math.ceil((minTravel + (homePhase ? 7 : 0)) * 1000);
}

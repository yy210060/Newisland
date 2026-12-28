// Wind is reported as the direction of origin, clockwise from north (world -Z).
export function windAngle(data) {
  const bearing = Number.isFinite(data?.windDirection) ? data.windDirection : 253;
  return (bearing + 180) * Math.PI / 180;
}

export function downwind(data, target) {
  const a = windAngle(data);
  return target.set(Math.sin(a), -Math.cos(a));
}

export function windStrength(data) {
  return Math.min(1.65, Math.max(0, Number.isFinite(data?.wind) ? data.wind : 7) * .105);
}

// Share one travelling gust front across flags, crowns and hanging cloth.
export const gustFrequency = .17;
export const gustClock = (seconds, strength) => seconds * (.8 + .35 * strength);
export const gustAt = phase => .68 + .22 * Math.sin(phase) + .10 * Math.sin(phase * 1.83 + .7);

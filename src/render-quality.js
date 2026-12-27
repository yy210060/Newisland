// Physical pixel budgets include supersampling. Geometry, sight lines and
// interactive targets stay identical at every quality level.
const presets = {
  eco:      { fps: 24, mobileFps: 24, shadow: 0,    maxPixels: 1450000 },
  standard: { fps: 60, mobileFps: 30, shadow: 1024, maxPixels: 4200000 },
  fine:     { fps: 60, mobileFps: 45, shadow: 1536, maxPixels: 6200000 },
  ultra:    { fps: 60, mobileFps: 60, shadow: 2048, maxPixels: 8500000 }
};

export function qualityName(name) {
  return Object.hasOwn(presets, name) ? name : 'standard';
}

export function renderBudget(name, compact) {
  const preset = presets[qualityName(name)];
  return { ...preset, interval: 1000 / (compact ? preset.mobileFps : preset.fps) };
}

export function resolution(name, compact, near, inside, density, area) {
  const preset = presets[qualityName(name)];
  let ratio;
  if (name === 'eco') ratio = Math.min(1, density) * (compact ? .70 : .9);
  else if (name === 'ultra') ratio = Math.min(compact ? 2.25 : 2.5, Math.max(1.6, density));
  else if (name === 'fine') ratio = Math.min(compact ? 1.6 : 2, Math.max(1.25, density));
  else {
    const compactScale = inside ? .94 : near ? .74 : .86;
    ratio = Math.min(density, compact ? 1.5 : near ? 2 : 1.75) * (compact ? compactScale : 1);
  }
  return Math.min(ratio, Math.sqrt(preset.maxPixels / Math.max(1, area)));
}

// A pending animation or resident refresh must never advance the deadline
// faster than the screen clock. Drop missed frames instead of catching up.
export function frameDeadline(now, due, interval) {
  if (now + .5 < due) return null;
  return due + interval <= now + .5 ? now + interval : due + interval;
}

// Always apply the final scale, even if the entire transition occurred offscreen.
export function unfoldExhibits(children, elapsed) {
  let complete = true;
  for (const [index, item] of children.entries()) {
    const t = Math.min(1, Math.max(0, (elapsed - index * 95) / 440));
    item.scale.setScalar(.08 + .92 * (1 - (1 - t) ** 3));
    if (t < 1) complete = false;
  }
  return complete;
}

// Rasterise in island units so the same corner radius works at both mask
// resolutions. Positive distance is inside. One field gives three nested
// contours, keeping the trim continuous through forks and changes of width.
export function paintFootways(target, side, extent, walks, margin = .16) {
  const unit = 2 * extent / side;
  const origin = -extent + unit / 2;
  const count = side * side;
  const nearest = new Float32Array(count);
  const rounded = new Float32Array(count);
  const normalX = new Int8Array(count), normalZ = new Int8Array(count);
  const reach = .86; // store distances shifted by reach, reserving 0 for empty
  const first = value => Math.max(0, Math.ceil((value - origin) / unit));
  const last = value => Math.min(side - 1, Math.floor((value - origin) / unit));

  function segment([ax,az], [bx,bz], r0, r1, taper, round) {
    const dx = bx - ax, dz = bz - az;
    const inv = 1 / (dx*dx + dz*dz || 1);
    const slope = taper ? 1 / (Math.sqrt(inv) * taper) : 1;
    const pad = Math.max(r0,r1) + reach;
    const left = first(Math.min(ax,bx)-pad), right = last(Math.max(ax,bx)+pad);
    const top = first(Math.min(az,bz)-pad), bottom = last(Math.max(az,bz)+pad);
    for (let row = top; row <= bottom; row++) {
      const z = origin + row * unit - az;
      for (let col = left; col <= right; col++) {
        const x = origin + col * unit - ax;
        const t = Math.min(1, Math.max(0, (x*dx + z*dz) * inv));
        const u = x - t*dx, v = z - t*dz;
        const distance = Math.sqrt(u*u + v*v);
        const blend = Math.min(1, t*slope);
        const radius = r0 + (r1-r0) * blend*blend*(3-2*blend);
        const score = reach + radius - distance;
        if (score <= 0) continue;
        const i = row * side + col, prior = nearest[i];
        const nx = u / (distance || 1), nz = v / (distance || 1);
        // A bounded smooth union only on inward corners. Matching normals
        // (straight continuations) and opposed ones (parallel lanes) stay put.
        // Always compare the raw distances, never accumulate repeated flares.
        if (round && prior && Math.max(prior,score) < reach + .24) {
          const dot = (normalX[i]*nx + normalZ[i]*nz)/127;
          const k = .94 * Math.min(1, (1-dot)*1.5, (1+dot)*5);
          const overlap = k - Math.abs(prior - score);
          if (overlap > 0) {
            const join = Math.max(prior,score) + overlap*overlap/(4*k);
            if (join > rounded[i]) rounded[i] = join;
          }
        }
        if (score > prior) {
          nearest[i] = score;
          normalX[i] = Math.round(nx * 127);
          normalZ[i] = Math.round(nz * 127);
        }
      }
    }
  }

  for (const {lines, width, entryWidth = width, taper} of walks) for (const line of lines) {
    // The ring is already a continuous curve, sampled into short segments.
    const round = line[0] !== line.at(-1);
    for (let j = 1; j < line.length; j++) {
      segment(line[j-1], line[j], entryWidth/2, width/2, taper, round);
    }
  }
  const mask = d => Math.round(255 * Math.max(0, Math.min(1, .5 + d / unit)));
  for (let i = 0; i < count; i++) {
    if (!nearest[i]) continue;
    const depth = Math.max(nearest[i], rounded[i]) - reach;
    target[i*4+1] = mask(depth - .115);
    target[i*4+2] = mask(depth);
    target[i*4+3] = mask(depth + margin);
  }
}

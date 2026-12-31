import { Vector3 } from 'three';

const projected = new Vector3();
const controlsSelector = '.lens-dock, #nearby-actions, .map-overview, #relay-open, .join-map, .map-header-actions, .promo-strip, .map-footer > *, .tool-dock, #tool-panel:not([hidden]), .map-context-bar, #index:not([hidden])';
const clearance = 3;
function displacementGrid(xLimit, yLimit, dx, dy) {
  const grid = [];
  for (let y = -yLimit; y <= yLimit; y += dy) {
    for (let x = -xLimit; x <= xLimit; x += dx) grid.push([x, y]);
  }
  return grid.sort(([ax, ay], [bx, by]) => ax ** 2 + ay ** 2 - bx ** 2 - by ** 2);
}
const offsets = displacementGrid(42, 42, 3, 3);

function overlaps(a, b) {
  return a.x < b.x + b.w + clearance && a.x + a.w + clearance > b.x &&
    a.y < b.y + b.h + clearance && a.y + a.h + clearance > b.y;
}

function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function screenHull(points, project) {
  const sorted = points.map(project).filter(point => Math.abs(point.depth) <= 1)
    .sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return null;
  const half = ordered => {
    const hull = [];
    for (const point of ordered) {
      while (hull.length >= 2 && cross(hull.at(-2), hull.at(-1), point) <= 0) hull.pop();
      hull.push(point);
    }
    return hull.slice(0, -1);
  };
  const vertices = [...half(sorted), ...half([...sorted].reverse())];
  if (vertices.length < 3) return null;
  const x = sorted[0].x, y = Math.min(...vertices.map(point => point.y));
  return { x, y, w: sorted.at(-1).x - x, h: Math.max(...vertices.map(point => point.y)) - y, vertices };
}

export function coversLand(box, hull) {
  if (!overlaps(box, hull)) return false;
  // Separating axes for the island hull and a padded rectangle.
  const x = box.x - clearance, y = box.y - clearance;
  const right = box.x + box.w + clearance, bottom = box.y + box.h + clearance;
  const corners = [{ x, y }, { x: right, y }, { x: right, y: bottom }, { x, y: bottom }];
  return hull.vertices.every((point, i) =>
    corners.some(corner => cross(point, hull.vertices[(i + 1) % hull.vertices.length], corner) >= 0));
}

function edgeDistanceSquared(box, { x, y }) {
  const dx = Math.max(box.x - x, x - box.x - box.w, 0);
  const dy = Math.max(box.y - y, y - box.y - box.h, 0);
  return dx * dx + dy * dy;
}

function closestShore(points, box, limit) {
  let closest, distance = limit ** 2;
  for (const { point, screen } of points) {
    const next = edgeDistanceSquared(box, screen);
    if (next <= distance) { closest = point; distance = next; }
  }
  return closest;
}

// A connector can miss a neighbouring label even when their bounding boxes
// overlap. Test both screen axes and the connector normal, with room for its
// high-contrast outline. Coordinates are doubled to avoid midpoint objects.
export function crossesPin(box, x, y, dx, dy) {
  const u = 2 * (box.x - x) + box.w - dx, v = 2 * (box.y - y) + box.h - dy;
  const w = box.w + 4, h = box.h + 4;
  return Math.abs(u) <= w + Math.abs(dx) && Math.abs(v) <= h + Math.abs(dy) &&
    Math.abs(u * dy - v * dx) <= w * Math.abs(dy) + h * Math.abs(dx);
}

function drawLeader(button, box, anchor, limit, pins) {
  const x = Math.min(box.w, Math.max(0, anchor.x - box.x));
  const y = Math.min(box.h, Math.max(0, anchor.y - box.y));
  const dx = anchor.x - box.x - x, dy = anchor.y - box.y - y;
  const length = Math.hypot(dx, dy);
  const clear = length > 5 && length <= limit &&
    !pins.some(pin => pin !== box && crossesPin(pin, box.x + x, box.y + y, dx, dy));
  button.style.setProperty('--leader-length', `${clear ? length : 0}px`);
  button.style.setProperty('--leader-x', `${x}px`);
  button.style.setProperty('--leader-y', `${y}px`);
  button.style.setProperty('--leader-angle', `${Math.atan2(dy, dx)}rad`);
}

function labelBox({ x, y }, { dx, dy, w, h }) {
  return { x: x + dx - w / 2, y: y + dy - h / 2, w, h };
}

function onScreen({ x, y, depth }, width, height) {
  return x >= 0 && x <= width && y >= 0 && y <= height && Math.abs(depth) <= 1;
}

function containsPoint(hull, x, y) {
  return hull?.vertices.every((point, i) => cross(point, hull.vertices[(i + 1) % hull.vertices.length], { x, y }) >= 0);
}

function setPinSize(button, mode) {
  button.classList.toggle('compact-pin', mode !== 'full');
  button.classList.toggle('tight-pin', mode === 'tight');
}

// Fit signed facilities and bridges around permanent labels in both languages.
// Measure only when the camera has settled, never during a drag.
function positionPlaces(labels, project, width, height, occupied) {
  const places = [], positioned = [];
  for (const label of labels) {
    if (label.userData.permanent || !label.visible) continue;
    const p = project(label.position), button = label.element;
    if (!onScreen(p, width, height)) continue;
    const { width: w, height: h } = button.getBoundingClientRect();
    if (w && h) places.push({ label, button, p, w, h });
  }
  // Buildings take precedence over connecting bridges. The destination
  // remains clickable in the scenery even if its name will not fit yet.
  places.sort((a, b) => Number(a.button.classList.contains('bridge-pin')) -
    Number(b.button.classList.contains('bridge-pin')));
  for (const { label, button, p, w, h } of places) {
    const x = p.x - label.center.x * w, y = p.y - label.center.y * h;
    const found = offsets.find(([dx, dy]) => {
      const box = { x: x + dx, y: y + dy, w, h };
      if (box.x < 2 || box.y < 2 || box.x + w > width - 2 || box.y + h > height - 2) return false;
      if (occupied.some(other => overlaps(box, other))) return false;
      occupied.push(box);
      return true;
    });
    button.style.visibility = found ? '' : 'hidden';
    if (found) {
      button.style.left = found[0] + 'px';
      button.style.top = found[1] + 'px';
      positioned.push({ label, dx: x - p.x + found[0], dy: y - p.y + found[1], w, h });
    }
  }
  return positioned;
}

export function makeIslandLabelLayout(viewport, outlineGroups, longNames = false) {
  const map = viewport.parentElement;
  // Explore wider offsets only in a crowded view with full English names.
  const extended = longNames && displacementGrid(176, 132, 8, 6);
  const leaderLimit = (width, height) => longNames ? (width > height ? 102 : 84) : (width < 480 ? 24 : 28);
  const shores = new Map(outlineGroups.filter(({ id }) => id).map(({ id, land }) => [id, land]));
  let placements = new Map(), sites = [];
  let initialized = false, far = false;

  function solve(entries, project, rect, compact, labels) {
    const { width, height, left, top } = rect;
    const limit = leaderLimit(width, height);
    const controls = Array.from(map.querySelectorAll(controlsSelector), element => {
      const bounds = element.getBoundingClientRect();
      return { x: bounds.left - left, y: bounds.top - top, w: bounds.width, h: bounds.height };
    }).filter(item => item.w && item.h);
    const islands = entries.filter(({ source }) => onScreen(source, width, height));
    for (const entry of islands) {
      const land = shores.get(entry.islandId) ?? [];
      entry.hull = screenHull(land, project);
      entry.shore = land.map(point => ({ point, screen: project(point) }))
        .filter(({ screen }) => onScreen(screen, width, height));
      entry.sizes = new Map();
    }
    const phone = far && longNames && map.ownerDocument?.documentElement.hasAttribute('data-en-phone');
    const hub = islands.find(entry => entry.islandId === 'soochow');
    const area = ({ hull }) => hull ? hull.w * hull.h : 0;
    const priority = ({ islandId }) => islandId === 'soochow' ? 2 : islandId === 'plaza' ? 1 : 0;
    if (far && hub) {
      // Reserve the campus, then place labels north to south on each side.
      islands.sort((a, b) => Number(b === hub) - Number(a === hub) || a.source.y - b.source.y);
    } else {
      islands.sort((a, b) => priority(b) - priority(a) || area(a) - area(b));
    }

    function dimensions(entry, mode) {
      if (entry.sizes.has(mode)) return entry.sizes.get(mode);
      const sample = entry.button.cloneNode(true);
      sample.removeAttribute('style');
      Object.assign(sample.style, { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' });
      setPinSize(sample, mode);
      entry.button.parentElement.append(sample);
      const { width, height } = sample.getBoundingClientRect();
      sample.remove();
      const size = { w: Math.ceil(width), h: Math.ceil(height) };
      entry.sizes.set(mode, size);
      return size;
    }

    // At overview scale the title is often wider than the island. Try an outward
    // mooring on the nearest coast before covering the island with the text.
    // Only solve with a settled camera. Drags still reuse the last offsets.
    function* coastalPositions(entry, w, h, mode) {
      const {source, hull, shore} = entry;
      const side = source.x < hub.source.x ? -1 : 1;
      const start = side < 0 ? hull.x - w : hull.x + hull.w;
      const gap = longNames ? (width > height ? 38 : 17) : (width > height ? 21 : 12);
      const spread = Math.round(Math.max(-24, Math.min(24, (source.y - hub.source.y) * .3)));
      for (const inset of [gap, 0, -12]) {
        const x = Math.min(width - w - 5, Math.max(5, start + side * inset));
        for (let i = 0; i <= 24; i++) {
          const dy = spread + Math.ceil(i / 2) * (i % 2 ? -4 : 4);
          const box = { x, y: source.y + dy - h / 2, w, h };
          if (box.y < 4 || box.y + h > height - 4 || controls.some(item => overlaps(box, item))) continue;
          const cx = x + w / 2, cy = source.y + dy;
          if (islands.some(other => containsPoint(other.hull, cx, cy))) continue;
          const anchor = closestShore(shore, box, limit);
          if (anchor) yield { box, placement: { dx: cx - source.x, dy, w, h, anchor, mode } };
        }
      }
    }

    function* candidates(entry, mode, reuse) {
      const { islandId, source, label, hull } = entry;
      const { w, h } = dimensions(entry, mode);
      if (far && hub && hull) {
        if (entry === hub) {
          // Leave the central campus gate and roof visible above its name.
          const dy = hull.y + hull.h - source.y + h * .32;
          const box = labelBox(source, {dx:0, dy, w, h});
          if (box.x >= 3 && box.x + w <= width - 3 && box.y > 0 && box.y + h < height &&
              !controls.some(item => overlaps(box, item))) {
            yield { box, placement: {dx:0, dy, w, h, mode} };
          }
        } else yield* coastalPositions(entry, w, h, mode);
      }
      const previous = placements.get(islandId);
      const moves = longNames && (mode === 'tight' || phone) ? extended : offsets;
      const positions = reuse && previous?.mode === mode ? [[previous.dx, previous.dy], ...moves] : moves;
      for (const onIsland of [true, false]) {
        for (const [dx, dy] of positions) {
          const box = labelBox(source, { dx, dy, w, h });
          if (box.x < 2 || box.y < 2 || box.x + w > width - 2 || box.y + h > height - 2) continue;
          if (controls.some(item => overlaps(box, item))) continue;
          const x = source.x + dx, y = source.y + dy;
          if (Boolean(containsPoint(hull, x, y)) !== onIsland) continue;
          if (!onIsland && islands.some(other => other !== entry && containsPoint(other.hull, x, y))) continue;
          const anchor = onIsland ? null : closestShore(entry.shore, box, limit) ??
            (edgeDistanceSquared(box, source) <= limit ** 2 ? label.position : undefined);
          if (anchor !== undefined) yield { box, placement: { dx, dy, w, h, anchor, mode } };
        }
      }
    }

    function pack(modes, { reuse = true, allowMissing = false, order = islands } = {}) {
      const next = new Map(), occupied = [];
      for (const entry of order) {
        let placement;
        for (const mode of modes) {
          for (const option of candidates(entry, mode, reuse)) {
            if (occupied.some(box => overlaps(box, option.box))) continue;
            placement = option.placement;
            break;
          }
          if (placement) break;
        }
        if (!placement) {
          if (allowMissing) continue;
          return null;
        }
        next.set(entry.islandId, placement);
        occupied.push(labelBox(entry.source, placement));
      }
      return next;
    }

    function packCrowded() {
      if (longNames) {
        // The zoom controls occupy the upper left. Fill that corner first
        // when enlarged text has used up the space around the hub.
        const order = [...islands].sort((a, b) => a.source.x + a.source.y - b.source.x - b.source.y);
        const packed = pack(['tight'], { reuse: false, order });
        if (packed) return packed;
      }
      const options = islands.map(entry => ({ id: entry.islandId, list: [...candidates(entry, 'tight', false)] }));
      const next = new Map();
      let visits = 360;
      function fit(remaining) {
        if (!remaining.length) return true;
        if (--visits <= 0) return false;
        const [first, ...others] = remaining.sort((a, b) => a.list.length - b.list.length);
        for (const { box, placement } of first.list) {
          if (visits <= 0) break;
          next.set(first.id, placement);
          if (fit(others.map(item => ({ id: item.id, list: item.list.filter(option => !overlaps(box, option.box)) })))) return true;
        }
        next.delete(first.id);
        return false;
      }
      return fit(options) ? next : null;
    }

    // On very narrow screens mixing the two widths can push the last
    // labels past their neighbours. Give both sides an even track instead.
    const modes = phone ? (width < 360 ? ['tight'] : ['compact', 'tight'])
      : compact ? ['compact'] : ['full', 'compact'];
    placements = pack(modes) ??
      pack(['tight'], { reuse: false }) ?? packCrowded() ?? pack(['tight'], { allowMissing: true });
    for (const entry of islands) {
      const placed = placements.get(entry.islandId);
      if (placed) controls.push(labelBox(entry.source, placed));
    }
    sites = positionPlaces(labels, project, width, height, controls);
  }

  return {
    clear() {
      initialized = false;
      placements.clear();
      sites = [];
    },
    position(camera, labels, zoom, settled) {
      const rect = viewport.getBoundingClientRect();
      const { width, height } = rect;
      if (width < 10 || height < 10) return;
      const project = point => {
        projected.copy(point).project(camera);
        return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2, depth: projected.z };
      };
      const entries = Array.from(labels).filter(label => label.userData.permanent && label.visible).map(label => ({
        label, source: project(label.position), button: label.element, islandId: label.userData.islandId
      }));
      if (!initialized || settled) {
        far = far ? zoom < 1.18 : zoom <= 1.10;
        solve(entries, project, rect, far && (width < 480 || height < 450 || zoom < .92), labels);
        initialized = true;
      }

      const pins = [], leaders = [];
      for (const entry of entries) {
        const { button, source, islandId } = entry;
        const placement = placements.get(islandId);
        const visible = placement && onScreen(source, width, height);
        button.style.visibility = visible ? '' : 'hidden';
        if (!visible) continue;
        setPinSize(button, placement.mode);
        const boxWidth = `${placement.w}px`, boxHeight = `${placement.h}px`;
        if (button.style.width !== boxWidth) button.style.width = boxWidth;
        if (button.style.height !== boxHeight) button.style.height = button.style.minHeight = boxHeight;
        // Keep the layout offset separate from CSS2DRenderer's per-frame transform.
        const left = placement.dx + 'px', top = placement.dy + 'px';
        if (button.style.left !== left) button.style.left = left;
        if (button.style.top !== top) button.style.top = top;
        const box = labelBox(source, placement);
        pins.push(box);
        if (placement.anchor) leaders.push({ button, box, anchor: project(placement.anchor) });
        else button.style.setProperty('--leader-length', '0px');
      }
      if (!leaders.length) return;
      // Reproject already measured offsets during a drag. No DOM reads or
      // label displacement in response to a line crossing the text.
      for (const { label, dx, dy, w, h } of sites) {
        if (!label.visible) continue;
        const p = project(label.position);
        pins.push({ x: p.x + dx, y: p.y + dy, w, h });
      }
      const limit = leaderLimit(width, height);
      for (const { button, box, anchor } of leaders) drawLeader(button, box, anchor, limit, pins);
    }
  };
}

import { Vector3 } from 'three';

const projected = new Vector3();
const controlsSelector = '.map-overview, .map-header-actions, .promo-strip, .map-footer > *, .tool-dock, .map-context-bar, #index:not([hidden])';
const clearance = 3;
const offsets = [];
for (let dy = -42; dy <= 42; dy += 3) {
  for (let dx = -42; dx <= 42; dx += 3) offsets.push([dx, dy]);
}
offsets.sort(([ax, ay], [bx, by]) => ax ** 2 + ay ** 2 - bx ** 2 - by ** 2);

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

function drawLeader(button, box, anchor, limit) {
  const x = Math.min(box.w, Math.max(0, anchor.x - box.x));
  const y = Math.min(box.h, Math.max(0, anchor.y - box.y));
  const dx = anchor.x - box.x - x, dy = anchor.y - box.y - y;
  const length = Math.hypot(dx, dy);
  button.style.setProperty('--leader-length', `${length > 5 && length <= limit ? length : 0}px`);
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

export function makeIslandLabelLayout(viewport, outlineGroups) {
  const map = viewport.parentElement;
  const shores = new Map(outlineGroups.filter(({ id }) => id).map(({ id, land }) => [id, land]));
  let placements = new Map();
  let initialized = false, far = false;

  function solve(entries, project, rect, compact) {
    const { width, height, left, top } = rect;
    const limit = width < 480 ? 24 : 28;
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
    const area = ({ hull }) => hull ? hull.w * hull.h : 0;
    const priority = ({ islandId }) => islandId === 'soochow' ? 2 : islandId === 'plaza' ? 1 : 0;
    islands.sort((a, b) => priority(b) - priority(a) || area(a) - area(b));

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

    function* candidates(entry, mode, reuse) {
      const { islandId, source, label, hull } = entry;
      const { w, h } = dimensions(entry, mode);
      const previous = placements.get(islandId);
      const positions = reuse && previous?.mode === mode ? [[previous.dx, previous.dy], ...offsets] : offsets;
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

    function pack(modes, { reuse = true, allowMissing = false } = {}) {
      const next = new Map(), occupied = [];
      for (const entry of islands) {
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

    placements = pack(compact ? ['compact'] : ['full', 'compact']) ??
      pack(['tight'], { reuse: false }) ?? packCrowded() ?? pack(['tight'], { allowMissing: true });
  }

  return {
    clear() {
      initialized = false;
      placements.clear();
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
        solve(entries, project, rect, far && (width < 480 || height < 450 || zoom < .92));
        initialized = true;
      }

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
        if (placement.anchor) drawLeader(button, labelBox(source, placement), project(placement.anchor), width < 480 ? 24 : 28);
        else button.style.setProperty('--leader-length', '0px');
      }
    }
  };
}

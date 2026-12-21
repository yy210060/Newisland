import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundById } from '../src/islands.js';
import { urbanPlots } from '../src/city-beautification.js';
import { districtPlots, layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { plazaScreenPlot, airportSeatPlot } from '../src/streetscape-plan.js';

test('neighborhood details leave paths, landings, lots and existing public art clear', () => {
  const themes = new Set();
  for (const g of groundById.values()) {
    const constraints = layoutConstraints(g);
    const reserved = [...(urbanPlots[g.id] ?? [])];
    if (g.id === 'plaza') reserved.push(plazaScreenPlot);
    if (g.id === 'okinawa') reserved.push(airportSeatPlot);
    for (const p of reserved) constraints.boxes.push([...p.local, ...p.size]);
    if (districtPlots[g.id]) constraints.boxes.push(districtPlots[g.id]);
    const parts = [];
    const sites = buildPocketDetails({ part: (...args) => parts.push(args) }, g);
    assert.ok(sites.length && !themes.has(sites[0].kind), g.id);
    themes.add(sites[0].kind);
    for (const site of sites) {
      const footprint = [...site.local, ...site.size];
      assert.ok(publicPlotFits(g, footprint, constraints), g.id + ' ' + site.kind);
      constraints.boxes.push(footprint);
    }
    assert.ok(parts.length, g.id);
    for (const [shape, x, y, z, w, h, d, paint, tilt] of parts) {
      assert.ok(Number.isFinite(y) && paint && w > 0 && h > 0 && d > 0);
      const width = shape === 'hoop' ? w * 1.16 : w;
      const depth = shape === 'hoop' ? 0.16 * d : Math.abs(d * Math.cos(tilt)) + Math.abs(h * Math.sin(tilt));
      assert.ok(
        sites.some(
          ({ local: [cx, cz], size: [a, b] }) =>
            Math.abs(x - cx) + width / 2 <= a / 2 + 0.001 && Math.abs(z - cz) + depth / 2 <= b / 2 + 0.001
        ),
        g.id + ' ' + shape + ' outside reserved space'
      );
    }
  }
});

import { buildCityBeautification } from './city-beautification.js';
import { buildDistrictFeature } from './district-features.js';
import { buildPocketDetails } from './pocket-details.js';
import { places } from './places.js';
import { recreationFurniture } from './recreation-art.js';
import { elevation } from './terrain.js';
import { campusBed } from './campus-approach.js';
import { gatePiers } from './entrances.js';

// Project only the low parts of a fixture, never its whole reserved lot.
// Replay the placement functions once at map creation with a 2D drawing kit.
// Legs, posts and planter walls get a compact shadow. An awning above an
// open path does not turn into a rectangle on the pavement.
export function groundContacts(island, draw) {
  const kit = {
    lamp() {},
    part(shape, x, y, z, w, h, d, color, yaw = 0) {
      if (h < .05 || shape === 'hoop' || shape === 'basketNet') return;
      const gap = y - h / 2 - elevation(x, z, island);
      if (gap > .31 || gap < -.22) return;
      draw(x, z, w, d, yaw, shape !== 'box' && shape !== 'masonry');
    }
  };
  if (island.id === 'soochow') {
    for (const {local:[x,z], size:[w,d]} of [campusBed, ...gatePiers]) draw(x,z,w,d,0,false);
  }
  buildDistrictFeature(kit, island);
  buildCityBeautification(kit, island);
  buildPocketDetails(kit, island);
  for (const place of places) {
    if (place.island === island.id && ['park', 'court'].includes(place.model)) recreationFurniture(kit, place);
  }
}

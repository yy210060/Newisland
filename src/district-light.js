import { Color } from 'three';

// Linear colour temperatures shared by the window insets and wet paving.
// Keep the medical and transit districts cooler than homes and village shops.
const lantern = new Color('#ffb26b');
const desk = new Color('#ffda9e');
const office = new Color('#fff1d5');
const service = new Color('#dbf1ff');

export function districtLamp(area) {
  switch (area) {
    case 'red-tile-village': case 'okinawa': case 'housing': case 'housing-services-island':
    case 'indigenous': case 'harbor-island': case 'leisure-island':
      return lantern;
    case 'care-island': case 'airport-island': case 'civic-services-island': case 'migration':
      return service;
    case 'mall-island': case 'justice': case 'labor': case 'disability':
      return office;
    default:
      return desk;
  }
}

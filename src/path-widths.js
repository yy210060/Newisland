// Paving, placement exclusion zones and the bevelled kerbs share one section.
// The beach stays sandy. Small fishing quays and the memorial retain their scale.
export const footwayWidth=1.70;
export function walkWidths(id) {
  if (id==='okinawa'||id==='transitional-justice'||id==='beach-island'||id==='harbor-island')
    return {lane:1.26,loop:1.44};
  if (id==='mall-island') return {lane:1.85,loop:2.20};
  if (id==='soochow') return {lane:footwayWidth,loop:2.05};
  if (id==='red-tile-village') return {lane:1.50,loop:1.70};
  if (id==='care-island'||id==='learning-island'||id==='airport-island')
    return {lane:footwayWidth,loop:1.95};
  return {lane:footwayWidth,loop:1.80};
}

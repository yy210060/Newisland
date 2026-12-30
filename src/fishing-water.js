// Local coordinates measured from each site's fixed landing. A positive
// side is to the angler's right. Keep the float on the water between near
// and distance, then lift the catch above the bank.
const lanes={
  angling:           {distance:4.92,side:.08,near:4.05}, // Pier, between the working fisher and the buoy
  'angling-beach':   {distance:7.40,side:.80,near:5.10},
  'angling-village': {distance:6.90,side:.74,near:5.00},
  'angling-offshore':{distance:8.80,side:.36,near:6.58},
  'angling-park':    {distance:7.10,side:.72,near:4.69},
  'angling-court':   {distance:5.10,side:1.95,near:3.65} // Inside the curve of the sports boardwalk
};

export function fishingWater(site){
  return lanes[site.id];
}

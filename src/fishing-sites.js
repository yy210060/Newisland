import {groundById} from './islands.js';
import {nearbyDoor} from './free-walk.js';

// Keep each position local to its coast. Heading increases clockwise from
// north. The western shore of Tideport is the departure point for boat trips.
const plots=[
  ['angling','海灣漁港島・南棧橋','Bay Fishing Harbor Island · South Pier','harbor','harbor-island',.1,3.65,1.65,180],
  ['angling-beach','人權海灘・西沙灘','Human Rights Beach · West Sands','sand','beach-island',-2.45,3.63,.408,180],
  ['angling-village','紅瓦村島・東南礁岸','Red Tile Village Island · Southeast Reef','reef','red-tile-village',14.02,10.94,1.65,128],
  ['angling-offshore','潮港海外島・西岸乘船出海','Tideport Island · Offshore by boat','offshore','okinawa',-24.8,8.76,1.64,251],
  ['angling-park','醫療與共融島・共融公園南灣','Health & Inclusion Island · Park Bay','harbor','care-island',3.33,11.69,1.65,164],
  ['angling-court','教育與運動島・球場東礁','Education & Sports Island · East Reef','reef','learning-island',8.02,10.65,1.65,143]
];

export const fishingSites=plots.map(([id,name,en,habitat,area,x,z,y,degrees])=>{
  const island=groundById.get(area);
  return {id,name,en,habitat,x:island.x+x,y,z:island.z+z,heading:degrees*Math.PI/180,area};
});

const shores=new Map(fishingSites.map(site=>[site.area,site]));

export function fishingSiteAt(feet,area=feet?.area){
  const site=shores.get(area);
  if(!feet||!site||Math.abs(feet.y-site.y)>.44)return null;
  if((feet.x-site.x)**2+(feet.z-site.z)**2>1.38**2)return null;
  // At the inner end of the boardwalk, retain the facility entrance.
  return nearbyDoor(feet,area)?null:site;
}

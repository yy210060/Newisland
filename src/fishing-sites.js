import {fishingSites} from './play/shores.js';
import {nearbyDoor} from './free-walk.js';

export {fishingSites};

const shores=new Map(fishingSites.map(site=>[site.area,site]));

export function fishingSiteAt(feet,area=feet?.area){
  const site=shores.get(area);
  if(!feet||!site||Math.abs(feet.y-site.y)>.44)return null;
  if((feet.x-site.x)**2+(feet.z-site.z)**2>1.38**2)return null;
  // At the inner end of the boardwalk, retain the facility entrance.
  return nearbyDoor(feet,area)?null:site;
}

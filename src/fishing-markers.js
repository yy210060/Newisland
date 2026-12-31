import {fishingSites} from './fishing-sites.js';
import {createFishingShore} from './fishing-shore.js';
import {buoy,positionBuoy} from './play/buoy.js';

export function createFishingMarkers(landmarks){
  let marker,active,wildlife;
  function update(feet,area){
    const shore=feet&&fishingSites.find(site=>site.area===area);
    const site=shore&&(feet.x-shore.x)**2+(feet.z-shore.z)**2<21**2?shore:null;
    if(active===site)return site?wildlife:null;
    active=site;
    if(!site){if(marker)marker.visible=false;return null;}
    if(!marker){
      marker=buoy();
      marker.raycast=()=>{};
      wildlife=createFishingShore(marker);
      landmarks.add(marker);
    }
    const depth=positionBuoy(marker,site);
    marker.visible=true;
    wildlife.place(site,depth);
    return wildlife;
  }
  function dispose(){
    if(!marker)return;
    wildlife.dispose();
    marker.removeFromParent();
    marker.geometry.dispose();
    marker.material.dispose();
    active=marker=wildlife=null;
  }
  return {update,dispose};
}

import {Vector3} from 'three';
import {fishingSites} from './shores.js';
import '../walk.css';

// The two games use the existing map's renderer and temporarily borrow its
// perspective camera. No street controller, transit, or interior is mounted.
export async function prepareDirect(id){
  const site=fishingSites.find(s=>s.id===id);
  if(site){
    const [{goFishing},{fieldActivities},{createWalkAvatar},{createFishingMarkers}]=await Promise.all([
      import('../angling-view.js'),import('../field-activities.js'),import('../walk-avatar.js'),import('../fishing-markers.js')
    ]);
    return ({map,tray,scene,english,leave})=>{
      const world=scene.playWorld,feet=new Vector3(site.x,site.y,site.z);
      const avatar=createWalkAvatar(world.profile,()=>scene.redrawStreet());
      const markers=createFishingMarkers(scene.walkLandmarks);
      const activities=fieldActivities(map,english);
      const walker={feet,avatar,fishingShore:markers.update(feet,site.area),setPose(){}};
      world.scene.add(avatar.group);
      scene.bindActivity(walker);
      function cleanup(){
        walker.play?.dispose();
        activities.dispose();
        markers.dispose();
        avatar.dispose();
      }
      try{goFishing({tray,walker,scene,activities,english,site,leave});}
      catch(error){cleanup();throw error;}
      return cleanup;
    };
  }
  const {bindPlay}=await import('./ui.js');
  return ({tray,scene,english,leave,fish})=>{
    const walker={avatar:{id:scene.playWorld.profile?.id}};
    scene.bindActivity(walker);
    const ui=bindPlay({tray,walker,scene,en:english,leave,fish});
    ui.open(null,id);
    return ()=>ui.dispose();
  };
}

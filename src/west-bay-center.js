import {westBaySign} from './west-bay-sign.js';
import {westTransfer} from './west-bay-transfer.js';
import {westBayBus} from './west-bay-bus.js';
import {westPosition} from './west-bay-position.js';
import {Group} from 'three';
import {westBayDeck} from './west-bay-deck.js';
import {westBayHall} from './west-bay-hall.js';
import {platformCounter,platformLights} from './west-bay-platform.js';

export function westBayCenter(){
  const group=new Group(), hall=westBayHall();
  group.name='west-bay';
  group.userData.transport='west-bay';
  const bus=westBayBus(),transfer=westTransfer();
  const crowd=platformCounter(),lights=platformLights();
  group.add(westBayDeck(),hall.group,bus.group,transfer.group,lights.mesh);
  const sign=westBaySign(group);
  let state,journeys,epoch,inside=false,tracking=false,still=false,dark=false;
  // Keep the bus visible below the canopy while following it. The station
  // view is independent, so ending a ride cannot close a manual cutaway.
  function syncRoof(){ hall.setOpen(inside || tracking); }

  return {
    group, vehicle:bus.vehicle,
    setWalkViewer:transfer.setWalkViewer,
    setEpoch(value){epoch=value;},
    useResidentTrips(plans){journeys=plans;},
    setOpen(value){ inside=value; syncRoof(); },
    setFollowing(value){
      if(tracking===value)return false;
      tracking=value;
      syncRoof();
      return !inside;
    },
    get state(){return state;},
    get reduced(){return still;},
    // A skipped wait is private to the visitor. Pose only the bus (including
    // its doors and boarding plate), leaving the real calls and crowds intact.
    paintVehicleAt(position,draw){
      try{
        bus.update(position,still,dark);
        bus.vehicle.updateWorldMatrix(true,true);
        return draw();
      }finally{
        bus.update(state,still,dark);
        bus.vehicle.updateWorldMatrix(true,true);
      }
    },
    update(seconds,reduced,night){
      still=reduced;
      dark=night;
      state=westPosition(seconds);
      state.seconds=seconds;
      Object.assign(state,crowd(seconds,journeys,epoch));
      lights.update(state,night);
      sign(seconds,state.waiting[1]);
      hall.update(seconds,reduced,night);
      bus.update(state,reduced,night);
      transfer.update(seconds);
    }
  };
}

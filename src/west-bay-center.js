import {westBaySign} from './west-bay-sign.js';
import {westTransfer} from './west-bay-transfer.js';
import {westBayBus} from './west-bay-bus.js';
import {westPosition} from './west-bay-position.js';
import {Group} from 'three';
import {westBayDeck} from './west-bay-deck.js';
import {westBayHall} from './west-bay-hall.js';

export function westBayCenter(){
  const group=new Group(), hall=westBayHall();
  group.name='west-bay';
  group.userData.transport='west-bay';
  const bus=westBayBus(),transfer=westTransfer();
  group.add(westBayDeck(),hall.group,bus.group,transfer.group);
  const sign=westBaySign(group);
  let state, inside=false, tracking=false;
  // Keep the bus visible below the canopy while following it. The station
  // view is independent, so ending a ride cannot close a manual cutaway.
  function syncRoof(){ hall.setOpen(inside || tracking); }

  return {
    group, vehicle:bus.vehicle,
    setOpen(value){ inside=value; syncRoof(); },
    setFollowing(value){
      if(tracking===value)return false;
      tracking=value;
      syncRoof();
      return !inside;
    },
    get state(){return state;},
    update(seconds,reduced,night){
      state=westPosition(seconds);
      state.seconds=seconds;
      sign(seconds);
      hall.update(seconds,reduced,night);
      bus.update(state,reduced,night);
      transfer.update(seconds);
    }
  };
}

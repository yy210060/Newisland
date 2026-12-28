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
  let state;

  return {
    group, setOpen:hall.setOpen, vehicle:bus.vehicle,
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

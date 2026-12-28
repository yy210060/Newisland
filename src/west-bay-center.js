import {Group} from 'three';
import {westBayDeck} from './west-bay-deck.js';
import {westBayHall} from './west-bay-hall.js';

export function westBayCenter(){
  const group=new Group(), hall=westBayHall();
  group.name='west-bay';
  group.userData.transport='west-bay';
  group.add(westBayDeck(),hall.group);
  return {
    group, setOpen:hall.setOpen,
    update(seconds,reduced,night){
      hall.update(seconds,reduced,night);
    }
  };
}

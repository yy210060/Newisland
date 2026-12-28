import {okinawa} from './islands.js';

// Island-local plan. Looking south (+Z) across Tideport, the open bow is
// east of the stair and the optics are on the sheltered side of the deck.
const deck=11.02, front=-12.60;
const world=(x,y,z)=>[okinawa.x+x,y,okinawa.z+z];
export const northHill={
  deck, front, back:-15.94, west:-10.58, east:-5,
  bow:{x:-6.52,rx:1.52,rz:1.49},
  stair:{start:-14.23,end:-9.17,base:6.72,z:-12.055,width:1.06,steps:30},
  liftZ:-11.05,
  ranger:[-5.66,-12.87,.45],
  eye:world(-6.72,deck+1.09,-11.30),
  target:world(-2.1,5.45,7.4)
};

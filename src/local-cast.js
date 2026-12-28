import {makeScenePeople} from './scene-people.js';
import {makeCommuters} from './commuters.js';

// Both are hidden in overview. Start preparing them during the camera's
// approach, then sample the current station and district clocks on arrival.
export function buildLocalCast(invalidate){
  return {extras:makeScenePeople(),commuters:makeCommuters(invalidate)};
}

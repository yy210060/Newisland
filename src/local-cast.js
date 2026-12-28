import {makeScenePeople} from './scene-people.js';
import {makeCommuters} from './commuters.js';

import { createRidgeWildlife } from './ridge-wildlife.js';

// These are hidden in overview. Start preparing them during the camera's
// approach, then sample the current station and district clocks on arrival.
export function buildLocalCast(invalidate){
  return {extras:makeScenePeople(),ridgeLife:createRidgeWildlife(),commuters:makeCommuters(invalidate)};
}

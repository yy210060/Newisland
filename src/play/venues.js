import {home} from './venue-home.js';
import {service,duty} from './venue-duty.js';
import {market} from './venue-market.js';
import {cinema,lookout} from './venue-views.js';

const games={home,cinema,lookout,cafe:market,shop:market,restaurant:market,police:service,library:service,classroom:service,hospital:service,fire:duty,groundcrew:duty};
export function createGame(ctx){
  return games[ctx.id](ctx);
}

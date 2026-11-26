import worker from './worker.js';
import { cleanPromotion } from './promo.js';
import { residentLedger } from './resident-life.js';

export { ResidentLedger } from './resident-ledger-object.js';

async function settle(env) {
  const response = await residentLedger(env).fetch('https://ledger.internal/settle', { method: 'POST' });
  if (!response.ok) throw new Error(`Resident ledger settlement returned ${response.status}`);
}

export default {
  fetch: worker.fetch,
  scheduled(_event, env, ctx) {
    ctx.waitUntil(cleanPromotion(env));
    ctx.waitUntil(settle(env));
  }
};

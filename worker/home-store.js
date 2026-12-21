import { good, slots } from '../src/home-goods.js';

// A bounded snapshot (50 residents × 12 unique receipts) costs one indexed row
// per life refresh. A receipt is both proof of ownership and the expense.
const schema = `CREATE TABLE IF NOT EXISTS home_collections (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1), revision INTEGER NOT NULL, homes TEXT NOT NULL
)`;
async function read(db) {
  const query = 'SELECT revision,homes FROM home_collections WHERE singleton=1';
  let row;
  try {
    row = await db.prepare(query).first();
  } catch (error) {
    if (!/no such table: (?:main\.)?home_collections/i.test(error.message)) throw error;
    await db.prepare(schema).run();
  }
  if (!row) {
    await db.prepare("INSERT OR IGNORE INTO home_collections VALUES(1,0,'{}')").run();
    row = await db.prepare(query).first();
  }
  return {revision:row.revision,homes:JSON.parse(row.homes)};
}

const total = room => room.receipts.reduce((sum,r)=>sum+r.price,0);
const decor = room => ({selected:room.selected,owned:room.receipts.map(r=>r.product)});

export async function withHomes(db,snapshot,resident) {
  if (!db || !snapshot.states?.length) return snapshot;
  const {homes} = await read(db);
  for (const state of snapshot.states) {
    const room = homes[state.id];
    if (!room) continue;
    const cost = total(room);
    state.balance -= cost;
    state.expenses += cost;
    state.decor = decor(room);
    if (resident === state.id) {
      const entries = room.receipts.map(r=>({event_id:'decor/'+resident+'/'+r.product,
        kind:'shop',resident,label:'家居選物 · '+r.name,amount:-r.price,place:r.shop,occurred:r.at,item_key:r.product}));
      snapshot.entries = [...entries,...snapshot.entries].sort((a,b)=>b.occurred-a.occurred).slice(0,40);
    }
  }
  return snapshot;
}

export async function decorate(db,owner,{id,slot,product,buy},readBalance) {
  const item = good(product);
  if (!Object.hasOwn(slots,slot) || (product!==null && item?.slot!==slot)) return {error:'找不到這件商品。'};
  const base = await readBalance();
  if (!Number.isFinite(base)) return {error:'帳本尚未同步。'};
  for (let attempt=0;attempt<4;attempt++) {
    const {homes,revision}=await read(db);
    const room=homes[id] ??= {receipts:[],selected:{}};
    const balance=base-total(room);
    const purchase=item && !room.receipts.some(r=>r.product===product);
    if (purchase && buy!==true) return {error:'請先確認購買。'};
    if ((room.selected[slot] ?? null)===product) return {home:decor(room),balance,paid:0};
    if (purchase) {
      if (balance<item.price) return {error:'島幣不足，沒有扣款。'};
      room.receipts.push({product,name:item.name,shop:item.shop,price:item.price,at:Date.now()});
    }
    room.selected[slot]=product;
    // Recheck the claim at commit time. A competing request must reread all
    // receipts before deciding whether the item still needs to be charged.
    const result=await db.prepare(`UPDATE home_collections SET homes=?,revision=revision+1
      WHERE singleton=1 AND revision=? AND EXISTS
      (SELECT 1 FROM claims WHERE kind='resident' AND item=? AND owner=?)`)
      .bind(JSON.stringify(homes),revision,id,owner).run();
    if (result.meta.changes) return {home:decor(room),balance:base-total(room),paid:purchase?item.price:0};
  }
  return {error:'認領資料或收藏已變更，請重新整理。'};
}

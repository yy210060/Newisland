import { good, slots } from '../src/home-goods.js';
import { residentsById } from '../src/citizens.js';
import { ledgerDailyBudget } from './resident-life.js';

export function installHomes(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS home_goods (resident TEXT PRIMARY KEY, data TEXT NOT NULL) WITHOUT ROWID');
}

export function readHomes(sql, resident) {
  const rows = resident ? sql.exec('SELECT * FROM home_goods WHERE resident=?',resident) : sql.exec('SELECT * FROM home_goods');
  return new Map(rows.toArray().map(row=>[row.resident,JSON.parse(row.data)]));
}

// Called in the same synchronous storage transaction as the ledger debit.
export function decorate(sql, {id,slot,product,buy}, now) {
  const person = residentsById.get(id), item = good(product);
  if (!person || !Object.hasOwn(slots,slot) || (product !== null && item?.slot !== slot))
    return {error:'找不到這件商品。'};
  const home = readHomes(sql,id).get(id) ?? {owned:[],selected:{}};
  const balance = () => person.balance + (sql.exec('SELECT balance_delta FROM resident_latest WHERE resident=?',id).toArray()[0]?.balance_delta ?? 0);
  const purchase = item && !home.owned.includes(item.id);
  if (purchase && buy !== true) return {error:'請先確認購買。'};
  if ((home.selected[slot] ?? null) === product) return {home,balance:balance(),paid:0};
  const clock = sql.exec('SELECT ledger_write_day,ledger_writes FROM simulation_clock WHERE singleton=1').toArray()[0];
  const day = Math.floor(now/86400000), cost = purchase ? 5 : 2;
  const spent = clock?.ledger_write_day === day ? clock.ledger_writes : 0;
  if (!clock || spent+cost>ledgerDailyBudget) return {error:'今天的帳本額度不足，請稍後再試。'};
  if (purchase) {
    if (balance()<item.price) return {error:'島幣不足，沒有扣款。'};
    const insert = sql.exec("INSERT INTO ledger(event_id,resident,kind,amount,label,place,occurred,item_key) VALUES (?,?,'shop',?,?,?,?,?) RETURNING event_id",
      'decor/'+id+'/'+item.id,id,-item.price,'家居選物 · '+item.name,item.shop,now,item.id);
    if (!insert.toArray().length) return {error:'島幣不足，沒有扣款。'};
    home.owned.push(item.id);
  }
  home.selected[slot] = product;
  sql.exec('INSERT INTO home_goods VALUES(?,?) ON CONFLICT(resident) DO UPDATE SET data=excluded.data',id,JSON.stringify(home));
  sql.exec('UPDATE simulation_clock SET ledger_write_day=?,ledger_writes=?,ledger_commit=? WHERE singleton=1',day,spent+cost,crypto.randomUUID());
  return {home,balance:balance(),paid:purchase?item.price:0};
}

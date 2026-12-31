// One independent planning window, not a ledger transaction. The wage and
// shelf prices come from the game. All other costs and times are assumptions.
import {products} from './life-data.js';
import {residents} from './citizens.js';

export const wages=[...new Set(residents.map(person=>person.job.wage))].sort((a,b)=>a-b);
const price=name=>products.find(product=>product.name===name).price;
export const meal=price('飯糰與茶');
export const options={
  home:{far:[5,45,20],near:[10,15,10]}, // daily share, walk minutes, bus minutes
  travel:{bus:3,walk:0},
  plan:{view:[price('觀景台門票'),40],study:[price('人權入門書'),25],park:[0,45]}
};
export const defaultPlan={wage:34,home:'far',travel:'bus',plan:'view',extra:false,repair:false,policy:'rent'};

export function budget(plan){
  const {wage,home,travel,extra,repair,policy}=plan;
  if(!wages.includes(wage)||!Object.hasOwn(options.home,home)||!Object.hasOwn(options.travel,travel)||
    !Object.hasOwn(options.plan,plan.plan)||!['rent','pass','pay'].includes(policy))throw RangeError('Unknown shift option');
  const [rent,walk,bus]=options.home[home];
  const [outing,minutes]=options.plan[plan.plan];
  const fare=options.travel[travel];
  const journey=travel==='walk'?walk:bus;
  const time=90-journey-minutes-(extra?35:0);
  const earned=wage+(extra?8:0);
  const spent=meal+rent+fare+outing+(repair?6:0);
  const change=policy==='rent'?Math.min(4,rent):policy==='pass'?fare:Math.max(0,38-wage);
  const result=money=>({money,time,possible:money>=0&&time>=0});
  return {earned,spent,journey,change,before:result(earned-spent),after:result(earned-spent+change)};
}

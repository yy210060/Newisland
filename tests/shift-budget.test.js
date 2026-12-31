import test from 'node:test';
import assert from 'node:assert/strict';
import {budget,defaultPlan,options,meal,wages} from '../src/shift-budget.js';
import {budgetText,policies} from '../src/shift-context.js';
import {textArticle} from '../src/text-content.js';
import {residents} from '../src/citizens.js';
import {readingAnchor} from '../src/city-reading.js';
import {caseReading} from '../src/rights-reading.js';

test('an evening can be affordable yet out of reach because of time',()=>{
  const a=budget(defaultPlan);
  assert.deepEqual(a.before,{money:-4,time:30,possible:false});
  assert.deepEqual(a.after,{money:0,time:30,possible:true});
  assert.deepEqual(budget({...defaultPlan,extra:true}).before,{money:4,time:-5,possible:false});
  assert.equal(budget({...defaultPlan,repair:true}).after.money,-6);
  assert.equal(budget({...defaultPlan,policy:'pass'}).change,3);
  assert.equal(budget({...defaultPlan,travel:'walk',policy:'pass'}).change,0);
  assert.equal(budget({...defaultPlan,wage:38,policy:'pay'}).change,0);
  assert.throws(()=>budget({...defaultPlan,home:'constructor'}));
});

test('every resident can compare all choices without affecting balances or schedules',()=>{
  const original=JSON.stringify(residents);
  assert.ok(residents.every(person=>wages.includes(person.job.wage)));
  for(const wage of wages)
    for(const home of Object.keys(options.home))
    for(const travel of Object.keys(options.travel))
    for(const plan of Object.keys(options.plan))
    for(const extra of [false,true])
    for(const repair of [false,true])
    for(const policy of Object.keys(policies)){
      const params=Object.freeze({wage,home,travel,plan,extra,repair,policy});
      const {before,after,earned,spent,change,journey}=budget(params);
      assert.equal(before.money,earned-spent);
      assert.equal(spent,meal+options.home[home][0]+options.travel[travel]+options.plan[plan][0]+6*Number(repair));
      assert.equal(before.time,90-journey-options.plan[plan][1]-35*Number(extra));
      assert.equal(before.time,after.time);
      assert.equal(after.money-before.money,change);
      assert.ok(change>=0);
      for(const row of [before,after])assert.equal(row.possible,row.time>=0&&row.money>=0);
    }
  assert.equal(JSON.stringify(residents),original);
});

test('all three public sources and a selectable example work in static text',()=>{
  for(const en of [true,false]){
    const page=textArticle(en),example=budgetText(en);
    assert.ok(page.includes(example));
    assert.match(example,/india\.un\.org[^"]+pdf#page=13/);
    assert.doesNotMatch(example,/<(?:p|h3|h4)(?![^>]*data-text-block)/);
    if(en)assert.doesNotMatch(example,/\p{Script=Han}/u);
    for(const {url} of Object.values(policies))assert.ok(example.includes(url.replaceAll('&','&amp;')));
    for(const [,id] of page.matchAll(/href="#(text-[\w-]+)"/g))assert.equal(page.split('id="'+id+'"').length,2,id);
    assert.doesNotMatch(page.split('<section id="text-transitional-justice"')[1].split('</section>')[0],/data-budget-text/);
  }
});

test('venue readings reuse a single relevant record and do not repeat the full exercise',()=>{
  assert.equal(readingAnchor('market'),'text-policy-pass');
  assert.equal(readingAnchor('tower'),'text-policy-pay');
  assert.equal(readingAnchor('villa'),'text-policy-rent');
  assert.equal(readingAnchor('airport'),'text-transport-naha-airport');
  assert.equal(readingAnchor('village-store'),'text-transport-shuttle');
  assert.equal(readingAnchor('wheel'),'');
  const summary=caseReading('labor',{place:true});
  assert.match(summary,/class="case-limit"/);
  assert.doesNotMatch(summary,/class="lab|case-question|case-lens|field-book/);
  assert.match(caseReading('labor'),/class="lab-result"/);
});

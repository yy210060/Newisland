import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {rightsCases} from '../src/rights-cases.js';
import {tour} from '../src/content.js';
import {memorialId} from '../src/memorial.js';

// Frozen citations checked against the official orders and publication
// dates. A link resolving successfully alone cannot detect the wrong ruling.
const interpretations={
  gender:[748,310929,'2017-05-24'],
  justice:[582,310763,'2004-07-23'],
  children:[784,310965,'2019-10-25'],
  expression:[689,310870,'2011-07-29'],
  labor:[807,310988,'2021-08-20'],
  indigenous:[803,310984,'2021-05-07'],
  housing:[709,310890,'2013-04-26']
};

test('each of the eleven stops has one original, direct and distinct source',()=>{
  assert.deepEqual(new Set(Object.keys(rightsCases)),new Set(tour.filter(id=>id!=='soochow')));
  const documents=Object.values(rightsCases).map(s=>s.url);
  assert.equal(new Set(documents).size,11);
  for(const {url,related} of Object.values(rightsCases)){
    for(const item of related?[url,related.url]:[url]){
      const {protocol,hostname,pathname}=new URL(item);
      assert.equal(protocol,'https:');
      assert.match(hostname,/^(cons\.judicial\.gov\.tw|www\.(president|mol|cy)\.gov\.tw|enews\.moenv\.gov\.tw|www\.cna\.com\.tw)$/);
      assert.notEqual(pathname,'/');
    }
  }
});

test('each interpretation links to the matching official order and date',()=>{
  for(const [topic,[number,id,issued]] of Object.entries(interpretations)){
    const {url,date,zh,en}=rightsCases[topic];
    assert.equal(date,issued);
    assert.equal(url,'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id='+id);
    assert.ok(zh.document.includes('釋字第'+number+'號'));
    assert.ok(en.document.includes('No. '+number));
  }
});

test('publication dates and limits reflect what each historical record establishes',()=>{
  const {disability,migration,environment}=rightsCases;
  assert.equal(disability.date,'2025-06-06');
  assert.match(disability.url,/id=1143RD0075/);
  assert.match(disability.related.url,/202505190159/);
  assert.match(disability.zh.scope,/公告日/);
  assert.ok(disability.related.en.includes('19 May 2025'));
  assert.equal(migration.date,'2005-08-23');
  assert.ok(migration.url.endsWith('/14115/'));
  assert.match(migration.zh.scope,/機關立場/);
  assert.equal(environment.date,'2023-02-15');
  assert.ok(environment.url.endsWith('/News/3415'));
  assert.match(environment.zh.fact,/2050.*目標/);
});

test('memorial study refers to the original gazette and attached act without a challenge or rewards',()=>{
  const c=rightsCases[memorialId];
  assert.equal(c.date,'2017-12-27');
  assert.equal(c.url,'https://www.president.gov.tw/Page/294/45686');
  assert.match(c.related.url,/^https:\/\/www\.president\.gov\.tw\/File\/Doc\//);
  assert.match(c.zh.fact,/7342.*第二條/);
  assert.match(c.en.fact,/7342.*Article 2/);
  for(const locale of ['zh','en']){
    assert.ok(c.related[locale].includes('PDF'));
    assert.doesNotMatch(JSON.stringify(c[locale]),/挑戰|體驗|模擬|成就|收藏|積分|獎勵|challenge|collect|reward|score/i);
  }
});

test('the two reading activities per topic are distinct and mobile-sized in both languages',()=>{
  for(const locale of ['zh','en']){
    const activities=new Set(),questions=new Set();
    for(const c of Object.values(rightsCases)){
      const reading=c[locale];
      const {lenses,question}=reading;
      for(const key of ['publisher','document','title','fact','scope','question']){
        assert.ok(reading[key].trim());
        assert.doesNotMatch(reading[key],/[<>]/);
      }
      assert.ok(question.endsWith(locale==='zh'?'？':'?'));
      assert.ok(reading.fact.length<=(locale==='zh'?80:220));
      questions.add(question);
      assert.equal(lenses.length,2);
      for(const {title,text} of lenses){
        assert.ok(title.trim()&&text.trim());
        assert.ok(text.length<=(locale==='zh'?64:150),text);
        activities.add(title);
      }
      if(c.related)assert.ok(c.related[locale].trim());
      if(locale==='en')assert.doesNotMatch(JSON.stringify(reading),/\p{Script=Han}/u);
    }
    assert.equal(activities.size,22);
    assert.equal(questions.size,11);
  }
  assert.ok(gzipSync(JSON.stringify(rightsCases)).length<12*1024);
});

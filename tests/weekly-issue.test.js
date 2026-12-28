import test from 'node:test';
import assert from 'node:assert/strict';
import edition from '../content/weekly-news.json' with {type:'json'};
import { regularIslands } from '../src/islands.js';
import { memorialId } from '../src/memorial.js';
import { textArticle } from '../src/text-content.js';
import { topicIds, newsForWeek, nextIssueTime, weekStart, isStory } from '../src/news-format.js';
import { weeklyIssueArticle, weeklyIssue } from '../src/weekly-issue.js';
import { weeklyNewsResponse } from '../worker/weekly-news.js';

const monday = Date.parse('2026-12-28T00:00:00+08:00');
const earlier = {title:'學代組成與保障名額',summary:'學生團體提出修法建議。',published:'2026-11-30',
  publisher:'公視新聞網',url:'https://news.pts.org.tw/article/837919'};
const second = {title:'校園空品',summary:'環團呼籲強化監測。',published:'2026-12-19',
  publisher:'公視新聞網',url:'https://news.pts.org.tw/article/840761'};
const feed = {editions:[
  {week:'2026-12-21',items:{gender:earlier}},
  {week:'2026-12-28',items:{environment:second}}
]};

test('weekly selections start on Taipei Mondays, never ahead of the release',()=>{
  assert.equal(nextIssueTime(monday-1),monday);
  assert.equal(weekStart(monday-1),'2026-12-21');
  assert.equal(weekStart(monday),'2026-12-28');
  assert.equal(weekStart(Date.parse('2027-01-01T13:00:00+08:00')),'2026-12-28');
  assert.equal(weekStart(Date.parse('2028-02-29T14:00:00+08:00')),'2028-02-28');
  assert.deepEqual(Object.keys(newsForWeek(feed,monday-1)),['gender']);
  const active=newsForWeek(feed,monday);
  assert.equal(active.environment.week,'2026-12-28');
  assert.equal(active.gender.week,'2026-12-21');
  assert.equal(active.gender.published,earlier.published);
  assert.deepEqual(newsForWeek(feed,monday+365*86400000),active);
});

test('the real selection is linked and dated across the 11 non-memorial chapters',()=>{
  assert.deepEqual(topicIds.slice().sort(),regularIslands.map(i=>i.id).sort());
  const today=Date.now();
  const data=newsForWeek(edition,today);
  const urls=new Set();
  for(const id of topicIds) {
    const entry=weeklyIssue(id,today);
    assert.deepEqual(entry,data[id]);
    assert(isStory(entry));
    for (const story of [entry,entry.related].filter(Boolean)) {
      assert(isStory(story));
      assert(!urls.has(story.url));
      urls.add(story.url);
      for (const selectable of [true,false]) {
        const html=weeklyIssueArticle(id,{selectable,now:today});
        assert(html.includes(story.url));
        assert(html.includes(story.publisher));
        assert(html.includes('datetime="'+story.published+'"'));
        assert.equal(html.includes('data-text-block'),selectable);
        assert.equal(html.includes('<details open>'), Boolean(selectable && entry.related));
        assert.doesNotMatch(html,/模擬情境|動手做|想一想|undefined/);
      }
    }
  }
  assert.equal(weeklyIssueArticle(memorialId),'');
  assert.equal(weeklyIssue('__proto__'),null);
  const html=textArticle();
  assert.equal((html.match(/data-weekly-issue=/g)??[]).length,11);
  const memorial=html.split('id="text-'+memorialId+'"')[1].split('</section>')[0];
  assert.doesNotMatch(memorial,/weekly-issue|新聞選讀/);
  assert.match(memorial,/重大歷史新聞/);
});

test('bad URLs, spoofed publishers, invalid dates and reports outside the edition cannot replace a source',()=>{
  for(const fields of [
    {url:'javascript:alert(1)'},{url:'https://news.pts.org.tw.example.org/article/123'},
    {url:'https://news.pts.org.tw/article/123?ref=unsafe'},{url:'https://news.pts.org.tw/'},
    {title:'<img src=x>'},{summary:''},{publisher:'中央通訊社'},{published:'2026-02-29'},
    {published:'2027-12-01'},{url:'https://www.cna.com.tw/news/ahel/202612240048.aspx',publisher:'中央通訊社'}
  ])assert(!isStory({...earlier,...fields},'2026-12-28'));
  const latest={week:'2026-12-28',items:{gender:{...earlier,published:'2026-12-29'},[memorialId]:earlier}};
  const result=newsForWeek({editions:[latest,...feed.editions]},monday);
  assert.equal(result.gender.week,'2026-12-21');
  assert(!result[memorialId]);
});

test('public endpoint exposes only active news, expires at midnight and needs no user or database access',async()=>{
  const load=async(url,options)=>{
    assert.equal(new URL(url).hostname,'raw.githubusercontent.com');
    assert(!options.headers.Authorization);
    assert.equal(options.redirect,'manual');
    return Response.json(feed);
  };
  const result=await weeklyNewsResponse(monday-1000,load);
  assert.equal(result.status,200);
  assert.match(result.headers.get('cache-control'),/max-age=1,/);
  assert.deepEqual(await result.json(),{editions:feed.editions.slice(0,1)});
  const next=await weeklyNewsResponse(monday,load);
  assert.deepEqual(newsForWeek(await next.json(),monday),newsForWeek(feed,monday));
  for (const bad of [()=>Response.redirect('https://example.org/'),()=>Response.json({}),()=>new Response('404',{status:404}),()=>new Response('bad'),()=>{throw Error()}]){
    const response=await weeklyNewsResponse(monday,bad);
    assert.equal(response.status,503);
    assert.equal(response.headers.get('cache-control'),'no-store');
  }
});

test('Sunday preparation keeps the real source dates, rejects duplicates and does not retire unrefreshed news',async()=>{
  const {prepareEdition}=await import('../scripts/prepare-weekly-news.mjs');
  const old={editions:[{week:'2026-12-21',items:{environment:earlier}}]};
  assert.throws(()=>prepareEdition(old,{environment:earlier},monday-1));
  assert.throws(()=>prepareEdition(old,{[memorialId]:second},monday-1));
  const updated=prepareEdition(old,{environment:second},monday-1);
  assert.equal(newsForWeek(updated,monday-1).environment.url,earlier.url);
  assert.equal(newsForWeek(updated,monday).environment.url,second.url);
  assert.equal(newsForWeek(updated,monday).environment.related.url,earlier.url);
  assert.throws(()=>prepareEdition(updated,{environment:second},monday-1));
});

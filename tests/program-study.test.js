import test from 'node:test';
import assert from 'node:assert/strict';
import {programStudy} from '../src/program-study.js';
import {content,programCore,chapterIntroduction} from '../src/content.js';
import {textArticle} from '../src/text-content.js';
import {islandById} from '../src/islands.js';
import {textBlockAttributes as block} from '../src/text-selection.js';
import education from '../src/english-education.json' with {type:'json'};

test('Soochow links to degree rules and four core options, without relabelling an old course list',()=>{
  const [,title,body,source,,notes]=content.soochow.nodes[1];
  assert.equal(title,'大學部核心課程');
  assert.equal(chapterIntroduction.nodes[1][1],title);
  assert.deepEqual(notes.items,programCore);
  assert.equal(programCore.length,4);
  assert.match(body,/22 學分.*4 學分.*18 學分/);
  assert.match(body,/114 學年度.*當期開課/);
  assert.equal(source[1],'https://web-ch.scu.edu.tw/index.php/psy/web_page/14109');
  assert.deepEqual(notes.sources.map(s=>new URL(s[1]).pathname),['/subabout2/2/6','/subabout2/2/1']);
  for(const item of [title,body,...notes.items,source[0],...notes.sources.map(x=>x[0])]){
    assert.ok(education[item],item);
  }
  assert.doesNotMatch(textArticle(),/subdownloadfile\/39\/4|115 學年度課程/);
});

test('four courses and one thesis connect to distinct sourced records and related topics in both styles',()=>{
  for(const english of [false,true])for(const chapters of [false,true]){
    const html=programStudy({english,chapters});
    if(english)assert.doesNotMatch(html,/\p{Script=Han}/u);
    if(chapters)assert.doesNotMatch(html,/島| Island/);
    const rows=html.match(/<details\b.*?<\/details>/gs);
    assert.equal(rows.length,5);
    const seen=new Set();
    for(const [i,row] of rows.entries()){
      const title=programCore[i];
      if(title)assert.ok(row.includes(english?education[title]:title));
      assert.match(row,/class="program-prompt".*?[？?]/);
      const record=new URL(row.match(/href="([^"]+)"/)[1]);
      assert.ok(['lass.artsoc.scu.edu.tw','web-ch.scu.edu.tw'].includes(record.hostname));
      assert.equal(record.protocol,'https:');
      assert.ok(!seen.has(record.href));seen.add(record.href);
      assert.ok(islandById.has(row.match(/data-island="([^"]+)"/)[1]));
    }
  }
});

test('text readers get all study questions without disclosure controls, with selectable passages and live anchors',()=>{
  for(const english of [false,true]){
    const html=programStudy({english,selectable:true});
    const all=textArticle(english);
    assert.ok(all.includes(html));
    assert.doesNotMatch(html,/<details|<summary|<button/);
    assert.equal((html.match(/<h4 /g)??[]).length,5);
    for(const [tag] of html.matchAll(/<(?:p|h[34])\b[^>]*>/g))assert.ok(tag.includes(block),tag);
    for(const [,id] of html.matchAll(/href="#(text-[^"]+)"/g))assert.ok(all.includes('id="'+id+'"'),id);
  }
});

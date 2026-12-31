// Run against a Pages build. All API traffic stays in this browser fixture.
import {chromium} from 'playwright';
import {resolve,sep} from 'node:path';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {tour} from '../src/content.js';
import {regions} from '../src/observatory-rules.js';
import news from '../content/weekly-news.json' with {type:'json'};

const root=resolve(process.env.ATLAS_QA_DIST??'artifacts/cloudflare-pages');
const out=resolve(process.env.ATLAS_QA_ARTIFACTS??'artifacts/qa/learning');
const stage=Number(process.argv[2]??9);
await mkdir(out,{recursive:true});
const origin='http://atlas.test';
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
  for(const [width,height,en] of [[390,844,false],[360,780,true],[1280,850,false],[320,640,false],[1040,768,true]]){
    const mobile=width<700,key=width+(en?'-en':'-zh');
    const page=await b.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
    const errors=[],writes=[],files=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    const loc=sel=>page.locator(sel),click=sel=>loc(sel).first().click();
    const shot=name=>page.screenshot({path:resolve(out,key+'-'+name+'.png')});
    const url=en?'?lang=en':'?lang=zh-TW';
    await page.route('**/*',route=>{
      const {origin:host,pathname}=new URL(route.request().url());
      if(host!==origin)return route.abort();
      if(route.request().method()!=='GET'){writes.push(pathname);return route.abort();}
      if(pathname.startsWith('/api/')){
        const json={
          'observatory':{recommended:'hk',items:regions.map(id=>({id,key:id})),archives:[]},
          'weather':{temp:24,cloud:28,isDay:true,code:2,rain:0,wind:7,windDirection:242,fetchedAt:Date.now()},'weekly-news':news,'plaza':{entries:[]},'life':{epoch:1000,now:Date.now(),states:[],entries:[]},
          'promo':{items:[],canManage:false,canSignIn:false}
        }[pathname.slice(5)]??{records:[]};
        return route.fulfill({json});
      }
      const path=resolve(root,pathname==='/'?'index.html':'.'+decodeURIComponent(pathname));
      if(!path.startsWith(root+sep)||path.endsWith('_worker.js'))return route.abort();
      files.push(pathname);
      return route.fulfill({path});
    });
    await page.addInitScript(()=>localStorage.setItem('scu-atlas-map-style-v1','"ink"'));
    await page.goto(origin+'/'+url);
    await loc('.join-home').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await shot('home');
    assert.deepEqual(files.filter(path=>/\/(rights-reading|rights-cases|program-study|field-book|text-content|observatory-ui)-.*\.js$/.test(path)),[]);
    const bounds=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,...Array.from(document.querySelectorAll('.rights-intro button')).filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.innerText)]);
    assert.ok(bounds[0]<=bounds[1]+1&&bounds.length===2,JSON.stringify(bounds));
    assert.equal(await loc('.study-routes button').count(),4);
    await click('.study-routes [data-island]');
    await loc('#issue-title').waitFor();
    assert.equal(new URL(page.url()).hash,'#soochow');
    assert.ok(!files.some(f=>/\/world-.*js$/.test(f)));
    if(stage>=2){
      await loc('#issue-detail .program-path summary').first().click();
      assert.equal(await loc('#issue-detail details.program-path').count(),5);
      await shot('program');
      await click('#issue-detail .program-path[open] [data-island]');
    }
    if(stage>=3){
      const topics=width===390||width===360?tour.slice(1):['justice'];
      for(const id of topics){
        await page.evaluate(id=>document.querySelector('#issue-list [data-island="'+id+'"]').click(),id);
        if(id==='transitional-justice'){
          assert.equal(await loc('.case-reading').count(),0);
          await click('[data-action=read-memorial]');
        }
        const entry='#issue-detail [data-case="'+id+'"]';
        await click(entry+' .case-entry>summary');
        assert.equal(await loc(entry+' .case-entry .case-lens').count(),2);
        await click(entry+' .case-lens summary');
        if(id==='justice')await shot('justice');
        if(id==='transitional-justice')assert.equal(await loc(entry+' .lab').count(),0);
        else{
          await click(entry+' .lab summary');
          await click(entry+' [data-perspective]');
          const reply=loc(entry+' .lab-result');
          const first=await reply.textContent();
          await loc(entry+' [data-perspective]').last().click();
          assert.ok(first && first!==await reply.textContent());
        }
        assert.ok(await loc(entry+' a[href^="https://"]').count()>=1);
        if(en)assert.doesNotMatch(await loc(entry).innerText(),/\p{Script=Han}/u);
      }
    }
    if(stage>=4){
      await click('#issue-detail [data-action=close-detail]');
      await click('#map .dock-people');
      await click('[data-community=tab][data-value=places]');
      await click('[data-community=place][data-value=school]');
      await click('#dialog .nearby-reading>summary');
      await loc('#dialog [data-case=children] .case-entry[open]').waitFor();
      await page.keyboard.press('Escape');
    }
    if(stage>=6){
      await click('.rights-intro [data-action=field-book]');
      assert.equal(await loc('[data-study-history]').isChecked(),false);
      await loc('[data-study-history]').check();
      await page.keyboard.press('Escape');
    }
    if(stage>=5){
      await click('.study-routes [data-action=observatory]');
      await click('#exhibition [data-region=hk]');
      await click('#exhibition [data-compare]');
      await loc('#exhibition [data-peer]').selectOption('kr');
      assert.equal(await loc('#exhibition [data-left]').inputValue(),'hk');
      assert.equal(await loc('#exhibition [data-pair] section').count(),2);
      assert.ok(await loc('#exhibition [data-pair] a').count()>=2);
      await shot('world');
      await click('#exhibition [data-back]');
      await click('#exhibition [data-read]');
      await loc('#exhibition .geo-proof').first().waitFor();
      await click("#exhibition [data-back]");
      await page.keyboard.press('Escape');
    }
    if(stage>=6){
      await page.evaluate(()=>document.querySelector('#issue-list [data-island=justice]').click());
      await click('#issue-detail .case-entry>summary');
      await click('[data-note-topic=justice]');
      const note=loc('[name=reflection]'),text='Not public <b>not HTML</b>';
      assert.equal(await loc('select[name=subject]').inputValue(),'justice');
      await note.fill(text);
      await click('[data-note-save]');
      await shot('book');
      await loc('[data-study-list] [data-revisit]').waitFor();
      assert.equal(await loc('[data-study-list] button').count(),2);
      const [dl]=await Promise.all([page.waitForEvent('download'),click('[data-book-print]')]);
      const file=await (await import('node:fs/promises')).readFile(await dl.path(),'utf8');
      assert.doesNotMatch(file,/Not public|data-study-list|reflection/);
      await click('[data-revisit]');
      await loc('#issue-detail [data-case=justice] .case-entry[open]').waitFor();
      await click('[data-note-topic=justice]');
      assert.equal(await note.inputValue(),text);
      await click('[data-note-delete]');
      await click('[data-note-delete]');
      assert.equal(await note.inputValue(),'');
      await click('[data-study-list] button:not([data-revisit])');
      await loc('#exhibition .geo-proof').first().waitFor();
      await click("#exhibition [data-back]");
      await page.keyboard.press('Escape');
    }
    if(stage>=7){
      await click('[data-discuss=justice]');
      const group=loc('#plaza-form select[name=island]');
      assert.equal(await group.inputValue(),'justice');
      assert.equal(await loc('#plaza-filter').inputValue(),'justice');
      const source=loc('[data-plaza-reading] a');
      await click('[data-plaza-reading] summary');
      const first=await source.getAttribute('href');
      await shot('plaza');
      await group.selectOption('gender');
      assert.notEqual(await source.getAttribute('href'),first);
      await group.selectOption('transitional-justice');
      assert.equal(await source.count(),0);
      assert.equal(await loc('#plaza-form textarea').inputValue(),'');
      assert.equal(await loc('#plaza-form [name=consent]').isChecked(),false);
      await click('[data-community=weekly-topic]');
      assert.equal(await group.inputValue(),await loc('#plaza-filter').inputValue());
      await page.keyboard.press('Escape');
    }
    if(stage>=8){
      await page.evaluate(()=>localStorage.setItem('scu-atlas-access-v1',JSON.stringify({size:'max',contrast:true})));
      const start=files.length;
      await page.goto(origin+'/text.html'+url);
      await loc('#selectable-text').waitFor({state:'attached'});
      assert.equal(await loc('.case-reading').count(),11);
      assert.equal(await loc('.program-path').count(),5);
      const link=loc('a[href^="#text-"][href$="-source"]').first();
      if(en)assert.doesNotMatch(await link.innerText(),/\p{Script=Han}/u);
      await link.click();
      assert.ok(new URL(page.url()).hash.endsWith('-source'));
      const block=loc('.case-reading[data-case=justice] p[data-text-block]').nth(1);
      await block.focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>getSelection().toString().trim()),(await block.innerText()).trim());
      if(en)assert.doesNotMatch(await block.innerText(),/\p{Script=Han}/u);
      assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('high-contrast')),true);
      await shot('source');
      await loc('#text-exhibitions [data-compare]').press('Enter');
      await loc('#text-exhibitions [data-peer]').selectOption('kr');
      const paragraph=loc('#text-exhibitions [data-pair] .geo-proof').first();
      await paragraph.press('Enter');
      assert.equal(await page.evaluate(()=>getSelection().toString().trim()),(await paragraph.innerText()).trim());
      assert.deepEqual(files.slice(start).filter(path=>/\/(map-catalogue|world|three.module)-.*\.js$/.test(path)),[]);
      await page.goto(origin+'/'+url);
      await loc('.join-home').waitFor();
      await shot('contrast');
      const over=await page.evaluate(()=>Array.from(document.querySelectorAll('.rights-intro button')).filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.innerText));
      assert.deepEqual(over,[]);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(writes,[]);
    console.log(key,'ok',await loc('#map').evaluate(m=>Math.round(m.offsetTop)));
    await page.close();
  }
}finally{await b.close()}

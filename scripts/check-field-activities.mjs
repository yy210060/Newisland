// Run from the repository root. Exercise the real activities in isolation,
// including WebGL, without starting the world or contacting the live APIs.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {fishingSites} from '../src/fishing-sites.js';
import {species} from '../src/fish-species.js';
import {places} from '../src/places.js';

const bundle=await build({bundle:true,write:false,outdir:'out',format:'esm',
  define:{'import.meta.env.BASE_URL':'"./"'},
  stdin:{resolveDir:process.cwd(),contents:`
    import {fieldActivities,studyRoom} from './src/field-activities.js';
    import {fishingSites} from './src/fishing-sites.js';
    window.showRoom=id=>studyRoom(document.body,id,false);
    window.start=()=>{
      const viewer=fieldActivities(document.body,false);
      window.fish=id=>viewer.fish(true,fishingSites.find(s=>s.id===id));
      window.guide=viewer.book;
    };
  `}});
const file=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>dialog{padding:0} *{box-sizing:border-box}${file('.css')}</style>
<body><script type="module">${file('.js').replaceAll('</script','<\\/script')}</script></body></html>`;
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_EXECUTABLE??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
});
try{
  const page=await browser.newPage({viewport:{width:390,height:800},reducedMotion:'reduce'});
  const failures=[];
  page.on('pageerror',error=>failures.push(error.message));
  await page.route('**/*',r=>r.request().url()==='http://atlas.test/'?
    r.fulfill({contentType:'text/html',body:html}):r.abort());
  await page.goto('http://atlas.test/');
  async function close(){
    await page.keyboard.press('Escape');
    await page.waitForSelector('.walk-activity[open]',{state:'detached'});
  }
  for(const p of places.filter(p=>p.interior)){
    await page.evaluate(id=>window.showRoom(id),p.id);
    await page.locator('dialog[open] .field-answers button').first().click();
    assert.ok(await page.textContent('dialog[open] .field-explanation'));
    await close();
  }
  await page.evaluate(()=>window.start());
  for(const {id,habitat} of fishingSites){
    await page.evaluate(id=>window.fish(id),id);
    assert.equal(await page.isVisible('#fish-survey'),habitat==='reef');
    if(id==='angling'){
      const act=()=>page.click('#fish-act');
      await act();
      await page.waitForSelector('#fish-act.biting');
      await act();
      for(let i=0;i<18&&await page.isVisible('#fish-loosen');i++){
        if(await page.locator('meter').evaluate(m=>m.value>57))await page.click('#fish-loosen');
        else await act();
      }
      assert.match(await page.textContent('#fish-update'),/cm/);
      await page.waitForSelector('.fish-landing canvas');
      await page.click('#fish-book');
      await page.waitForSelector('.fish-tools:not([hidden])');
      await page.selectOption('#fish-species','mahi');
      await page.click('.field-continue');
      assert.ok(await page.isVisible('.fish-landing canvas'));
      await act();
      assert.match(await page.textContent('#fish-count'),/1/);
    }else if(habitat==='reef'){
      await page.click('#fish-survey');
      assert.ok(await page.isVisible('#fish-species'));
    }
    await close();
  }
  await page.reload();
  await page.evaluate(()=>{window.start();window.guide();});
  await page.waitForSelector('#fish-search');
  assert.match(await page.textContent('.fish-intro b'),/3,760/);
  assert.equal(await page.locator('.fish-card').count(),18);
  await page.click('.fish-pager button:last-child');
  assert.match(await page.textContent('.fish-pager span'),/19–36/);
  await page.fill('#fish-search','台灣櫻花鉤吻鮭');
  await page.selectOption('#fish-water','f');
  await page.locator('.fish-card').first().click();
  assert.match(await page.textContent('.species-page'),/Oncorhynchus masou formosanus/);
  await page.click('.fish-actions button:last-child');
  await page.reload();
  await page.evaluate(()=>{window.start();window.guide();});
  await page.selectOption('#fish-filter','stars');
  assert.equal(await page.locator('.fish-card').count(),1);
  assert.equal(await page.locator('.fish-card').getAttribute('data-taxon'),'t0098149');
  await page.selectOption('#fish-filter','seen');
  assert.equal(await page.locator('.fish-card').count(),3);
  await page.locator('.fish-card').first().click();
  await page.click('.fish-jump');
  await page.waitForSelector('.fish-tools:not([hidden])');
  assert.equal(await page.locator('#fish-species option').evaluateAll(opts=>opts.filter(o=>o.text.startsWith('✓')).length),3);
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(()=>{
    document.documentElement.setAttribute('data-enlarged-text','');
    document.documentElement.style.setProperty('--reading-scale',2);
  });
  for(const fish of species){
    await page.selectOption('#fish-species',fish.id);
    assert.equal(await page.textContent('.fish-game i'),fish.scientific);
    await page.click('[data-spin="top"]');
    assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  }
  await page.click('#fish-directory');
  await page.click('.fish-actions button:first-child');
  await page.selectOption('#fish-filter','');
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await page.fill('#fish-search','豆腐鯊');
  await page.locator('.fish-card').first().click();
  assert.match(await page.textContent('.species-page'),/Rhincodon typus/);
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await close();
  assert.deepEqual(failures,[]);
  console.log('Passed room lessons, all fishing sites, catch, observation, release, saved guide and model controls.');
}finally{await browser.close();}

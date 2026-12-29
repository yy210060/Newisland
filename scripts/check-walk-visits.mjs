// Exercise the same small native dialogs used in the live map. No API calls.
import assert from 'node:assert/strict';
import {situationCount} from '../src/walk-scenarios.js';
import {existsSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {places} from '../src/places.js';

const bundle=await build({bundle:true,write:false,outdir:'out',format:'esm',
  define:{'import.meta.env.BASE_URL':'"./"'},
  stdin:{resolveDir:process.cwd(),contents:`
    import {fieldActivities} from './src/field-activities.js';
    import {scenarios} from './src/walk-scenarios.js';
    import {walkVisits} from './src/walk-visits.js';
    import {english} from './src/language.js';
    const view=fieldActivities(document.body,english,false,id=>view.talk(scenarios(english,id)));
    window.situations=()=>view.talk(scenarios(english));
    const visits=walkVisits(english);
    window.visit=(id,title,reduced=true)=>view.talk(visits.open(id,title,reduced,view.study));
  `}});
const file=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
const html='<!doctype html><style>*{box-sizing:border-box}'+file('.css')+'</style><body><script type="module">'+file('.js').replaceAll('</script','<\\/script')+'</script>';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
try{
  for(const lang of ['zh-TW','en']){
    const page=await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce'});
    const failures=[];
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>failures.push(e.message));
    await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('http://atlas.test/?lang='+lang);
    await page.waitForFunction(()=>window.visit!==undefined);
    const open=async({id,name})=>page.evaluate(([id,name])=>window.visit(id,name),[id,name]);
    const close=async()=>{
      assert.ok(await page.locator('dialog[open]').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog[open]',{state:'detached'});
    };
    const rooms=places.filter(p=>p.interior&&p.id!=='campus'||p.id==='garden');
    for(const room of rooms){
      await open(room);
      const first=page.locator('dialog[open] .field-answers button').first();
      await first.click();
      if(room.id==='hospital'){
        await page.locator('.field-answers').last().locator('button').last().click();
        assert.match(await page.textContent('.field-explanation'),/A01/);
        const back=await page.locator('.field-back').boundingBox();
        assert.ok(back.y>=0&&back.y+back.height<=568);
      }
      if(['school','garden'].includes(room.id)){
        await page.click('dialog .field-continue');
        await first.click();
      }else if(['tower','village-store','souvenir-shop','market'].includes(room.id)){
        await page.click('dialog .field-continue');
        assert.match(await page.textContent('.field-explanation'),/NT\$/);
      }
      assert.ok(await page.textContent('.field-explanation'),room.id);
      if(room.id==='school'){
        await page.locator('.field-continue').last().click();
        assert.match(await page.textContent('.walk-activity h3'),/1 \/ 2/);
      }
      await close();
    }
    for(let i=0;i<situationCount;i++){
      await page.evaluate(()=>window.situations());
      const choices=page.locator('dialog[open] .field-answers button');
      await choices.nth(i).click();
      for(let turn=0;turn<2;turn++){
        for(const index of [0,1]){
          await choices.nth(index).click();
          assert.ok(await page.textContent('.field-explanation'));
        }
        await page.locator('.field-continue').first().click();
      }
      await close();
    }
    await open({id:'cinema'});
    assert.equal(await page.locator('.film-stage.moving').count(),0);
    for(let i=1;i<=5;i++){
      assert.ok((await page.textContent('.film-stage p')).startsWith(i+' / 5'));
      if(i<5)await page.click('.film-stage button:last-child');
    }
    await page.click('.film-stage button:nth-child(2)');
    await close();
    assert.deepEqual(failures,[]);
    console.log(lang,rooms.length,'visits,',situationCount,'situations and cinema passed');
    await page.close();
  }
}finally{await browser.close();}

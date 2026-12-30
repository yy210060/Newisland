// Browser regression for the built public exhibitions. Local files and fixtures only.
// Run npm run build:pages first, then node scripts/check-observatory.mjs.
import assert from 'node:assert/strict';
import {resolve,sep} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {stories} from '../src/observatory-stories.js';
const root=resolve(process.env.ATLAS_QA_DIST??'artifacts/cloudflare-pages');
const shots=process.env.ATLAS_QA_ARTIFACTS;
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',args:['--disable-webgl']});
const origin='http://atlas.test';
const catalog={items:stories.map(({id})=>({id,key:id})),recommended:'hk',archives:[{id:'kr',key:'kr-old'}]};
const api={life:{states:[],now:Date.now(),epoch:Date.now()},observatory:catalog,residents:{records:[]},animals:{records:[]},promo:{items:[]},plaza:{entries:[]}};
try{
 for(const [lang,width,height,contrast] of [['zh-TW',390,844,false],['en',1080,740,false],['en',320,568,true],['zh-TW',1280,860,false]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:contrast?'reduce':'no-preference'});
  const issues=[],scripts=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{issues.push(e.message);console.log('browser error',e.stack?.slice(0,400));});
  await page.addInitScript(high=>{
    localStorage.setItem('scu-atlas-map-style-v1','"ink"');
    localStorage.setItem('scu-atlas-access-v1',JSON.stringify({size:high?'extra':'normal',contrast:high,reduceMotion:high}));
  },contrast);
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin!==origin)return r.abort();
    const name=url.pathname;
    if(name.startsWith('/api/'))return r.fulfill({json:api[name.slice(5)]??{}});
    const path=resolve(root,name==='/'?'index.html':'.'+name);
    if(!path.startsWith(root+sep)||path.endsWith('_worker.js'))return r.abort();
    if(name.endsWith('.js'))scripts.push(name);
    return r.fulfill({path});
  });
  const snap=async id=>{if(shots)await page.screenshot({path:resolve(shots,'public-'+width+'-'+id+'.png')});};
  await page.goto(origin+'/?lang='+lang+'#map');
  const pin=page.locator('[data-ink-island=observatory]');
  await pin.waitFor({state:'attached'});
  await pin.focus();await page.keyboard.press('Enter');
  const panel=page.locator('.geo-atlas');
  await panel.waitFor();
  const canvas=panel.locator('canvas');
  await page.waitForFunction(()=>document.querySelector('.geo-readout')?.textContent.length>0);
  await snap('hk');
  const checkWidth=async()=>assert.ok(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),width+' overflow');
  await checkWidth();
  assert.equal(await panel.locator('button[data-region]').count(),8);
  const selected=async id=>assert.equal(await panel.locator('[data-region='+id+']').getAttribute('aria-pressed'),'true');
  await selected('hk');
  await canvas.focus();
  const at=()=>page.textContent('.geo-readout');
  const original=await at();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(origin=>document.querySelector('.geo-readout').textContent!==origin,original);
  await page.keyboard.press('+');await page.keyboard.press('Home');
  await page.waitForFunction(origin=>document.querySelector('.geo-readout').textContent===origin,original);
  let box=await canvas.boundingBox();
  // Taiwan is east and slightly north of the Hong Kong marker.
  const radius=.427*Math.min(box.width,box.height);
  const hit={x:box.width/2+radius*.116,y:box.height/2-radius*.05};
  if(width<500)await canvas.tap({position:hit});
  else await canvas.click({position:hit});
  await selected('tw');
  await panel.locator('.geo-feature').click();
  await page.waitForFunction(origin=>document.querySelector('.geo-readout').textContent===origin,original);
  await canvas.scrollIntoViewIfNeeded();
  box=await canvas.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();await page.mouse.move(box.x+box.width/2+70,box.y+box.height/2,{steps:4});await page.mouse.up();
  await page.waitForFunction(origin=>document.querySelector('.geo-readout').textContent!==origin,original);
  for(const item of stories){
    await panel.locator('[data-region='+item.id+']').click();
    await selected(item.id);
    assert.ok((await panel.locator('.geo-heading').textContent()).includes(item[lang==='en'?'en':'zh'].title));
    await panel.locator('[data-read]').click();
    await checkWidth();
    assert.equal(await panel.locator('.geo-reader a').count(),item.sources.length);
    if(item.id==='hk')await snap('story');
    await page.keyboard.press('Escape');
    await canvas.waitFor({state:'visible'});
  }
  await panel.locator('.geo-feature').click();
  await selected('hk');
  await panel.locator('.geo-archive summary').click();
  await panel.locator('[data-edition]').click();
  await panel.locator('[data-back]').first().click();
  await page.keyboard.press('Escape');await panel.waitFor({state:'detached'});
  assert.ok(!scripts.some(s=>/three\.module-|\/world-|observatory-world-/.test(s)));
  await page.goto(origin+'/text.html?lang='+lang+'#text-observatory');
  await page.waitForFunction(()=>document.querySelectorAll('#text-exhibitions summary').length===9);
  assert.equal(await page.locator('#text-exhibitions details').count(),9);
  assert.ok((await page.locator('#text-exhibitions summary').first().textContent()).includes(lang==='en'?'Hong Kong':'香港'));
  assert.equal(await page.locator('#text-exhibitions p:not([data-text-block])').count(),0);
  assert.deepEqual(issues,[]);
  await page.close();
  console.log('Passed',lang,width,height,contrast?'high contrast':'standard');
 }
}finally{await browser.close();}

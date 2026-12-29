import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

// Exercise the built page without WebGL, a live backend, or a network connection.
// Hold only the world chunk. Releasing with an error exercises recovery links.
const root = resolve(process.argv[2] || 'dist');
const shots = process.env.ATLAS_QA_SCREENSHOTS;
const base = 'http://127.0.0.1:4173';
const types = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html;charset=utf-8', '.webp':'image/webp', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.jpg':'image/jpeg' };
const now = Date.now();
const fixtures = {
  '/api/promo': {items:[],screenItems:[],canSignIn:false,canManage:false},
  '/api/plaza': {entries:[]}, '/api/animals': {records:[]}, '/api/residents': {records:[]},
  '/api/life': {states:[],now,epoch:now,travelEpoch:now},
  '/api/weather': {city:'台北',temp:24,code:2,isDay:true,cloud:25,rain:0,wind:8,fetchedAt:now}
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium', args: ['--no-sandbox','--disable-webgl','--disable-background-networking'] });
const issues = [];
let cases = 0;
async function run(lang, enlarged, reduced, link) {
  const english = lang === 'en';
  const id = [lang,enlarged?'2x':'normal',reduced?'still':'motion'].join('-');
  const context = await browser.newContext({
    viewport:{width:390,height:844}, locale:english?'en-US':'zh-TW', reducedMotion:reduced?'reduce':'no-preference',
    serviceWorkers:'block'
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>issues.push(id+' '+e.stack?.slice(0,200)));
  if (enlarged) await page.addInitScript(()=>localStorage.setItem('scu-atlas-access-v1',JSON.stringify({contrast:true,size:'max'})));
  const gate = Promise.withResolvers();
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url());
    if(url.origin!==base || route.request().method()!=='GET')return route.abort();
    if(url.pathname.startsWith('/api/')) return route.fulfill({json:fixtures[url.pathname]??{}});
    if(/^\/assets\/world-[^/]+\.js$/.test(url.pathname)){
      await gate.promise;
      return route.abort('failed');
    }
    const path = resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!path.startsWith(root+sep))return route.abort();
    const body = await readFile(path).catch(()=>null);
    return body ? route.fulfill({body,contentType:types[extname(path)]||'application/octet-stream'}) : route.fulfill({status:404,body:''});
  });
  const panel = page.locator('#island-opening');
  const toggle = panel.locator('.opening-links button');
  const textLink = panel.locator('.opening-links a');
  const frames = () => page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const snapshot = async suffix => {
    if(shots)await panel.screenshot({path:resolve(shots,id+'-'+suffix+'.png')});
  };
  const positions = () => page.locator('.island-train').evaluateAll(cars=>cars.map(car=>getComputedStyle(car).offsetDistance));
  const measure = async (width,height,failed=false)=>{
    await page.setViewportSize({width,height});
    await panel.scrollIntoViewIfNeeded();
    await frames();
    const data = await panel.evaluate(p=>{
      const train=p.querySelector('svg');
      const elements=[...p.querySelectorAll(':scope > strong,svg,#world-status,progress,.opening-links button,.opening-links a')].filter(e=>e.offsetWidth||e.getBoundingClientRect().width);
      const {width,height}=p.getBoundingClientRect();
      const overflows = elements.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.tagName);
      return {width,height,art:Math.round(train.getBoundingClientRect().width),overflows,x:p.scrollWidth-p.clientWidth,y:p.scrollHeight-p.clientHeight,
        text:p.innerText,language:document.documentElement.lang,root:document.documentElement.scrollWidth-innerWidth};
    });
    const name=id+' '+(failed?'error':'initial')+' '+width;
    cases++;
    if(data.overflows.length||data.x>1||data.root>1)issues.push([name,'horizontal overflow',data]);
    if(english && /[\p{Script=Han}]/u.test(data.text))issues.push([name,'untranslated',data.text]);
    if(data.y>1)issues.push([name,'vertical overflow',data.y]);
    if(!failed && data.art<150)issues.push([name,'missing artwork',data.art]);
    if(shots)await snapshot(width+(failed?'-failed':''));
  };
  try{
    const request=page.waitForRequest(/\/assets\/world-[^/]+\.js(?:\?|$)/);
    await page.goto(base+'/?lang='+lang,{waitUntil:'domcontentloaded'});
    await request;
    await panel.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await panel.getByRole('progressbar',{name:english?'Map loading progress':'地圖載入進度'}).count(),1);
    assert.equal(await panel.getByRole('status').count(),1);
    assert.equal(await page.locator('#map > :is(.map-header,.map-footer,.lens-dock,#viewport)[inert]').count(),4);
    assert.equal(await toggle.isVisible(),!reduced);
    assert.equal(await textLink.getAttribute('href'),english?'/text.html?lang=en':'/text.html');
    assert.equal(await panel.locator('.island-train').count(),2);
    if(reduced) {
      assert.equal(await panel.evaluate(p=>[...p.querySelectorAll('.island-train')].every(e=>!e.getAnimations().length)),true);
    }else{
      const waitMotion = previous => page.waitForFunction(before => {
        const trains=[...document.querySelectorAll('#island-opening .island-train')];
        return trains.length===2&&trains.every((train,i)=>getComputedStyle(train).offsetDistance!==before[i]);
      },previous);
      await waitMotion(await positions());
      const name=await toggle.innerText();
      await toggle.press('Enter');
      await frames();
      assert.notEqual(await toggle.innerText(),name);
      const paused=await positions();
      assert.equal(await panel.evaluate(p=>[...p.querySelectorAll('.island-train')].every(e=>getComputedStyle(e).animationPlayState==='paused')),true);
      await frames();
      assert.deepEqual(await positions(),paused);
      await toggle.press('Space');
      await waitMotion(paused);
      assert.equal(await toggle.innerText(),name);
    }
    for(const [width,height] of [[1280,800],[390,844],[320,568],[844,390],[568,320]])await measure(width,height);
    if(!link){
      gate.resolve();
      await page.locator('#island-opening.failed').waitFor();
      assert.equal(await toggle.isVisible(),false);
      assert.equal(await panel.locator('progress').isVisible(),false);
      assert.match(await panel.locator('#world-status').innerText(),english?/ink scroll or the text-only atlas/:/山水長卷或純文字版/);
      assert.equal(await panel.locator('#world-status button:visible').count(),1);
      assert.equal(await page.locator('#map > :is(.map-header,.map-footer,.lens-dock,#viewport)[inert]').count(),4);
      await textLink.focus();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>!!document.activeElement.closest('.map-header,.map-footer,.lens-dock,#viewport')),false);
      for(const [w,h] of [[320,568],[844,390]])await measure(w,h,true);
    }
    await textLink.press('Enter');
    await page.waitForURL(url=>url.pathname==='/text.html');
    assert.equal(new URL(page.url()).searchParams.get('lang'),english?'en':null);
    await page.locator('h1').first().waitFor();
    console.log(id,'passed',link?'direct text':'offline fallback');
  }catch(e){issues.push([id,String(e).slice(0,350)]);console.log('error',id,String(e).slice(0,280));await snapshot('error').catch(()=>{})}
  finally{gate.resolve();await context.close()}
}
try {
  if(shots)await mkdir(shots,{recursive:true});
  for(const lang of ['zh-TW','en'])for(const large of [false,true])for(const reduced of [false,true])await run(lang,large,reduced,reduced);
  console.log(cases,'layouts tested');
  assert.deepEqual(issues,[]);
}finally{await browser.close()}

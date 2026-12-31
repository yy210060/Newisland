// After npm run build:pages, run node scripts/check-room-studio.mjs [mobile|desktop|drag-mobile|drag-desktop].
// Only local assets and an isolated SQLite fixture are used, including for claims.
import {database} from './qa-database.mjs';
import worker from '../worker/worker.js';
import assert from 'node:assert/strict';
import {mkdir,readdir} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import news from '../content/weekly-news.json' with {type:'json'};

const assets=resolve(process.env.ATLAS_QA_DIST??'artifacts/cloudflare-pages');
const output=resolve(process.env.ATLAS_QA_ARTIFACTS??'artifacts/qa/studio');
await mkdir(output,{recursive:true});
const origin='http://atlas.test';
const now=Date.parse('2026-12-28T06:12:00Z');
const fixtures={
  '/api/observatory':{recommended:'hk',items:['hk','kr','ua','ps','ir','mm','jp','tw'].map(id=>({id,key:id})),archives:[]},
  '/api/weekly-news':news,'/api/weather':{cloud:28,isDay:true,temp:24,code:2,rain:0,wind:7,windDirection:242,
    sunrise:'2026-12-28T06:18',sunset:'2026-12-28T17:08',fetchedAt:now},
  '/api/life':{now,epoch:now-2000,states:residents.map((item,i)=>residentPhase(item,i,now-2000,now)),entries:[]},
  '/api/promo':{items:[],canSignIn:false,canManage:false},'/api/animals':{records:[]},
  '/api/residents':{records:[]},'/api/plaza':{entries:[]}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE??'/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']});
const devices=process.argv.slice(2);
try {
  for(const device of devices.length?devices:['mobile','desktop']){
    const db=database(),mobile=!device.endsWith('desktop');
    let cookie;
    const changes=[];
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1040,height:720},deviceScaleFactor:1,
      isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    const issues=[],requests=[];
    page.on('pageerror',e=>console.log('pageError',e.stack)||issues.push(e.message));
    page.on('console',line=>{if(line.type()==='error'&&/shader|webgl|three/i.test(line.text()))issues.push(line.text());});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const name=url.pathname;
      if(name==='/api/residents'||name==='/api/studio'){
        const req=route.request(),method=req.method();
        const res=await worker.fetch(new Request(req.url(),{
          method,headers:cookie?{cookie}:{},body:req.postData()
        }),{DB:db});
        if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
        if(method!=='GET')changes.push([method,name,res.status]);
        return route.fulfill({status:res.status,json:await res.json()});
      }
      if(Object.hasOwn(fixtures,name))return route.fulfill({json:fixtures[name]});
      const path=resolve(assets,name==='/'?'index.html':'.'+decodeURIComponent(name));
      if(!path.startsWith(assets+sep)||path.endsWith('_worker.js'))return route.abort();
      requests.push(name);
      return route.fulfill({path});
    });
    page.setDefaultTimeout(90000);
    if(device.startsWith('drag-')){
      // Load only the actual production studio bundle and styles. Exercise
      // touch capture without rendering the archipelago in the background.
      const files=await readdir(resolve(assets,'assets'));
      const bundle=files.find(name=>/^room-studio-.*\.js$/.test(name));
      const styles=files.filter(name=>/^(atlas|studio-shell)-.*\.css$/.test(name))
        .map(name=>'<link rel="stylesheet" href="/assets/'+name+'">').join('');
      assert.ok(bundle&&styles);
      await page.route(origin+'/room-test',route=>route.fulfill({contentType:'text/html',body:
        '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'<main id="map" class="map"></main>'}));
      await page.goto(origin+'/room-test');
      await page.evaluate(async({bundle,mobile})=>{
        const {roomStudio}=await import('/assets/'+bundle);
        window.saved=[];
        window.studio=roomStudio({person:{id:'resident-02'},en:!mobile,apply:state=>saved.push(state)});
      },{bundle,mobile});
      const room=()=>page.evaluate(()=>studio.state);
      const shot=async name=>page.screenshot({path:resolve(output,device+'-'+name+'.png')});
      const press=selector=>page.locator(selector).click();
      const ctr=async (selector,x=.5,y=.5)=>{
        const r=await page.locator(selector).boundingBox();
        return {x:r.x+r.width*x,y:r.y+r.height*y};
      };
      const session=mobile?await page.context().newCDPSession(page):null;
      async function send(type,p){
        if(mobile)await session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:p?[{...p,id:1}]:[]});
        else if(type==='Start'){await page.mouse.move(p.x,p.y);await page.mouse.down();}
        else if(type==='Move')await page.mouse.move(p.x,p.y);
        else await page.mouse.up();
      }
      async function drag(a,b,name,cancel){
        await send('Start',a);
        for(let i=1;i<=6;i++)await send('Move',{x:a.x+(b.x-a.x)*i/6,y:a.y+(b.y-a.y)*i/6});
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        if(name)await shot(name);
        if(cancel)await page.keyboard.press('Escape');
        await send('End');
        await page.waitForTimeout(90);
        assert.equal(await page.locator('[data-room-drag]').count(),0);
      }
      try{
        await press('[data-empty]');
        const canvas='.studio-view canvas';
        const image='[data-add=bed1] i';
        await page.locator(image).scrollIntoViewIfNeeded();
        const angled=await ctr(canvas,.3,.6);
        await drag(await ctr(image),angled,'angled');
        assert.equal((await room()).items.length,1,'place in the initial perspective');
        await drag(angled,await ctr('.studio-head'));
        assert.equal((await room()).items.length,1,'release outside cancels a move');
        await drag(angled,await ctr('.studio-panel'));
        assert.equal((await room()).items.length,0,'pick in the initial perspective');
        await press('[data-ui=undo]');
        await press('[data-ui=undo]');
        await press('[data-tab=catalog]');
        await page.locator(image).scrollIntoViewIfNeeded();
        await press('[data-plan]');
        const left=await ctr(canvas,.30),right=await ctr(canvas,.7);
        await drag(await ctr(image),left,'preview',true);
        assert.equal((await room()).items.length,0,'cancelled drag cannot click-add');
        await drag(await ctr(image),left);
        assert.equal((await room()).items.length,1);
        assert.ok((await room()).items[0].x<-1.5);
        await shot('placed');
        const before=await room();
        await drag(await ctr(image),left,'overlap');
        assert.deepEqual(await room(),before,'overlap must not alter the layout');
        await drag(left,right);
        assert.ok((await room()).items[0].x>1.5);
        await drag(right,await ctr('.studio-panel'),'storing');
        assert.equal((await room()).items.length,0);
        await shot('stored');
        assert.equal(await page.locator('[data-unpack]').count(),1);
        await press('[data-ui=undo]');assert.equal((await room()).items.length,1);
        await press('[data-ui=redo]');assert.equal((await room()).items.length,0);
        const packed='[data-unpack="0"]';
        await page.locator(packed).scrollIntoViewIfNeeded();
        await drag(await ctr(packed+' i'),left);
        assert.equal((await room()).items.length,1);
        assert.equal(await page.locator('[data-unpack]').count(),0);
        await press('[data-tab=edit]');
        await press('[data-remove]');
        await page.locator(packed).press('Enter');
        assert.equal((await room()).items.length,1);
        const x=(await room()).items[0].x;
        await page.locator('[data-rotate]').press('ArrowRight');
        assert.ok((await room()).items[0].x>x);
        assert.deepEqual(await page.evaluate(()=>saved),[]);
        const expected=await room();
        await press('.studio-commit');
        assert.deepEqual(await page.evaluate(()=>saved),[expected]);
        assert.deepEqual(changes,[]);
        assert.deepEqual(issues,[]);
        console.log(device,'verified 3D and plan drag, cancel, overlap, stash, undo, redo, restore, keys and explicit save');
      }catch(err){
        await shot('error');
        console.log(await room());
        throw err;
      }finally{
        await session?.detach();
        await page.close();
      }
      continue;
    }
    await page.goto(origin+(mobile?'/#map':'/?lang=en#map'));
    await page.waitForSelector('[data-action="people"]:visible');
    const click=async sel=>{console.log('click',sel);await page.locator(sel).first().click();};
    const c=id=>click('[data-community="'+id+'"]:visible');
    async function shot(name){
      await page.waitForTimeout(500);
      const overflow=await page.locator('.island-studio[open],.studio-main,.studio-list,.studio-panel').evaluateAll(
        els=>els.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className));
      assert.deepEqual(overflow,[],name);
      await page.screenshot({path:resolve(output,device+'-'+name+'.jpg'),type:'jpeg',quality:90});
    }
    const zoomLevel=()=>page.locator('#zoom-level').evaluate(el=>parseInt(el.textContent,10));
    const checkZoom=async(before,increase)=>{
      await page.waitForFunction(({before,increase})=>{
        const now=parseInt(document.querySelector('#zoom-level').textContent,10);
        return increase?now>before:now<before;
      },{before,increase},{timeout:30000});
    };
    async function checkMap(){
      await page.waitForSelector('.island-studio',{state:'detached'});
      assert.equal(await page.locator('dialog[open]').count(),0,'exit leaves no modal intercepting the map');
      const initial=await zoomLevel();
      await click('[data-action=zoom-in]');await checkZoom(initial,true);
      const zoomed=await zoomLevel();
      await click('[data-action=zoom-out]');await checkZoom(zoomed,false);
    }
    async function gesture(){
      const canvas=page.locator('#viewport canvas');
      await canvas.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const point=await canvas.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        for(const row of [.58,.71,.47,.64])for(const col of [.32,.63,.45,.54,.73]){
          const x=Math.round(rect.left+rect.width*col),y=Math.round(rect.top+rect.height*row);
          if([-16,0,16].every(dx=>document.elementFromPoint(x+dx,y)===el))return {x,y};
        }
      });
      assert.ok(point);
      const before=await zoomLevel();
      if(mobile){
        const touch=await page.context().newCDPSession(page);
        const pinch=(type,w)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:w?
          [-w,w].map((dx,id)=>({x:point.x+dx,y:point.y,id})):[]});
        await pinch('touchStart',16);await pinch('touchMove',20);await pinch('touchMove',24);
        await pinch('touchEnd');await touch.detach();
      }else{
        await page.mouse.move(point.x,point.y);await page.mouse.wheel(0,-220);
      }
      await checkZoom(before,true);
    }
    async function checkExit(){
      await page.waitForSelector('#map.opening-done');
      const entry='[data-join-entry=map]';
      await click(entry);await c('join-try');
      await page.waitForSelector('.studio-view canvas');
      assert.equal(await page.locator('dialog[open]').count(),1);
      await click('[data-key=height][aria-pressed=false]');
      await click('[data-ui=close]');await click('[data-ui=resume]');
      await click('[data-ui=close]');await click('[data-ui=discard]');
      await checkMap();await gesture();await shot('after-discard');
      await click(entry);await c('join-try');await page.waitForSelector('.island-studio[open]');
      await page.keyboard.press('Escape');await checkMap();
      await click(entry);await c('join-try');await click('.studio-commit');
      await page.waitForSelector('#dialog[open] #claim-form');
      await page.fill('#claim-form [name=nickname]','Draft only');
      await c('draft-style');await click('[data-ui=close]');await checkMap();
      await click(entry);await c('join-claim');
      assert.equal(await page.inputValue('#claim-form [name=nickname]'),'Draft only');
      await click('[data-action=close-dialog]');
      assert.deepEqual(changes,[]);
      console.log(device,'verified discard, Escape, form return and map zoom');
    }
    try{
      await checkExit();
      await click('[data-action="people"]:visible');
      await click('[data-community="tab"][data-value="unclaimed"]');
      await click('[data-community="person"][data-value="resident-02"]');
      await c('claim-resident');
      await page.fill('#claim-form input[name=nickname]','Demo');
      await c('draft-style');
      await page.waitForSelector('.studio-view canvas');await shot('draft');
      assert.equal(await page.locator('[data-mode] [value=night]').textContent(),mobile?'睡衣':'Sleep');
      assert.equal(await page.locator('[data-mode] [value=swim]').textContent(),mobile?'游泳':'Swim');
      await click('[data-key=height][data-value=tall]');
      await click('[data-tab=clothes]');await click('[data-key=shirt][data-value=tea]');
      await click('.studio-commit');
      assert.equal(db.sql.prepare('select count(*) n from claims').get().n,0);
      await click('#claim-form [name=save]');
      await page.waitForSelector('[data-community=home-studio]');
      assert.ok(!requests.some(s=>s.includes('furniture-cards')||s.includes('/room-studio-')));
      await c('style-studio');await click('[data-key=height][aria-pressed=false]');
      await page.keyboard.press('Escape');await click('[data-ui=discard]');await checkMap();
      assert.deepEqual(changes,[['POST','/api/residents',201]]);
      await click('[data-join-entry=map]');await c('person');
      await c('home-studio');await page.waitForSelector('.studio-view canvas');await shot('editor');
      assert.ok(!requests.some(s=>s.includes('furniture-cards')));
      await click('[data-empty]');
      await page.waitForSelector('[data-add=bed1]');
      await click('[data-add=bed1]');
      await click('[data-ui=undo]');await click('[data-ui=undo]');
      await click('[data-tab=themes]');
      await click('[data-theme=coast]');await click('[data-night]');await shot('night');
      await click('[data-night]');await click('[data-tab=catalog]');await shot('catalog');
      assert.ok(requests.some(s=>s.includes('furniture-cards')));
      await page.selectOption('[data-category]','plant');
      await click('[data-add=plant9]');await shot('edit');
      await click('[data-ui=undo]');await click('[data-ui=redo]');
      await page.keyboard.press('Escape');
      await click('[data-ui=resume]');
      assert.equal(changes.length,1);
      await click('[data-tab=finish]');await page.fill('[data-color=wall]','#bdebe1');
      await click('.studio-commit');await page.waitForSelector('.studio-room',{state:'detached'});
      await c('visit-suite');await page.waitForSelector('[data-dest]');await shot('visit');
      await page.selectOption('[data-dest]','0');
      await click('[data-use]');await shot('sleep');
      await click('[data-rest]');
      const {studio}=JSON.parse(db.sql.prepare("SELECT profile FROM claims WHERE item='resident-02'").get().profile);
      const shelf=studio.home.items.findIndex(p=>/^storage[4-8]$/.test(p.id));
      assert.ok(shelf>=0);
      await page.selectOption('[data-dest]',String(shelf));
      await click('[data-use]');
      await page.waitForSelector('.studio-lesson button');await shot('read');
      await click('.studio-lesson button');await click('[data-zoom]');
      await shot('zoom');
      await click('.studio-commit');
      assert.equal(studio.style.daily.height,'tall');
      assert.equal(studio.style.daily.shirt,'tea');
      assert.equal(studio.home.wall,'#bdebe1');
      assert.equal(studio.home.items.at(-1).id,'plant9');
      assert.equal(studio.home.theme,'coast');
      await c('resident-room');
      await page.waitForSelector('#floor-picker');await page.waitForTimeout(4200);await shot('cut');
      await page.selectOption('#floor-picker','resident-01');await page.waitForTimeout(1500);await shot('other');
      assert.deepEqual(changes,[['POST','/api/residents',201],['PUT','/api/studio',200]]);
      assert.equal(await page.locator('.island-studio').count(),0);
      console.log(device,'checked creation, save, visit, lesson and floor switch');
      assert.deepEqual(issues,[]);
    }catch(e){console.log((await page.locator('body').innerText()).slice(-350));await shot('error');throw e;}
    await page.close();
  }
}finally{await browser.close()}

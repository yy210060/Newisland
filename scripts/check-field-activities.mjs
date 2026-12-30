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
    import './src/walk.css';
    import {goFishing} from './src/angling-view.js';
    import {AmbientLight,PerspectiveCamera,Scene,Vector3,WebGLRenderer} from 'three';
    window.showRoom=id=>studyRoom(document.body,id,false);
    window.start=()=>{
      const activities=fieldActivities(document.body,false);
      window.guide=activities.book;
      // Supply just the street's existing WebGL canvas, camera and clock.
      // Opening the guide is optional and must preserve this scene and phase.
      const tray=document.getElementById('walk-tray'),button=document.getElementById('walk-interact');
      const root=new Scene(),view=new PerspectiveCamera(),focus=new Vector3();
      root.add(new AmbientLight(0xffffff,2));
      const walker={feet:new Vector3(),setPose(pose){this.pose=pose;}};
      let renderer,pending=0,previous=0;
      function draw(now){
        pending=0;
        const game=walker.play;
        if(!game)return;
        game.step(Math.min(.1,(now-previous)/1000));
        previous=now;
        game.aim(view,focus,innerWidth/innerHeight);
        renderer.render(root,view);
        if(!game.paused)redrawStreet();
      }
      function redrawStreet(){if(!pending)pending=requestAnimationFrame(draw);}
      const scene={playWorld:{scene:root},walkReduced:true,redrawStreet};
      window.shore={walker,root};
      window.fish=(id,english=false)=>{
        if(!renderer){
          renderer=new WebGLRenderer({canvas:document.getElementById('world')});
          renderer.setSize(innerWidth,innerHeight);
        }
        const site=fishingSites.find(s=>s.id===id);
        walker.feet.set(site.x,site.y,site.z);
        goFishing({tray,walker,scene,activities,english,site,button});
      };
    };
  `}});
const file=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text;
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>dialog{padding:0} *{box-sizing:border-box}
body{margin:0}#world,#walk-tray{position:fixed;inset:0}#walk-tray{container-type:size}
${file('.css')}</style>
<body><canvas id="world"></canvas><div id="walk-tray"><button id="walk-interact">釣魚</button></div><script type="module">${file('.js').replaceAll('</script','<\\/script')}</script></body></html>`;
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
  async function inlinePhase(phase){
    await page.waitForSelector('#shore-fishing[data-phase="'+phase+'"]');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.deepEqual(await page.locator('canvas').evaluateAll(canvases=>canvases.map(c=>c.id)),['world']);
  }
  async function returnFromGuide(phase){
    await page.click('.field-back');
    // Native dialog close events release the model preview asynchronously.
    await page.waitForSelector('dialog canvas',{state:'detached'});
    await inlinePhase(phase);
  }
  async function inWorldFish(){
    await page.waitForFunction(()=>window.shore.root.getObjectByName('shore-catch')?.visible);
    const id=await page.evaluate(()=>window.shore.root.getObjectByName('shore-catch').children[0].name.slice(5));
    assert.ok(species.some(f=>f.id===id));
    assert.ok(await page.evaluate(id=>!!window.shore.root.getObjectByName('fish-'+id),id));
    return id;
  }
  for(const {id,habitat,name} of fishingSites){
    await page.evaluate(id=>window.fish(id),id);
    await inlinePhase('ready');
    assert.equal(await page.textContent('#fish-place'),name);
    assert.equal(await page.isVisible('#fish-survey'),habitat==='reef');
    assert.ok(await page.evaluate(()=>{
      const {walker,root}=window.shore;
      return walker.pose==='fish'&&walker.playOpen&&walker.play.usesStreetAvatar&&
        root.getObjectByName('shore-line')?.visible&&root.getObjectByName('shore-float')?.visible;
    }));
    if(id==='angling'){
      const act=()=>page.click('#fish-act');
      await act();
      await inlinePhase('waiting');
      await page.keyboard.press('v');
      assert.equal(await page.getAttribute('#fish-zoom','aria-pressed'),'true');
      await page.waitForSelector('#fish-act.biting');
      await page.keyboard.press('b');
      await page.waitForSelector('.fish-card');
      assert.ok(await page.evaluate(()=>window.shore.walker.play.paused));
      await returnFromGuide('bite');
      await page.keyboard.press('e');
      await inlinePhase('reeling');
      await page.keyboard.press('q');
      assert.equal(await page.locator('#fish-meter meter').evaluate(m=>m.value),0);
      for(let i=0;i<18&&await page.isVisible('#fish-loosen');i++){
        if(await page.locator('meter').evaluate(m=>m.value>57))await page.click('#fish-loosen');
        else await act();
      }
      assert.match(await page.textContent('#fish-update'),/cm/);
      await inlinePhase('caught');
      const landed=await inWorldFish();
      await page.click('#fish-book');
      await page.waitForSelector('.fish-tools:not([hidden])');
      assert.equal(await page.inputValue('#fish-species'),landed);
      await page.selectOption('#fish-species','mahi');
      await returnFromGuide('caught');
      assert.equal(await inWorldFish(),landed);
      await act();
      await inlinePhase('ready');
      assert.match(await page.textContent('#fish-count'),/1/);
      await page.waitForFunction(()=>!window.shore.root.getObjectByName('shore-catch').visible);
    }else if(habitat==='reef'){
      await page.click('#fish-survey');
      await inlinePhase('survey');
      assert.equal(await inWorldFish(),'clown');
      await page.click('#fish-book');
      assert.equal(await page.inputValue('#fish-species'),'clown');
      await returnFromGuide('survey');
      await page.click('#fish-act');
      await inlinePhase('ready');
    }
    if(id==='angling')await page.click('#fish-exit');
    else await page.keyboard.press('Escape');
    assert.equal(await page.locator('#shore-fishing').count(),0);
    assert.ok(await page.evaluate(()=>{
      const {root,walker}=window.shore;
      return !root.getObjectByName('shore-angling')&&!walker.playOpen&&!walker.play&&!walker.pose&&
        document.activeElement.id==='walk-interact';
    }));
  }
  await page.reload();
  await page.evaluate(()=>{window.start();window.guide();});
  await page.waitForSelector('.fish-card');
  assert.equal(await page.locator('.fish-card').count(),8);
  assert.equal(await page.locator('.fish-card img').count(),8);
  assert.match(await page.textContent('.fish-intro'),/2 \/ 8/);
  await page.click('.fish-card[data-fish=salmon]');
  assert.match(await page.textContent('.fish-game i'),/Oncorhynchus masou formosanus/);
  await page.click('.fish-bookmark');
  await page.click('.stream-study button:not([data-fin])');
  assert.match(await page.textContent('.fish-index label'),/2 \/ 8/);
  await page.click('.stream-study [data-fin]');
  assert.match(await page.textContent('.fish-index label'),/3 \/ 8/);
  assert.doesNotMatch(await page.textContent('.fish-log'),/cm|釣點/);
  await page.reload();
  await page.evaluate(()=>{window.start();window.guide();});
  await page.waitForSelector('.fish-card[data-fish=salmon]');
  assert.match(await page.textContent('.fish-card[data-fish=salmon] .fish-stamp'),/✓★/);
  await page.click('.fish-card[data-fish=milkfish]');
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
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await page.click('.fish-card[data-fish=salmon]');
  assert.equal(await page.getAttribute('.fish-bookmark','aria-pressed'),'true');
  assert.ok(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await close();
  // A large-text user can still cast and exit without horizontal scrolling.
  await page.evaluate(()=>document.documentElement.classList.add('high-contrast'));
  for(const english of [true,false]){
    await page.evaluate(en=>window.fish('angling-village',en),english);
    await inlinePhase('ready');
    await page.keyboard.press('e');
    await inlinePhase('waiting');
    await page.keyboard.press('e');
    await inlinePhase('lost');
    await page.click('#fish-survey');
    await inlinePhase('survey');
    for(const selector of ['#shore-fishing','.shore-strip']){
      assert.ok(await page.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    assert.ok(await page.locator('#shore-fishing button:visible').evaluateAll(items=>
      items.every(el=>el.offsetWidth>=44&&el.offsetHeight>=44)));
    await page.click('#fish-act');
    await inlinePhase('lost');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#shore-fishing',{state:'detached'});
  }
  assert.deepEqual(failures,[]);
  console.log('Passed room lessons, all fishing sites, catch, observation, release, saved guide and model controls.');
}finally{await browser.close();}

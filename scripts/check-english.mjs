// node scripts/check-english.mjs [desktop mobile small landscape] [--all] [--shots] [--strict]
// Browser-only exercise of a built bundle. All API responses are synthetic.
// --baseline accepts a Chinese-only build for checking this test before localization.
// --all includes every profile, facility and node. --strict fails on any finding.
import { access, mkdir, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { residents, representatives } from '../src/citizens.js';
import { islands } from '../src/islands.js';
import { stations } from '../src/rail-data.js';
import { places } from '../src/places.js';
import { residentPhase } from '../src/life-data.js';
import weekly from '../content/weekly-news.json' with { type: 'json' };

const project = fileURLToPath(new URL('../', import.meta.url));
const assets = resolve(process.env.ATLAS_QA_DIST ?? resolve(project, 'artifacts/cloudflare-pages'));
const output = resolve(process.env.ATLAS_QA_ARTIFACTS ?? resolve(project, 'artifacts/qa/english/smoke'));
const args = process.argv.slice(2);
const flags = new Set(args);
const wanted = args.filter(a => !a.startsWith('--'));
const devices = { desktop: [1280, 800], mobile: [390, 844], small: [320, 568], landscape: [844, 390] };
const base = 'http://atlas.test';
const all = flags.has('--all');
const baseline = flags.has('--baseline');
await access(resolve(assets, 'index.html'));
await mkdir(output, {recursive: true});

// Keep the scene clock in sync with the life API fixture for live service panels.
const now = Date.now();

// The dynamically imported scene is a no-op. All controls and their handlers
// come from the real app, as do the ink map and both reading modes.
const stubWorld = `
export function createWorld(root, islands, options) {
  const noop = () => {};
  const ghost = target => new Proxy(target, {get: (obj, key) => key === 'then' ? undefined : obj[key] ?? noop});
  root.dataset.mockWorld = 'ready';
  options.onFirstFrame();
  return ghost({ simulationNow: ${now}, audio: ghost({}), rail: ${JSON.stringify({stopped:true,station:stations[0],next:stations[1],passengers:[residents[1].id]})}, beginPhoto: () => true, scenicPhotos:true, active: false });
}`;
const states = residents.map((item, i) => ({
  ...residentPhase(item, i, now, now), id:item.id, job:item.job.name, hobby:item.interest,
  balance:item.balance, expenses:0, income:0, activities:0, souvenirs:[]
}));
const claims = [{ id: residents[0].id, nickname:'Visitor One', outfit:residents[0].outfit,
  interests:['gender'], mine:true, manual:false, message:'Test visitor' }];
const post = { id:1, nickname:'Visitor One', message:'Sample question', island:'gender', created:now, replies:1 };
const reply = { id:2, nickname:'Visitor Two', message:'Sample reply', created:now };
const getFixture = (url, admin) => {
  const who = url.searchParams.get('resident');
  const mod = url.pathname.startsWith('/api/promo/');
  const screen = url.searchParams.get('channel') === 'screen';
  switch (url.pathname) {
    case '/api/observatory': return {
      recommended: 'hk', archives: [],
      items: ['hk','kr','ua','ps','ir','mm','jp','tw'].map(id => ({ id, key:id }))
    };
    case '/api/weekly-news': return weekly;
    case '/api/weather': return {cloud:28, isDay:true, temp:24, code:2, rain:0, wind:7,
      high:30, low:20, windDirection:242, modelTime:'2026-12-27T12:00', fetchedAt:now};
    case '/api/life': return {now, epoch:now, accountedThrough:now,
      states:who ? states.filter(item=>item.id===who) : states, entries:[]};
    case '/api/animals/directory': return {adoptionIds:[]};
    case '/api/animals': return {records:[]};
    case '/api/promo/claims':
    case '/api/residents': return {records:claims};
    case '/api/plaza':
    case '/api/promo/plaza': return {entries:[{...post,canDelete:mod}], next:null};
    case '/api/plaza/1/replies':
    case '/api/promo/plaza/1/replies': return {entries:[{...reply,canDelete:mod}], next:null};
    case '/api/promo': return {items:[], screenItems:[], canSignIn:true, canManage:admin, deviceAuthorized:false};
    case '/api/promo/manage': return {items:[{id:'sample',version:'1',title:'Sample media',enabled:true,
      kind:screen?'video':'image',source:screen?'link':'file',src:'/cover.jpg'}]};
  }
};

// Never read form values, cookies, storage, requests, or external content.
// Group repeated findings by exact text and its role.
function scan({scope, includeHidden}) {
  const root = document.querySelector(scope);
  if (!root) throw Error('Missing region ' + scope);
  const seen = new Map(), spills = new Map();
  const key = el => el.id ? '#' + el.id : el.localName + (el.classList?.[0] ? '.' + el.classList[0] : '') +
    (el.dataset?.action ? '[data-action="' + el.dataset.action + '"]' : '');
  function check(el, field, value) {
    if (el.matches('a[data-language][lang=zh-TW]') && value==='繁體中文')return;
    if (!value || !/[\p{Script=Han}]/u.test(value)) return;
    const text = value.trim().replace(/[ \r\t\n]+/g,' ').slice(0,220);
    const id = field + ' ' + text;
    if (!seen.has(id)) seen.set(id, {element:key(el), field, text});
  }
  function issue(el, reason, px) {
    const element = key(el);
    const label = el === document.documentElement ? 'viewport' : (el.getAttribute('aria-label') || el.textContent).trim().replace(/\s+/g,' ').slice(0,70);
    const id = [element,reason,label].join('/');
    spills.set(id, {element,label,reason,px:Math.ceil(px)});
  }
  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth+1) issue(doc,'page wider than viewport',doc.scrollWidth-doc.clientWidth);
  if (scope === 'body') {
    check(doc, 'title', document.title);
    for (const meta of document.querySelectorAll('meta[content]')) check(meta, meta.name || meta.getAttribute('property'), meta.content);
  }
  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (el.closest('script,style,noscript,template,textarea')) continue;
    const option = el.matches('option,optgroup');
    const visible = (option ? el.closest('select') : el)?.getClientRects().length > 0;
    if (!visible && !includeHidden) continue;
    for (const attr of ['alt','title','placeholder','aria-label','aria-valuetext','aria-description','aria-roledescription','label']) {
      check(el,attr,el.getAttribute(attr));
    }
    for (const node of el.childNodes) if (node.nodeType===3) check(el,'text',node.nodeValue);
    if (!visible || option || !el.clientWidth || !el.matches('button,summary,select,a,dialog,aside,.dialog-body,.map-footer,.tool-panel,.text-header,.site-header,.map-header')) continue;
    if (el.closest('.skip,.visually-hidden,.ink-view,[inert]')) continue;
    const style = getComputedStyle(el);
    if (style.visibility==='hidden') continue;
    const widthExcess = el.scrollWidth-el.clientWidth;
    if (widthExcess > 2 && !['auto','scroll'].includes(style.overflowX)) issue(el,'content wider than control',widthExcess);
    const rect = el.getBoundingClientRect();
    if (el.scrollHeight-el.clientHeight > 2 && ['hidden','clip'].includes(style.overflowY)) {
      // Hidden status text in the index uses absolute positioning and can
      // inflate ancestor scrollHeight. Inspect the actual pane edges instead.
      const active = el.matches('#index') && el.querySelector(':scope > :not([hidden])');
      const excess = active ? active.getBoundingClientRect().bottom - rect.bottom : el.scrollHeight-el.clientHeight;
      if (excess > 2) issue(el,'clipped vertically',excess);
    }
    const clipped = Math.max(-rect.left,rect.right-doc.clientWidth);
    if (clipped > 2 && !el.closest('.directory-tabs,.ink-view')) {
      let scrollable = false;
      for (let p=el.parentElement; p && p !== doc; p=p.parentElement) {
        if (['auto','scroll'].includes(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth+1) {
          scrollable=true;
          break;
        }
      }
      if (!scrollable) issue(el,'outside viewport horizontally',clipped);
    }
  }
  return { lang:doc.lang, chinese:[...seen.values()], overflow:[...spills.values()] };
}

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args:['--no-sandbox','--disable-background-networking','--disable-webgl','--host-resolver-rules=MAP * ~NOTFOUND']});
try {
  for (const device of (wanted.length ? wanted : ['desktop','mobile'])) {
    if (!devices[device]) throw Error('Unknown device '+device);
    const [width,height] = devices[device];
    const mobile = device!=='desktop';
    const context = await browser.newContext({viewport:{width,height}, isMobile:mobile, hasTouch:mobile, locale:'en-US',
      reducedMotion:'reduce', serviceWorkers:'block', acceptDownloads:false});
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    let admin = false, step = 'start', hasResident=true;
    const errors = new Set(), chinese = new Map(), overflow = new Map(), statesChecked = [], toggles = [];
    const error = msg => errors.add(step+' / '+msg);
    page.on('pageerror',e=>error(e.name+': '+e.message.slice(0,180)));
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin!==base) return route.abort('blockedbyclient');
      if (req.method()!=='GET') { error('Unexpected write blocked'); return route.abort('blockedbyclient'); }
      if (url.pathname.startsWith('/api/')) {
        const json = url.pathname==='/api/residents'&&!hasResident ? {records:[]} : getFixture(url,admin);
        if (!json) error('No fixture for '+url.pathname);
        return route.fulfill({status:json ? 200 : 404,json:json ?? {} });
      }
      if (/^\/assets\/world-[\w-]+\.js$/.test(url.pathname)) return route.fulfill({contentType:'text/javascript',body:stubWorld});
      if (/^\/assets\/cozy-preview-[\w-]+\.js$/.test(url.pathname)) return route.fulfill({contentType:'text/javascript',body:'export const cozyOutfitImage=async()=>null'});
      const path = resolve(assets, '.' + ({'/':'/index.html','/text':'/text.html'}[url.pathname] ?? decodeURIComponent(url.pathname)));
      if (!path.startsWith(assets+sep) || path.endsWith('_worker.js')) return route.abort('blockedbyclient');
      try { await access(path); }
      catch { if (!path.endsWith('favicon.ico')) error('Missing asset '+url.pathname); return route.fulfill({status:404, body:''}); }
      return route.fulfill({path});
    });

    const loc = selector => page.locator(selector).first();
    const act = name => '[data-action="'+name+'"]';
    const comm = name => '[data-community="'+name+'"]';
    const wait = async selector => {
      if (!await page.evaluate(selector=>Boolean(document.querySelector(selector)),selector))
        await loc(selector).waitFor({state:'attached'});
    };
    const click = async selector => {
      if (await loc('#phone-menu').count()) {
        const disclosure = await page.evaluate(selector => {
          const target = document.querySelector(selector);
          if (target?.closest('.main-nav') && !target.offsetWidth) return '#phone-menu';
          if (target?.closest('#tool-panel[hidden]')) return '#collapse-tools';
        }, selector);
        if (disclosure) await loc(disclosure).click();
      }
      const clicked=await page.evaluate(selector=>{
        const el=document.querySelector(selector);
        if (!el?.getClientRects().length) return false;
        el.click();
        return true;
      },selector);
      if (!clicked) await loc(selector).click();
    };
    const settle = () => page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    });
    async function take(name,scope='body',includeHidden=false) {
      step = name;
      if (flags.has('--shots')) await settle();
      else await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
      const info = await page.evaluate(scan, {scope,includeHidden});
      if (!baseline && !info.lang.startsWith('en')) error('Expected lang=en but found '+info.lang);
      for (const [rows,target] of [[info.chinese,chinese],[info.overflow,overflow]]) {
        for (const row of rows) {
          const id = JSON.stringify({...row,px:undefined});
          if (!target.has(id)) target.set(id,{step,...row});
        }
      }
      statesChecked.push(name);
      if (flags.has('--verbose')) console.log(device, name, info.chinese.length, info.overflow.length);
      if (flags.has('--shots') && !name.startsWith('chapter-') && !name.startsWith('profile-')) {
        await page.screenshot({path:resolve(output,device+'-'+name+'.png'),animations:'disabled'});
      }
    }
    const close = async()=>{if(await loc('#dialog[open]').count()) await click('#dialog '+act('close-dialog'))};
    const modal = async(name,selector,ready='#dialog[open]')=>{
      step=name;
      await click(selector);
      await wait(ready);
      await take(name,'#dialog',true);
    };
    const tab = async name => {
      if (!await loc('#dialog[open] #directory-list').count()) {
        await close();
        await click('.site-header '+act('people'));
      }
      await modal('people-'+name,comm('tab')+'[data-value="'+name+'"]');
    };
    const goto = async (path,ready)=>{
      step='load '+path;
      await page.goto(base+path+'?lang=en',{waitUntil:'domcontentloaded',timeout:15000});
      await wait(ready);
      await settle();
    };
    async function checkPhoneDock(full) {
      const layout = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll('.map-footer > button')].filter(el => el.offsetWidth);
        const rects = buttons.map(el => el.getBoundingClientRect());
        return {
          names: buttons.map(el => el.innerText.trim().replace(/\s+/g, ' ')),
          rows: new Set(rects.map(rect => Math.round(rect.top))).size,
          small: rects.some(rect => rect.width < 44 || rect.height < 44),
          clipped: buttons.some(el => el.scrollWidth > el.clientWidth + 1)
        };
      });
      const names = ['Topics', 'Trains', 'Transit', 'Residents'];
      if (full) names.unshift('Tour', 'Ideas Plaza');
      if (layout.names.join('|') !== names.join('|') || layout.small || layout.clipped ||
          layout.rows !== (full && width < 382 ? 2 : 1)) error('Unexpected phone dock: '+JSON.stringify(layout));
    }
    async function checkToggle(label) {
      if (baseline) return;
      for (const lang of ['zh','en']) {
        step=label+'-language-'+lang;
        const selector = '#language-toggle:visible,button[data-language]:visible,a[data-language]:visible,select[data-language]:visible';
        const button = page.locator(selector);
        if (!await button.count()) {error('No visible language control'); return;}
        const target = await button.evaluateAll((els,lang)=>{
          const found=els.findIndex(el=>el.dataset.language?.startsWith(lang));
          return found<0?0:found;
        },lang);
        const control=button.nth(target);
        if (await control.evaluate(el=>el.matches('select'))) {
          const value=await control.evaluate((el,lang)=>[...el.options].find(item=>item.value.startsWith(lang))?.value,lang);
          if (value) await control.selectOption(value); else error('No language option');
        } else await control.click();
        try {
          await page.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
          await page.waitForLoadState('domcontentloaded');
          await settle();
        } catch {error('Language did not change to '+lang);}
        const reported=await page.evaluate(()=>({lang:document.documentElement.lang,title:document.title}));
        toggles.push({label,expected:lang,...reported});
        if ((lang==='en') === /[\p{Script=Han}]/u.test(reported.title)) error('Unexpected document title language');
      }
    }
    try {
      await goto('/','#viewport[data-mock-world]');
      await take('home','body',true);
      if (!baseline && mobile) {
        await checkPhoneDock(false);
        await loc('#phone-menu').focus();
        await page.keyboard.press('Enter');
        await take('phone-menu','.site-header');
        if (!await loc('.main-nav').isVisible()) error('Menu did not open');
        await page.keyboard.press('Escape');
        if (await loc('.main-nav').isVisible() || !await loc('#phone-menu').evaluate(el => el === document.activeElement))
          error('Menu did not close and return focus');
        if (await loc('#tool-panel').isVisible() || await loc('#tool-panel [data-action=weather]').count() !== 1)
          error('Expected weather in closed settings');
      } else if (await loc('#phone-menu').count()) error('Phone menu leaked into desktop or Chinese layout');
      if(!baseline && await loc('#map-field-trip').count()){
        const compact=await loc('#explore-map').isVisible();
        if(compact)await click('#explore-map');
        await click('#map-field-trip');
        await take('campus-trail','#field-trip-tray');
        const stops=loc('#trip-stop');
        if(await stops.locator('option').count()!==14)error('Expected fourteen field stops');
        await stops.selectOption('close-indigenous');
        await take('campus-trail-long-title','#field-trip-tray');
        await click('#trip-fold');
        if(await loc('#trip-reading').isVisible())error('Cannot fold reading');
        await click('#trip-fold');
        await stops.selectOption('bus');
        await click('#trip-lens');
        if(await loc('#photo-ride').inputValue()!=='passenger')error('Lost B1 passenger perspective');
        await page.keyboard.press('Escape');
        if(!await loc(compact?'#explore-map':'#map-field-trip').evaluate(el=>el===document.activeElement))error('Lost trail focus');
      }
      await click('#collapse-tools');
      await take('map-tools');
      await modal('scenes',act('describe-scenes'));
      await close();
      await modal('map-access',act('map-access'));
      await click('.scene-reading summary');
      await take('reading-scenes','#access-form');
      await close();
      await click('#take-photo');
      if (width<=560 && !baseline) {
        await take('photo-preview');
        const compact = await page.evaluate(()=>{
          const tray=document.querySelector('#photo-tray');
          return document.querySelector('#photo-adjustments').hidden &&
            document.activeElement.id==='photo-shot' &&
            tray.offsetHeight < document.querySelector('#map').clientHeight*.4;
        });
        if (!compact) error('Phone preview should leave most of the map visible and focus the lens');
        await click('#photo-toggle');
        if (!await loc('#photo-focus').isVisible()) error('Missing expanded photo controls');
      }
      await loc('#photo-focus').evaluate(el=>{el.value='3';el.dispatchEvent(new Event('input',{bubbles:true}))});
      await take('photo');
      await click('#photo-exit');
      if (await loc('#tool-panel').isVisible()) await click('#collapse-tools');
      await click(act('sound'));
      await click(act('night'));
      if (await loc('#tool-panel').isVisible()) await click('#collapse-tools');
      await take('manual-day');
      await click(act('full-map'));
      await wait('#map.is-full-map');
      await take('fullscreen','#map');
      if (!baseline && mobile) await checkPhoneDock(true);
      await click(act('full-map'));
      await loc('#map.is-full-map').waitFor({state:'detached'});
      await modal('weather',act('weather'));
      await close();
      if (await loc('#tool-panel').isVisible()) await click('#collapse-tools');
      await modal('rail',act('rail'),'#rail-end');
      await loc('#dialog details').evaluateAll(details=>details.forEach(el=>el.open=true));
      await take('rail-open','#dialog');
      await close();
      await modal('access',act('access'),'#access-form');
      await modal('about','#access-form '+act('about'));
      await close();
      await modal('access-large',act('access'),'#access-form');
      await loc('#access-form select[name=size]').selectOption('large');
      await loc('#access-form input[name=contrast]').check();
      await click('#access-form [type=submit]');
      await take('contrast-large');
      await click(act('access'));
      await loc('#access-form select[name=size]').selectOption('max');
      await click('#access-form [type=submit]');
      await take('contrast-max');
      if (!baseline && mobile) {
        await click(act('full-map'));
        await wait('#map.is-full-map');
        await click('#collapse-tools');
        await settle();
        await take('large-phone-tools','#map');
        const panel = await loc('#tool-panel').boundingBox();
        const explore = await loc('#explore-map').boundingBox();
        if (!panel || !explore || (panel.x + panel.width > explore.x && panel.y < explore.y + explore.height))
          error('Settings and Explore need separate space with enlarged text');
        await click('#collapse-tools');
        await click(act('full-map'));
        await loc('#map.is-full-map').waitFor({state:'detached'});
      }
      await click('#promo-close');
      await click('.index-jump');
      await click('#issue-list [data-island="gender"]');
      await click('#issue-detail '+act('model'));
      await settle();
      await take('model-max');
      const readingPane = await loc('#issue-detail').boundingBox();
      if (!readingPane || readingPane.height < 44) error('The model toolbar obscures the reading pane');
      if (width <= 650 && height > width) {
        await click('#collapse-tools');
        if (await loc('#index').isVisible()) error('Tools overlap the topic index');
        await click('#collapse-tools');
      }
      await click('.map-overview');
      await click('#collapse-tools');
      await click('#promo-reopen');
      await click('#collapse-tools');
      await click(act('access'));
      await loc('#access-form select[name=size]').selectOption('normal');
      await loc('#access-form input[name=contrast]').uncheck();
      await click('#access-form [type=submit]');
      await click('.intro '+act('tour'));
      await take('tour-intro','#index');
      await click(act('tour-next'));
      await take('tour-next','#index');
      await click('#issue-detail '+act('index'));
      await take('index','#index');
      if (!baseline) {
        await loc('#search').fill('gender');
        await take('english-search','#index');
        if (!await page.locator('#issue-list [data-island=gender]').count()) error('Searching in English did not find gender');
        await loc('#search').fill('');
      }
      await modal('lesson',act('lesson'));
      await loc('#lesson select').selectOption('gender');
      await loc('#lesson select').selectOption('justice');
      await click('#lesson [data-up="1"]');
      await take('lesson-edited','#dialog');
      await close();
      for (const {id} of islands) {
        await click('#issue-list [data-island="'+id+'"]');
        if (await loc(act('read-memorial')).isVisible()) {
          await take('chapter-notice','#issue-detail');
          await click(act('read-memorial'));
        }
        await take('chapter-'+id,'#issue-detail',true);
        const nodes=await page.locator('#issue-detail [data-node]').count();
        for (let i=0; i<(all ? nodes : Math.min(nodes,1)); i++) {
          await click('#issue-detail [data-node="'+i+'"]');
          await take('chapter-'+id+'-'+i,'#issue-detail',true);
          await click(act('back-node'));
        }
        await click('#issue-detail '+act('index'));
      }
      await click('#index-home '+act('close-detail'));
      await click('.intro '+act('switch-map-style'));
      await take('ink','body',true);
      if (!baseline && mobile && (await loc('.index-jump').textContent()).trim() !== 'Chapters')
        error('Ink scroll did not switch to chapters');
      await click('.index-jump');
      await settle();
      await take('ink-index','#index');
      await click('#issue-list [data-island=soochow]');
      await take('ink-intro','#issue-detail');
      await click('#issue-detail '+act('close-detail'));
      await click(act('return-3d'));
      await modal('directory','.site-header '+act('people'),'#directory-list');
      const figures=all?representatives:representatives.filter((x,i)=>i===0||x.id==='figure-27');
      for (const item of figures) {
        await modal('profile-'+item.id,comm('person')+'[data-value="'+item.id+'"]');
        await click(comm('directory'));
      }
      await tab('islands');
      await tab('unclaimed');
      await modal('resident','#directory-list '+comm('person'));
      if(await loc(comm('claim-resident')).count())error('A visitor who owns a resident was offered a second claim');
      // Exercise a fresh visitor as well as the owner fixture without writing anything.
      hasResident=false;
      await goto('/','#viewport[data-mock-world]');
      await tab('unclaimed');
      await modal('new-visitor','#directory-list '+comm('person'));
      await modal('claim',comm('claim-resident'),'#claim-form');
      hasResident=true;
      await goto('/','#viewport[data-mock-world]');
      await tab('claimed');
      await modal('claimed-resident','#directory-list '+comm('person'));
      await modal('home-goods',comm('home-goods'));
      await tab('claimed');
      await click('#directory-list '+comm('person'));
      await modal('garage',comm('garage'));
      await tab('animals');
      await modal('animal','#directory-list '+comm('animal'));
      await modal('claim-pet',comm('claim-animal'),'#claim-form');
      await tab('economy');
      await modal('ledger','#directory-list '+comm('ledger'),'.ledger-totals');
      await tab('wishes');
      await tab('places');
      for (const item of (all?places:places.filter(p=>['hospital','tower','airport','school'].includes(p.id)))) {
        await modal('facility-'+item.id,comm('place')+'[data-value="'+item.id+'"]');
        await close();
        await tab('places');
      }
      await modal('bridge','#directory-list '+comm('bridge'));
      await close();
      await modal('plaza','.site-header '+act('plaza'),'#plaza-feed [data-post]');
      await modal('thread',comm('thread'),'[data-reply]');
      await close();
      await modal('login',act('promo-manage'),'#promo-login');
      await close();
      await modal('claim-login','.site-footer '+act('claims-manage'),'#promo-login');
      await close();
      admin=true; // Test fixture capability only. Never submit credentials or call a live endpoint.
      await modal('admin',act('promo-manage'),'#promo-form');
      await modal('admin-screen','[data-promo=channel][data-value=screen]','#promo-form option[value=youtube]');
      await loc('#promo-form [name=sourceType]').selectOption('link');
      await take('admin-link','#dialog');
      await modal('admin-posts','#dialog '+act('plaza-manage'),'#plaza-feed [data-post]');
      await modal('admin-thread',comm('thread'),'[data-reply]');
      await close();
      await modal('admin-claims','.site-footer '+act('claims-manage'),'#claim-list');
      await modal('admin-edit','[data-claim="'+residents[0].id+'"]','#claim-admin-form');
      await close();
      await click('.site-footer '+act('text'));
      await wait('#text-view #text-content');
      await take('article','#text-view',true);
      await click(act('return-map'));
      await checkToggle('map');
      await goto('/text.html','#text-access-fields select');
      // The server renders the local-language catalog before fetching the English exhibits.
      if (!baseline) await page.waitForFunction(() => document.querySelector('#text-exhibitions h4')?.textContent === 'What happened');
      await take('text','body',true);
      await click('#text-access summary');
      await loc('#text-access select[name=size]').selectOption('large');
      await click('#text-access button[type=submit]');
      await take('text-settings','body',true);
      if (await page.locator('#language-toggle:visible,[data-language]:visible').count()) await checkToggle('text');
      await goto('/art/character-attribution.html','body');
      await take('credits','body',true);
    } catch(e) {
      error(e.name+': '+e.message.slice(0,320));
    } finally {
      await context.close();
      const result = { device, width, height, statesChecked, toggles, errors:[...errors], chinese:[...chinese.values()], overflow:[...overflow.values()] };
      await writeFile(resolve(output,device+'.json'),JSON.stringify(result,null,2)+'\n');
      console.log(device,statesChecked.length+' screens',errors.size+' errors',chinese.size+' Chinese snippets',overflow.size+' layout warnings');
      if (errors.size) console.error([...errors].slice(0,8));
      if (errors.size || (flags.has('--strict') && (chinese.size || overflow.size))) process.exitCode=1;
    }
  }
} finally {await browser.close()}

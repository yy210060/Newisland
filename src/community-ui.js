import {shiftEntry} from './shift-entry.js';
import {recordStudy} from './study-notes.js';
import {installJoinEntries} from './join-entry.js';
import {applyRoster,presetStyle} from './studio-data.js';
import {canDesign} from './look-design.js';
import {pin} from './field-records.js';
import { networkGuide, bindNetwork } from './network-guide.js';
import { readJournal, clearJournal } from './resident-journal.js';
import { journalMarkup } from './journal-view.js';
import './journal-view.css';
import { english, t } from './language.js';
import { westTimetable } from './west-bay-timetable.js';
import { westNames } from './west-bay-service.js';
import { routeSummary } from './rail-data.js';
import { motorcycles, motorcycle, eligible, currentMotor } from './garage.js';
import { shops, slots, goods, good, favorite } from './home-goods.js';
import { homeItem, homeStyle, homeLabels, homeActivity } from './resident-home.js';
import { claimManagement } from './claim-management.js';
import { residentPortrait } from './resident-portraits.js';
import { directoryFigurePhoto, figurePortrait } from './figure-photos.js';
import { contentNotice, facilityLearning } from './editorial.js';
import { transportLabels } from './facility-questions.js';
import { weeklyTopic } from './weekly-topic.js';
import './weekly-topic.css';
import { memorialId } from './memorial.js';
import { content } from './content.js';
import { nextTrip, souvenirs } from './travel-schedule.js';
import { archiveDetails, biographyArchive } from './history.js';
import { bridgeDesigns } from './bridge-references.js';
import {gardenCat,petHome} from './pet-home.js';
import { animals, animalsById, figuresById, outfits, representatives, residents, originalResidents, residentsById, servicePeople } from './citizens.js';
import { groundById, inset, islandById, islands, mainMapIslands, topicName } from './islands.js';
import { rangeViews } from './scenic-views.js';
import { places, placesById } from './places.js';
import { modeLabels, commuterBike } from './trips.js';
import { residentPhase, shopState } from './life-data.js';
import { civicServices, serviceState } from './service-clock.js';
import { stations } from './rail-data.js';
import { directForecast, parseWeather, weatherLabel } from './weather.js';
import { $, announce, escapeHtml as esc, externalLink, readLocal, storeLocal } from './ui.js';
import { icon } from './icons.js';

const nameFor = record => record?.nickname;
// Translate the program's labels before inserting any visitor-supplied name.
// A callback preserves literal replacement strings such as "$&" in a nickname.
const named = (template, name) => t(template).replace('{name}', () => name);
const nameSeparator = english ? ', ' : '、';
function announceLiteral(text) {
  const span = document.createElement('span');
  span.translate = false;
  span.textContent = text;
  $('#announcement').replaceChildren(span);
}
const option = (value, label, selected = false) => `<option value="${esc(value)}" ${selected ? 'selected' : ''}>${esc(label)}</option>`;
const button = (text, action, value = '', kind = 'secondary') =>
  `<button class="button ${kind}" type="button" data-community="${action}" data-value="${esc(value)}">${text}</button>`;
const replyCard = entry => `<li data-reply="${entry.id}"><strong>${esc(entry.nickname)}</strong>
  <time>${formatter.format(entry.created)}</time><p>${esc(entry.message)}</p>
  ${entry.canDelete ? button('刪除回覆', 'delete-plaza', '', 'secondary plaza-delete') : ''}</li>`;
const formatter = new Intl.DateTimeFormat(english ? 'en-US' : 'zh-TW', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Taipei' });
const lifeCacheKey = 'scu-atlas-resident-snapshot-v1';
const lifeRefreshMs = 120_000;
const settlementLate = (snapshot, now) => Number.isFinite(snapshot.accountedThrough) && now - snapshot.accountedThrough > 600_000;

export function communityApp({ dialog, world, openPlace, openIsland, goToMap, showMapContext, resetMap, applyWeather, toast,
  with3D, isInkMap, focusPlaza }) {
  let profiles = new Map(), pets = new Map(), life = new Map(), weather = null;
  const synced='資料已同步，其他訪客也能看見認領與留言。';
  let tab = 'representatives', query = '', view = '', connectivity = '正在連接共享名冊…';
  let plazaTopic = 'all', plazaNext = null, plazaRequest = 0, economyRequest = 0;
  const threadRequests = new WeakMap();
  let boardPosts = [], boardRevision = 0;
  let synched = readLocal('scu-atlas-weather-sync', true);
  let timer = null, weatherTimer = null;
  let retryAt = 0, nextLifeAt = 0;
  const root = $('#dialog');
  const residentName = person => nameFor(profiles.get(person.id)) ?? t(person.name);
  const topicLabel = id => topicName(islandById.get(id), isInkMap());

  async function api(path, method = 'GET', data = null) {
    const response = await fetch(`/api/${path}`, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: data === null ? undefined : { 'content-type': 'application/json' },
      body: data === null ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(12_000)
    });
    let value;
    try { value = await response.json(); } catch { throw new Error('暫時無法連接共享服務。'); }
    if (!response.ok) {
      if (value.code === 'daily-limit' && Number.isFinite(value.retryAt)) retryAt = value.retryAt;
      const error = new Error(value.error ?? '暫時無法連接共享服務。');
      error.status = response.status;
      throw error;
    }
    return value;
  }

  function publishWorld() {
    const scene = world();
    if (!scene) return;
    scene.setProfiles([...profiles.values()]);
    scene.setCompanions([...pets.values()]);
    if (lastLife) scene.setLife({ ...lastLife, now: Date.now() + lifeSkew });
    scene.setPlazaPosts(boardPosts);
    applyWeather(synched ? weather : null, synched);
  }

  async function refreshPlazaBoard() {
    if (Date.now() < retryAt) return;
    const revision = ++boardRevision;
    try {
      const { entries } = await api('plaza');
      if (revision !== boardRevision || !Array.isArray(entries)) return;
      boardPosts = entries;
      world()?.setPlazaPosts(boardPosts);
    } catch { /* Leave the last available public messages on the board. */ }
  }

  const saved = readLocal(lifeCacheKey, null);
  let lastLife = Array.isArray(saved?.data?.states) && Number.isFinite(saved.data.epoch) && Number.isFinite(saved.skew) ? saved.data : null;
  let lifeSkew = lastLife ? saved.skew : 0;
  if (lastLife) {
    life = new Map(lastLife.states.map(item => [item.id, item]));
    connectivity = '顯示上次載入的居民狀態，正在同步…';
  }
  // A missing roster is not evidence of availability. A failed first fetch
  // offers a retry instead of displaying every resident as claimable.
  let joinEntries, joinPanel, rosterState='loading', joinSignature;
  function updateJoining(){
    const own=residents.find(p=>profiles.get(p.id)?.mine);
    const record=profiles.get(own?.id);
    joinEntries?.(own,record);
    const signature=JSON.stringify([rosterState,[...profiles.keys()],record]);
    if(signature===joinSignature)return;
    joinSignature=signature;
    if(root.open&&view==='joining'&&joinPanel)joinPanel.show(profiles,rosterState);
  }
  async function openJoining(){
    if(!joinPanel){
      present(local('加入人權島','Join the island'),'<p role="status">'+local('讀取居民…','Loading residents…')+'</p>','joining');
      try{
        const {createJoinPanel}=await import('./join-panel.js');
        joinPanel??=createJoinPanel({present,residentName,button});
      }catch{
        if(root.open&&view==='joining')present(local('加入人權島','Join the island'),button(local('重新載入','Retry'),'join-open'),'joining');
        return;
      }
      if(!root.open||view!=='joining')return;
    }
    joinPanel.show(profiles,rosterState);
  }
  async function refreshShared() {
    const now = Date.now();
    if (now < retryAt) return;
    const refreshLife = now >= nextLifeAt;
    if (refreshLife) nextLifeAt = now + lifeRefreshMs;
    const outcomes = await Promise.allSettled([api('residents'), api('animals'), refreshLife ? api('life') : null]);
    const [people, animals, activity] = outcomes;
    if (people.status === 'fulfilled') {
      profiles = new Map(people.value.records.map(item => [item.id, item]));
      applyRoster(residents,profiles);
      rosterState='ready';
    }else if(rosterState!=='ready')rosterState='error';
    updateJoining();
    if (animals.status === 'fulfilled') pets = new Map(animals.value.records.map(item => [item.id, item]));
    if (activity.status === 'fulfilled' && activity.value) {
      lastLife = activity.value;
      lifeSkew = lastLife.now - Date.now();
      life = new Map(lastLife.states.map(item => [item.id, item]));
      storeLocal(lifeCacheKey, { data: lastLife, skew: lifeSkew });
    }
    if (outcomes.every(outcome => outcome.status === 'fulfilled') && lastLife && Date.now() + lifeSkew - lastLife.now < 2 * lifeRefreshMs) {
      connectivity = settlementLate(lastLife, Date.now() + lifeSkew)
        ? '居民行程已同步，帳本結算延後。' : synced;
    } else {
      connectivity = lastLife ? '暫時無法同步部分共享資料，居民狀態顯示上次載入的版本。' : '部分共享資料暫時無法更新。可稍後重試。';
    }
    publishWorld();
    if (view === 'people' && root.open && $('#directory-list')) renderDirectory();
    updateServices();
  }

  function present(name, body, mode, literalTitle = false) {
    if (view === 'claim' && mode !== 'claim') world()?.previewOutfit(null);
    view = mode;
    dialog(name, body, literalTitle);
  }

  let gardenAdoptionOpen=false, availabilityRequest=0;
  const permitsAdoption=id=>id!==gardenCat||gardenAdoptionOpen;
  function checkAvailability(id){
    const request=++availabilityRequest;
    gardenAdoptionOpen=false;
    if(pets.has(gardenCat))return;
    void api('animals/directory').then(({adoptionIds})=>{
      if(request!==availabilityRequest||!root.open||!adoptionIds?.includes(gardenCat))return;
      gardenAdoptionOpen=true;
      if(id===gardenCat&&view==='animal'&&root.querySelector('[data-community="follow"]')?.dataset.value===id)
        animal(id,true);
      if(view==='people'&&tab==='animals'&&$('#directory-list'))renderDirectory();
    }).catch(()=>{}); // Fail closed without losing any existing companion.
  }

  function directory(next = tab) {
    tab = next;
    if(tab==='animals')checkAvailability();
    query = '';
    const chapters = isInkMap();
    const tabs = [
      ['representatives', '代表人物'], ['unclaimed', '等待認領'], ['claimed', '已認領居民'],
      ['places', '公共設施'], ['islands', chapters ? '人權篇章' : '人權島嶼'], ['animals', '貓狗名冊'], ['economy', '居民生活與島幣'], ['wishes', '造型願望']
    ];
    present(chapters ? '居民與公共生活' : '島民與公共生活', `
      <div class="directory-tabs" role="group" aria-label="${chapters ? '居民' : '島民'}名冊分類">${tabs.map(([id, label]) => button(label, 'tab', id)).join('')}</div>
      <label class="search community-search">${icon('search', 18)}<input id="directory-search" type="search" aria-label="${chapters ? '搜尋居民、設施及人權篇章' : '搜尋島民、設施及島嶼'}" placeholder="搜尋名字、設施或人權議題"></label>
      <p class="form-status" id="directory-status" role="status"></p>
      <div id="directory-list" class="directory-list"></div>
      <div class="action-row">${button('人權海岸線', 'transport', 'rail')} ${button('西灣轉運中心', 'transport', 'west-bay')} ${button('全島交通與轉乘','transport','network')} ${button('重新整理共享資料', 'refresh')}</div>`, 'people');
    $('#directory-search').addEventListener('input', event => { query = event.target.value.trim().toLocaleLowerCase(); renderDirectory(); });
    renderDirectory();
  }

  function rows(list) {
    const rendered = list.map(item => {
      const records = item.action === 'animal' ? pets : profiles;
      const title = nameFor(records.get(item.id)) ?? t(item.title);
      const caption = tab === 'wishes' || item.action === 'animal' ? item.caption : t(item.caption);
      return {item, title, caption};
    });
    const filtered = rendered.filter(({item, title, caption}) => {
      if (!query) return true;
      const keywords = item.keywords ?? [];
      return [title, caption, item.title, item.caption, t(item.title), ...keywords,
        ...keywords.map(word => t(word))].filter(Boolean).join(' ').toLocaleLowerCase().includes(query);
    });
    return filtered.length ? filtered.map(({item, title, caption}) => `
      <button class="directory-row" type="button" data-community="${item.action}" data-value="${esc(item.id)}">
        <span aria-hidden="true" class="avatar-chip" style="--avatar:${esc(item.color ?? '#9eb2a0')}">${item.photo
          ? `<img src="${esc(item.photo.src)}" alt="" loading="lazy" width="42" height="42">`
          : item.person ? residentPortrait(item.person, item.outfit) : esc((t(item.symbol) ?? title).slice(0, 1))}</span>
        <span translate="no"><strong>${esc(title)}</strong><small>${esc(caption)}</small></span>${icon('chevron', 16)}
      </button>`).join('') : '<p class="empty">這個分類目前沒有符合的資料。</p>';
  }

  function excursionLabel(id) {
    const visit=world()?.social?.(id);
    return visit?.excursion ? visit.label : null;
  }

  function renderDirectory() {
    for (const item of root.querySelectorAll('[data-community="tab"]')) {
      const active = item.dataset.value === tab;
      item.classList.toggle('selected', active);
      item.setAttribute('aria-pressed', String(active));
    }
    $('#directory-status').textContent = tab==='economy'&&connectivity===synced
      ? local('選一位居民，查看帳本或試算一班薪水。','Choose a resident to view their ledger or try a shift budget.')
      : connectivity;
    let list;
    switch (tab) {
      case 'representatives':
        list = representatives.map(item => ({ id: item.id, title: item.name, caption: item.role, keywords: [item.bio, ...biographyArchive[item.id].flat(2)], action: 'person', photo: directoryFigurePhoto(item.id), color: outfits[item.outfit].color })); break;
      case 'unclaimed':
      case 'claimed':
        list = residents.filter(item => tab === 'claimed' ? profiles.has(item.id) : !profiles.has(item.id)).map(item => ({
          id: item.id, title: item.name,
          caption: profiles.get(item.id)?.mine ? '由你認領' : excursionLabel(item.id) ?? life.get(item.id)?.phaseLabel ?? item.role,
          keywords: [item.interest, groundById.get(item.island)?.name, excursionLabel(item.id)].filter(Boolean), action: 'person', person: item, outfit: profiles.get(item.id)?.outfit, color: outfits[profiles.get(item.id)?.outfit ?? item.outfit].color
        })); break;
      case 'islands':
        list = mainMapIslands.map(island => ({
          id: island.id, title: topicName(island, isInkMap()),
          caption: isInkMap() && island.id === 'soochow' ? '學程導讀' : island.category, symbol: island.symbol, color: island.color,
          keywords: island.id === inset.id ? ['公共交流', '討論', '黃色小鴨船'] : [island.name, island.summary, content[island.id].keywords],
          action: island.id === inset.id ? 'open-plaza' : 'island'
        })); break;
      case 'places':
        list = places.map(item => ({ id: item.id, title: item.name, caption: `${item.type} · ${groundById.get(item.island)?.name ?? '外島'}`, action: 'place', color: item.color })).concat(
          Object.entries(rangeViews).map(([id, { name, caption, color }]) => ({
            id, title:name, caption, color, action:'place', keywords:['外圍山島','觀景','風景','山景', 'scenic']
          })),
          ['紀念庭院', '檔案閱覽館'].map(title => ({ id: memorialId, title, caption: topicLabel(memorialId), action: 'island', color: '#b9c6bd' })),
          [{ id: 'west-bay', title: '西灣轉運中心', caption: 'B1 西岸生活線', action: 'transport', keywords: [...westNames, '童年站','公車','bus'], color:'#74c1b5' },
            { id: 'promo', title: '宣傳看板', caption: '島上展品', action: 'place', color: '#b9c6bd' },
            { id: 'magician', title: '黑魔導士雕像', caption: '島上展品', action: 'place', color: '#b9c6bd' }],
          Object.entries(bridgeDesigns).map(([id, item]) => ({
            id, title: item.name, caption: `${item.form} · ${groundById.get(id).name}`, action: 'bridge', color: item.color
          }))
        ); break;
      case 'animals':
        list = animals.map(item => {
          const claim = pets.get(item.id);
          const companion = nameFor(profiles.get(claim?.companion)) ?? t(residentsById.get(claim?.companion)?.name);
          const species = item.kind === 'dog' ? '狗' : '貓';
          const status = claim?.mine ? '由你認領' : claim ? '已認領' : permitsAdoption(item.id) ? '等待認領' : '';
          const caption = companion ? named(`${species} · ${status} · 與{name}同住`, companion) : t(status ? `${species} · ${status}` : species);
          return { id: item.id, title: item.name, caption, action: 'animal', color: item.color, symbol: species };
        }); break;
      case 'economy':
        list = residents.map(item => {
          const current = life.get(item.id);
          const balance = Number.isFinite(current?.balance) ? `${current.balance} 島幣` : '餘額待同步';
          return { id: item.id, title: item.name, caption: `${excursionLabel(item.id) ?? current?.phaseLabel ?? '居民活動'} · ${balance}`, action: 'ledger', person: item, outfit: profiles.get(item.id)?.outfit, color: outfits[item.outfit].color };
        }); break;
      case 'wishes':
        list = residents.filter(item => profiles.get(item.id)?.wishes).map(item => ({ id: item.id, title: item.name, caption: profiles.get(item.id).wishes, action: 'person', person: item, outfit: profiles.get(item.id)?.outfit, color: outfits[item.outfit].color })); break;
      default: list = [];
    }
    $('#directory-list').innerHTML = rows(list);
  }

  function servicePanel(id) {
    if (id !== 'tower' && !civicServices.includes(id)) return '';
    const agent = servicePeople.find(person => person.facility === id);
    return `<p class="profile-note" translate="no" data-live-service="${id}">${esc(serviceSummary(id))}</p>
      ${agent ? button('查看值勤居民', 'person', agent.id) : ''}`;
  }

  function serviceSummary(id) {
    if (!lastLife) return t('正在連接島上活動…');
    const now = world()?.simulationNow ?? Date.now() + lifeSkew;
    if (id !== 'tower') return t(serviceState(id, lastLife.epoch, now)?.label ?? '');
    const group = new Map();
    for (const [index, resident] of residents.entries()) {
      const state = residentPhase(resident, index, lastLife.epoch, now, lastLife.travelEpoch);
      if (state.destination !== id) continue;
      const step = shopState(state, now);
      if (!step) continue;
      const entry = group.get(step.label) ?? [];
      entry.push(residentName(resident));
      group.set(step.label, entry);
    }
    return [...group].map(([label, names]) => [t(label), names.join(nameSeparator)].join(english ? ' · ' : '　')).join(' · ') || t('商場開放，等候居民來店。');
  }

  function updateServices() {
    const departure = root.querySelector('[data-departure]');
    if (departure && root.open) {
      const next = departureLabel();
      if (departure.textContent !== next) departure.textContent = next;
    }
    for (const status of document.querySelectorAll('[data-live-service]')) {
      if (!status.getClientRects().length) continue;
      const next = serviceSummary(status.dataset.liveService);
      if (status.textContent !== next) status.textContent = next;
    }
  }

  function person(item) {
    if (!item) return;
    if (item.kind === 'service') {
      present(item.name, `<div class="resident-card-art">${residentPortrait(item, item.outfit)}</div><p class="detail-meta">${esc(item.role)}</p><p>${esc(item.bio)}</p>
        <p class="profile-note" translate="no" data-live-service="${item.facility}">${esc(serviceSummary(item.facility))}</p>
        <div class="action-row">${button('跟著走', 'follow', item.id, 'primary')}${button('查看服務設施', 'place', item.facility)}</div>`, 'person');
      return;
    }
    if (animalsById.has(item.id)) { animal(item.id); return; }
    const claim = profiles.get(item.id);
    const snapshot = life.get(item.id);
    const now = Date.now() + lifeSkew;
    const index = residents.indexOf(item);
    const current = snapshot && now >= snapshot.endsAt ? residentPhase(item, index, lastLife.epoch, now, lastLife.travelEpoch) : snapshot;
    const shopping = current && shopState(current, now);
    const parked=world()?.parking?.(item.id);
    const transfer = world()?.transferring?.(item.id);
    const meeting = world()?.social?.(item.id);
    const representative = item.kind === 'representative';
    const invite = !representative && !claim && rosterState==='ready' && ![...profiles.values()].some(p=>p.mine);
    const interests = claim?.interests?.map(id => topicLabel(id) ?? id).join('、') || '尚未選擇';
    if(representative)recordStudy({type:'figure',id:item.id});
    const notice = contentNotice(item.id, button('略過，返回名冊', 'directory', 'representatives'));
    present(nameFor(claim) ?? item.name, `
      ${notice}
      ${representative ? figurePortrait(item) : `<div class="resident-card-art">${residentPortrait(item, claim?.outfit)}</div>`}
      <p class="detail-meta">${esc(item.role)} · ${esc(topicLabel(item.island))}</p>
      ${invite ? `<div class="action-row">${button('認領這位居民','claim-resident',item.id,'primary')}
        ${canDesign(item)?button(local('先試造型','Try a look'),'join-try',item.id):''}</div>`:''}
      ${representative ? `<p>${esc(item.bio)}</p>${archiveDetails(biographyArchive[item.id], ['人物介紹來源', item.source], { person: true })}${item.staticExhibit ? '' : '<p class="profile-note">化身為展覽表現，角色移動為模擬。</p>'}` : `
      <p${claim?.message ? ' translate="no"' : ''}>${esc(claim?.message || `喜歡${item.interest}，平日在${item.job.name}工作。`)}</p>
      <dl class="facts"><div><dt>目前行程</dt><dd>${esc(world()?.residentTrip?.(item.id)?.label ?? (transfer ? '已停妥機車，步行前往休閒設施' : meeting?.label ?? shopping?.label ?? current?.phaseLabel ?? '在島上活動'))}</dd></div><div><dt>關注議題</dt><dd>${esc(interests)}</dd></div>
      <div><dt>行程方式</dt><dd>${esc(modeLabels[world()?.residentMode(item.id)] ?? '目前停留中')}</dd></div>
      ${parked?`<div><dt>機車位置</dt><dd>${esc(parked)}</dd></div>`:''}
      <div><dt>通勤偏好</dt><dd>${currentMotor(snapshot?.garage)?.name ?? '依行程安排'}</dd></div><div><dt>住屋</dt><dd>${esc(placesById.get(item.home)?.name)} ${item.floor + 1} 樓 ${item.room} 室</dd></div></dl>
      ${item.homeKey?'<p>'+local('可以走進這間住宅，點選家具或地板來探索。','Visit this home and select furniture or a spot on the floor.')+'</p>':
        `<p>${homeStyle(item).name}風格的家裡，展示櫃上放著${esc(good(snapshot?.decor?.selected?.display)?.name ?? homeItem(item))}，床邊櫃留給旅行帶回的紀念品。</p>`}
      ${meeting?.partner ? `<p translate="no">${esc(named('同行鄰居　{name}', residentName(meeting.partner)))}</p>
        ${meeting.guest && !meeting.point ? button('到用餐的家看看','resident-room',meeting.host.id) : ''}` : ''}
      ${renderCollection(snapshot?.souvenirs)}
      ${claim?.wishes ? `<p class="profile-note">造型願望　${esc(claim.wishes)}</p>` : ''}`}
      <div class="action-row">
        ${pin(item.id)}
        ${item.staticExhibit ? '' : button('跟著走', 'follow', item.id, 'primary')}
        ${representative ? '' : button(t('生活手記'), 'journal', item.id) + button('島幣帳本', 'ledger', item.id) + button('查看房間', 'resident-room', item.id)}
        ${item.homeKey ? button(local('走進房間','Visit room'),'visit-suite',item.id) : ''}
        ${claim?.mine ? (canDesign(item)?button(local('角色造型室','Character studio'),'style-studio',item.id,'primary'):'')
          +button(local('自由布置房間','Room studio'),'home-studio',item.id,'primary')
          +button(local('家居選物','Home shop'),'home-goods',item.id)+button('機車行','garage',item.id) : ''}
        ${claim?.mine ? button('編輯認領資料','claim-resident',item.id) : ''}
        ${button('返回名冊', 'directory', tab)}
      </div>`, 'person', Boolean(nameFor(claim)));
  }

  function journal(id) {
    const resident = residentsById.get(id);
    if (!resident) return;
    const events = readJournal(id);
    present(t('生活手記') + ' · ' + residentName(resident), `
      <div class="action-row">
        ${button(t('返回居民資料'),'person',id)}
        ${button(t('查看房間'),'resident-room',id)}
        ${button(t('跟著走'),'follow',id,'primary')}
      </div>
      ${journalMarkup(events, residentName, formatter, t)}
      ${events.length ? button(t('清除此居民在這台裝置的手記'),'journal-clear',id) : ''}`, 'journal', true);
  }

  function animal(id,checked=false) {
    const item = animalsById.get(id);
    if (!item) return;
    const claim = pets.get(id);
    if(id===gardenCat&&!claim&&!checked)checkAvailability(id);
    const canAdopt=!claim&&permitsAdoption(id);
    const companion = nameFor(profiles.get(claim?.companion)) ?? t(residentsById.get(claim?.companion)?.name);
    present(nameFor(claim) ?? item.name, `
      <p class="detail-meta">${item.kind === 'dog' ? '島上小狗' : '島上小貓'} · ${esc(topicLabel(petHome(item)))}</p>
      <p${claim?.note ? ' translate="no"' : ''}>${esc(claim?.note || '會在島上散步，也會在地景旁休息。')}</p>
      ${companion||permitsAdoption(id)?`<p translate="no">${companion ? esc(named('與{name}一起生活。居民搭乘交通工具時，毛孩會在陸地等候。', companion)) : t('同一個瀏覽器認領居民和毛孩後，牠就會陪著居民生活。')}</p>`:''}
      <div class="action-row">
        ${button('去看看', 'follow', id, 'primary')}
        ${canAdopt || claim?.mine ? button(claim ? '編輯毛孩資料' : '認領這隻毛孩', 'claim-animal', id) : ''}
        ${button('返回名冊', 'directory', 'animals')}
      </div>`, 'animal', Boolean(nameFor(claim)));
  }

  function claimFields(item, previous) {
    const pet = item.kind !== 'resident';
    return `<label>暱稱 <input name="nickname" required maxlength="24" value="${esc(previous?.nickname ?? '')}" autocomplete="off"></label>
        ${pet ? `<label>毛孩介紹 <textarea name="note" maxlength="180" rows="3">${esc(previous?.note)}</textarea></label>` : `
        <label>想說的話 <textarea name="message" maxlength="260" rows="3">${esc(previous?.message)}</textarea></label>
        <div class="form-grid"><label>服裝<select name="outfit">${Object.entries(outfits).map(([key, value]) => option(key, value.name, key === (previous?.outfit ?? item.outfit))).join('')}</select></label>
        <label>雨天裝備<select name="rain">${option('umbrella', '雨傘', previous?.rain !== 'coat')}${option('coat', '雨衣', previous?.rain === 'coat')}</select></label></div>
        <fieldset><legend>關心的議題（最多三項）</legend><div class="choice-grid">${islands.slice(1).map(island => `<label><input type="checkbox" name="interests" value="${island.id}" ${previous?.interests?.includes(island.id) ? 'checked' : ''}> ${topicName(island, isInkMap())}</label>`).join('')}</div></fieldset>
        <label>造型願望 <input name="wishes" maxlength="180" value="${esc(previous?.wishes)}" placeholder="例如想佩戴某種樣式的帽子"></label>`}`;
  }

  const local=(zh,en)=>english?en:zh;
  const drafts=new WeakMap();
  // Keep at most one unfinished form in this tab while trying on clothes.
  // Its existing fields stay private and are never submitted by the editor.
  let openingStudio=false,suspendedClaim=null;
  async function launch(id,part,form){
    if(openingStudio||document.querySelector('.island-studio[open]'))return;
    const target=residentsById.get(id),mine=profiles.get(id)?.mine;
    const tryOn=part==='try-on';
    if(!target||(!mine&&!form&&!tryOn&&part!=='visit'))return;
    if(tryOn&&profiles.has(id))return;
    const source=root.open?$('#dialog-body').firstElementChild:null;
    openingStudio=true;
    const trigger=document.activeElement;
    trigger?.setAttribute('aria-busy','true');
    const failed=local('設計載入失敗，請再試一次。','Could not open the studio. Please retry.');
    try{
      const data=mine&&!form?await api('studio?id='+id):null;
      if(mine&&!form&&!data?.version)throw Error(failed);
      const save=async value=>{
        try{
          await api('studio','PUT',{id,version:data.version,part,value});
        }catch(error){
          throw Error(english?(error.status===409?'Your design changed. Reopen the studio.':'Save failed. Check your connection and ownership.'):error.message);
        }
        await refreshShared();
        if(view==='person'&&root.open)person(target);
        const picker=$('#floor-picker');
        if(picker?.value===id)picker.dispatchEvent(new Event('change'));
        toast(local('設計已儲存','Design saved'));
      };
      if(part==='style'||tryOn){
        const {styleStudio}=await import('./style-studio.js');
        // The visitor may have closed or replaced the source dialog during
        // the dynamic import. Never reopen it over a different activity.
        if(source&&(!root.open||!source.isConnected))return;
        if(form&&!form.isConnected)return;
        const draft=!!form||tryOn;
        if(draft&&profiles.has(id))return;
        const initial=form?drafts.get(form):tryOn?presetStyle(target):data.style;
        // Show only one modal. Leaving the studio via X, Escape or discard
        // returns control to the original camera without an extra close.
        if(form)suspendedClaim=form;
        if(root.open)root.close();
        styleStudio({person:target,en:english,initial,draft,apply:draft?(style,image)=>{
          if(profiles.has(id)||[...profiles.values()].some(p=>p.mine))
            throw Error(local('認領名單已變動，請重新選擇。','The roster changed. Please choose again.'));
          const claim=claimForm('resident',id,tryOn||!!form?.dataset.join,true);
          if(!claim)throw Error(failed);
          drafts.set(claim,style);
          const selector=claim.elements.outfit;
          selector.closest('label').hidden=true;
          selector.value=Object.hasOwn(outfits,style.daily.shirt)?style.daily.shirt:target.outfit;
          const preview=$('#outfit-art');
          preview.dataset.outfit='custom';
          if(image){
            const img=new Image(72,81);img.src=image;img.alt='';preview.replaceChildren(img);
          }else preview.innerHTML=residentPortrait({...target,design:style.daily},selector.value,true);
          $('#outfit-current').textContent=local('自訂造型・尚未認領','Custom look · not claimed yet');
          world()?.previewOutfit(null);
        }:save});
      }else{
        const {roomStudio,resolveRoom}=await import('./room-studio.js');
        const personData={...target,companionKind:companion(id),decor:life.get(id)?.decor?.selected};
        const room=await resolveRoom(personData,api,data);
        if(part==='visit'&&!room)throw Error(local('此住戶保留原本的房間，請使用「查看房間」。','This resident kept their original room. Choose View room.'));
        roomStudio({person:personData,room,en:english,apply:part==='home'?save:null,
          resident:residents.find(p=>profiles.get(p.id)?.mine),name:residentName(target),
          night:!!world()?.walkNight,profile:[...profiles.values()].find(p=>p.mine),
          wardrobe:()=>launch(id,'style')});
      }
    }catch(error){toast(error.status&&!english?error.message:failed);console.warn('Studio did not open',error.name);}
    finally{openingStudio=false;trigger?.removeAttribute('aria-busy');}
  }
  function companion(id){
    const pet=[...pets.values()].find(p=>p.companion===id);
    return pet&&animalsById.get(pet.id)?.kind;
  }
  function visitSuite(home){
    const people=residents.filter(p=>p.home===home&&p.homeKey);
    const own=people.find(p=>profiles.get(p.id)?.mine);
    const first=own??people[0];
    if(!first)return;
    if(people.length===1)return launch(first.id,'visit');
    present(local('拜訪住戶','Visit a neighbour'),`<div class="action-row">${[first,...people.filter(p=>p!==first)].map(p=>
      button(esc(residentName(p))+' · '+(p.floor+1)+'F '+p.room,'visit-suite',p.id)).join('')}</div>`,'suite-picker');
  }


  function claimForm(kind, id, fromJoin=false,applyingLook=false) {
    const pet = kind === 'animal';
    const item = (pet ? animalsById : residentsById).get(id);
    const previous = (pet ? pets : profiles).get(id);
    if (!item || (previous && !previous.mine) || (pet&&!previous&&!permitsAdoption(id))) return;
    const draft=!pet&&!previous?presetStyle(item):null;
    const initialOutfit = previous?.outfit ?? (outfits[draft?.daily.shirt]?draft.daily.shirt:item.outfit);
    present(previous ? '編輯認領資料' : (pet ? '認領毛孩' : '認領居民'), `
      <p>${esc(item.name)}的暱稱與你填寫的資料會公開在新版群島。</p>
      <form id="claim-form" class="stack-form" data-kind="${kind}" data-id="${id}" data-edit="${Boolean(previous)}">
        ${pet ? '' : `<div class="outfit-preview"><div id="outfit-art">${residentPortrait(item, initialOutfit, true)}</div>
          <div><span>服裝預覽</span><strong id="outfit-current" role="status">${esc(outfits[initialOutfit]?.name)}</strong></div></div>`}
        ${draft?button(local('從頭設計角色','Design my character'),'draft-style',id,'primary')+
          '<small>'+local('也可直接保留目前造型，確認認領後再換裝。','You can also keep this look and change it after claiming.')+'</small>':''}
        ${claimFields(item, previous)}
        <p class="form-status" role="status"></p>
        <div class="action-row"><button class="button primary" name="save">${previous ? '儲存更改' : '確認認領'}</button>
          ${previous ? button('解除認領', 'confirm-release', id) : ''}${button('返回', fromJoin?'join-open':pet ? 'animal' : 'person', id)}</div>
      </form>`, 'claim');
    if (!pet){
      let form=$('#claim-form');
      if(draft&&suspendedClaim?.dataset.id===id){
        // Bring back the previous fields and its original, unapplied look.
        // Keep the return link consistent with this visit's entry point.
        suspendedClaim.querySelector('.action-row').replaceWith(form.querySelector('.action-row'));
        form.replaceWith(suspendedClaim);
        form=suspendedClaim;
        suspendedClaim=null;
        if(fromJoin)form.dataset.join='true';
        else delete form.dataset.join;
        if(!applyingLook&&!form.elements.outfit.closest('label').hidden)
          world()?.previewOutfit(id,form.elements.outfit.value);
        return form;
      }
      suspendedClaim=null;
      if(fromJoin)form.dataset.join='true';
      if(draft)drafts.set(form,draft);
      if(previous?.style||draft&&!outfits[draft.daily.shirt])form.elements.outfit.closest('label').hidden=true;
      form.elements.outfit.value=initialOutfit;
      if(!applyingLook)updateOutfitPreview(item, initialOutfit);
      return form;
    }
  }

  function updateOutfitPreview(person, outfit) {
    const preview = $('#outfit-art');
    if (!preview || !outfits[outfit]) return;
    const style=drafts.get($('#claim-form'));
    if(style)person={...person,design:style.daily};
    preview.dataset.outfit = outfit;
    preview.innerHTML = residentPortrait(person, outfit, true);
    $('#outfit-current').textContent = $('#claim-form').elements.outfit.closest('label').hidden?
      local('個人穿搭','Custom wardrobe'):outfits[outfit].name;
    if($('#claim-form').elements.outfit.closest('label').hidden)world()?.previewOutfit(null);
    else world()?.previewOutfit(person.id, outfit);
    void import('./cozy-preview.js').then(({ cozyOutfitImage }) => cozyOutfitImage(person, outfit)).then(src => {
      if (!src || !root.open || !preview.isConnected || preview.dataset.outfit !== outfit) return;
      const image = document.createElement('img');
      image.src = src;
      image.alt = '';
      image.width = 72;
      image.height = 81;
      preview.replaceChildren(image);
    }).catch(() => {});
  }

  function confirmRelease(id) {
    const pet = animalsById.has(id);
    present('解除這筆認領？', `<p>${id===gardenCat?local('解除後會移除認領資料與目前的同住關係。','Releasing removes the profile and ends cohabitation.'):'解除後會移除認領資料與目前的同住關係，並開放給其他訪客認領。'}</p>
      <p class="form-status" role="status"></p><div class="action-row">${button('確認解除', 'release', id, 'primary')}${button('返回', pet ? 'claim-animal' : 'claim-resident', id)}</div>`, 'release');
  }

  async function release(id, trigger) {
    const pet = animalsById.has(id);
    trigger.disabled = true;
    try {
      await api(pet ? 'animals' : 'residents', 'DELETE', { id });
      await refreshShared();
      if (pet) animal(id); else person(residentsById.get(id));
      toast('已解除認領');
    } catch (error) { $('.form-status', root).textContent = error.message; }
    finally { trigger.disabled = false; }
  }

  async function saveClaim(form) {
    const data = new FormData(form);
    const interests = data.getAll('interests');
    const notice = $('.form-status', form);
    if (interests.length > 3) { notice.textContent = '請選擇最多三個關注議題。'; return; }
    const pet = form.dataset.kind === 'animal';
    const save = form.elements.save;
    save.disabled = true;
    notice.textContent = '正在儲存…';
    try {
      const creation=pet||form.dataset.edit==='true'?{}:{createStudio:true,style:drafts.get(form)};
      await api(pet ? 'animals' : 'residents', form.dataset.edit === 'true' ? 'PUT' : 'POST', { ...Object.fromEntries(data), ...creation, interests, id: form.dataset.id });
      await refreshShared();
      if (view !== 'claim') return;
      if (pet) animal(form.dataset.id);
      else if(form.dataset.join&&profiles.get(form.dataset.id)?.mine)void openJoining();
      else person(residentsById.get(form.dataset.id));
      toast('認領資料已儲存');
    } catch (error) { notice.textContent = error.message; }
    finally { save.disabled = false; }
  }

  let storeFilter = '', activeShopper = '', savingHome = false;

  function balanceLabel(id, state, pending) {
    const name = residentName(residentsById.get(id));
    return `<span translate="no">${esc(name)} · ${esc(t(state ? state.balance + ' 島幣' : pending))}</span>`;
  }

  let rider='', savingRide=false;
  function bikeArt({id,color}) {
    const scooter=id==='scooter', sport=id==='sport';
    return `<svg width="105" viewBox="0 0 108 64" aria-hidden="true" stroke="#263d49" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cx="54" cy="57" rx="49" ry="4" fill="#7395a4" opacity=".2" stroke="none"/>
      ${[22,86].map(x=>`<circle cx="${x}" cy="44" r="11" fill="#e4e9dc" stroke-width="5"/><circle cx="${x}" cy="44" r="3" fill="#668390"/>`).join('')}
      <path d="M22 44L49 42L68 15H59M68 15L86 44" fill="none" stroke-width="4"/>
      <g fill="${color}">${scooter?'<path d="M9 35Q14 21 41 25L45 38H61L68 14Q82 20 70 44H42L33 38Z"/>':
      `<path d="M12 21L48 26Q56 12 69 23L59 32L40 35Z"/><path d="M40 33L62 31L58 45H45Z" fill="#73808b"/>
      ${sport?'<path d="M59 26L66 9L85 25L71 28L61 46H48Z"/>':'<circle cx="76" cy="18" r="5" fill="#ffdf85"/>'}<path d="M18 49L43 45" stroke="#abb8bf" stroke-width="5"/>`}</g>
      <path d="${scooter?'M18 24H43':sport?'M12 19L44 25':'M14 22H44'}" stroke="${id==='classic'?'#804628':'#263d49'}" stroke-width="6"/></svg>`;
  }

  function showroom(id,message='') {
    rider=profiles.get(id)?.mine?id:'';
    const state=life.get(rider), active=currentMotor(state?.garage);
    const riders=residents.filter(eligible);
    const slot=riders.findIndex(p=>p.id===rider);
    const defaultMode = slot >= 0 && commuterBike(riders[slot], false) ? '共享機車' : '步行';
    const cards=motorcycles.map(bike=>{
      const owned=state?.garage?.owned.includes(bike.id);
      const control=active===bike?'使用中':owned?button('選用','ride-use',bike.id):
        state?.balance>=bike.price?button('選購','ride-check',bike.id):'島幣不足';
      return `<li>${bikeArt(bike)}<div><strong>${bike.name}</strong><small>${bike.detail}</small>
        <small>${owned?'已購入':bike.price+' 島幣'}</small></div>${state&&slot>=0?control:''}</li>`;
    }).join('');
    present('群島機車行',`<p>${rider?balanceLabel(rider, state, '帳本同步中'):'認領居民後，就能用這位居民的島幣買車。'}</p>
      <p>${slot>=0?'潮弧大橋兩端 · 固定車位 '+String(slot+1).padStart(2,'0')+' 號。選用從下次上班生效，車會停在商業島，離開商圈時再取車騎回住宅島。小雨且時間足夠時穿雨衣慢行，大雨出門改步行。':'僅供走潮弧大橋通勤且能騎車的居民購買。'}</p>
      ${slot >= 0 ? `<p>原交通方式為${defaultMode}。恢復後從下次上班生效，已購車輛仍可免費選用。</p>` : ''}
      <p class="form-status" role="status">${esc(message)}</p>
      ${active?`<strong>目前選用 · ${active.name}</strong><br>${button('恢復原交通方式','ride-use')}`:''}
      <ul class="home-goods">${cards}</ul>
      <div class="action-row">${rider?button('跟著走','follow',rider,'primary')+button('島幣帳本','ledger',rider)+button('居民資料','person',rider):button('等待認領','directory','unclaimed')}</div>`,'garage');

  }

  function confirmRide(product) {
    const bike=motorcycle(product), balance=life.get(rider).balance;
    present('確認購車',`${bikeArt(bike)}<h3>${bike.name}</h3>
      <p>從這位居民的 ${balance} 島幣扣除 ${bike.price} 島幣，購買後剩下 ${balance-bike.price} 島幣。車輛會留在居民名下，之後可免費換車或停用。</p>
      <p class="form-status" role="status"></p><div class="action-row">${button('確認購買並選用','ride-buy',product,'primary')}${button('返回機車行','garage',rider)}</div>`,'garage');
  }

  async function saveRide(action,product,trigger) {
    if(savingRide || !rider)return;
    const id=rider, buy=action==='ride-buy';
    const data={id,product:product||null,buy};
    savingRide=true;
    trigger.disabled=true;
    try {
      const {balance,garage,home,paid}=await api('garage','POST',data);
      Object.assign(life.get(id),{balance,garage,decor:home});
      storeLocal(lifeCacheKey,{data:lastLife,skew:lifeSkew});
      publishWorld();
      const message=(paid?'已扣除 '+paid+' 島幣。':'')+(product?'已儲存，下次合適的行程會騎乘'+motorcycle(product).name+'。':'下次上班起恢復原交通方式。');
      if(root.open && view==='garage' && rider===id) showroom(id,message);
      announce(message);
    } catch(error) {
      if(trigger.isConnected)root.querySelector('.form-status').textContent=error.message;
    } finally {savingRide=false;trigger.disabled=false;}
  }

  function shopButton(place) {
    return (Object.hasOwn(shops,place) ? button('家居選物','home-shop',place) : '') + (place==='tower'?button('機車行','garage'):'');
  }

  function store(id, message = '') {
    const person = residentsById.get(id);
    const mine = profiles.get(id)?.mine;
    const state = life.get(id);
    activeShopper = mine ? id : '';
    const owned = state?.decor?.owned ?? [];
    const applied = state?.decor?.selected ?? {};
    const filters = [['','全部'],...Object.entries(shops),['owned','我的收藏']];
    const tabs = filters.map(([key,title])=>`<button type="button" class="button secondary" data-community="home-tab"
      data-value="${key}" aria-pressed="${storeFilter===key}">${title}</button>`).join('');
    const list = goods.filter(g=>!storeFilter || g.shop===storeFilter || storeFilter==='owned' && owned.includes(g.id));
    const cards = list.map(g=>{
      const used = applied[g.slot]===g.id;
      const has = owned.includes(g.id);
      const control = used ? button('換回原款','home-reset',g.slot) : has ? button('換上','home-equip',g.id) :
        button('選購','home-confirm',g.id);
      return `<li><span class="goods-swatch" style="background:${g.color}" aria-hidden="true"></span>
        <div><strong>${g.name}</strong><small>${slots[g.slot]} · ${shops[g.shop]}</small>
        <small>${used?'使用中':has?'已收藏':g.price+' 島幣'}${mine&&favorite(person,g)?' · 喜愛款':''}</small></div>
        ${mine&&state?control:''}</li>`;
    }).join('');
    present('家居選物',`<p>${mine?balanceLabel(id, state, '帳本同步中，請稍後再開啟'):'認領居民後，就能用他的島幣購買與布置。'}</p>
      <p class="profile-note">商品留在居民家中，解除認領後仍會保留。買過的款式可免費換用。</p>
      <div class="action-row goods-tabs">${tabs}</div>
      <p class="form-status" role="status"${message ? ' translate="no"' : ''}>${esc(message)}</p>
      <ul class="home-goods">${cards || '<li>還沒有收藏，先逛逛三間店吧。</li>'}</ul>
      <div class="action-row">${mine?button('查看房間','resident-room',id,'primary')+button('島幣帳本','ledger',id):button('等待認領','directory','unclaimed')}</div>`,'home-store');
  }

  function confirmGood(product) {
    const g = good(product);
    const balance = life.get(activeShopper)?.balance ?? 0;
    present('確認選購',`<p>${shops[g.shop]} · ${slots[g.slot]}</p><p><strong>${g.name}</strong>　${g.price} 島幣</p>
      <p>${balance>=g.price?'購買後會立即換上，餘額為 '+(balance-g.price)+' 島幣。':'目前有 '+balance+' 島幣，餘額不足。'}</p>
      <p class="form-status" role="status"></p><div class="action-row">${balance>=g.price?button('確認購買並換上','home-buy',product,'primary'):''}
      ${button('返回選物','home-tab',storeFilter)}</div>`,'home-store');
  }

  async function saveHome(action, value, trigger) {
    if (savingHome) return;
    const id = activeShopper, item = good(value);
    const slot = item?.slot ?? value;
    const buy = action==='home-buy';
    savingHome = true;
    trigger.disabled = true;
    try {
      const result = await api('home','POST',{id,slot,product:item?.id ?? null,buy});
      const updates = { balance:result.balance,decor:result.home };
      Object.assign(life.get(id),updates);
      const entry = lastLife?.states.find(s=>s.id===id);
      if (entry) Object.assign(entry,updates);
      publishWorld();
      const person = residentsById.get(id);
      const picker=$('#floor-picker');
      if(person.homeKey==='default'&&picker?.value===id)picker.dispatchEvent(new Event('change'));
      const reaction = !item ? '已換回原款。' : favorite(person,item) ?
        `{name}笑著說「這款${item.name}正是我喜歡的！」` : `已換上${item.name}。`;
      const tip=person.homeKey&&person.homeKey!=='default'?local(' 自訂房間請在「材質」套用家居選物。',' Apply your purchases under Finish in the Room studio.'):'';
      const message = named((result.paid?'已扣除 '+result.paid+' 島幣。':'')+reaction, residentName(person))+tip;
      if (root.open && view==='home-store' && activeShopper===id) store(id,message);
      announceLiteral(message);
    } catch (error) {
      if (trigger.isConnected) root.querySelector('.form-status').textContent = error.message;
    } finally { savingHome=false; trigger.disabled=false; }
  }

  function homeStatus(person, action) {
    if (document.getElementById('floor-picker')?.value !== person.id) return;
    const activity = homeLabels[action] ?? (action==='away' ? '外出中' : action);
    document.getElementById('map-subheading').textContent = (person.roomLabel??homeStyle(person).name) + ' · ' + t(activity);
  }

  function openHome(home, selected) {
    const tenants = residents.filter(p => p.home === home);
    // A building visit opens an occupied suite when possible. Explicit visits always win.
    if (!selected && lastLife) {
      const now = Date.now() + lifeSkew;
      const present = tenants.map(person => {
        const snapshot = life.get(person.id);
        const current = snapshot && now < snapshot.endsAt ? snapshot :
          residentPhase(person, residents.indexOf(person), lastLife.epoch, now, lastLife.travelEpoch);
        return { person, activity: homeActivity(current, now) };
      }).filter(entry => entry.activity);
      selected = (present.find(entry => entry.activity.action !== 'sleep') ?? present[0])?.person;
    }
    const choices = tenants.map(p => `<option translate="no" value="${p.id}" ${p.id === selected?.id ? 'selected' : ''}>${esc(named(`${p.floor + 1} 樓 ${p.room} 室 · {name}`, residentName(p)))}</option>`);
    showMapContext(placesById.get(home).name, '', `<label class="floor-control room-picker">住戶<select id="floor-picker">${choices.join('')}</select></label>`,home);
    const picker = document.getElementById('floor-picker');
    const menu=$('#room-lighting');
    menu?.addEventListener('change',event=>{
      const part=menu.value;
      if(!['visit','home'].includes(part))return;
      event.stopImmediatePropagation();menu.value='';
      void launch(picker.value,part);
    },true);
    let visitNumber=0;
    async function visit() {
      const p = residentsById.get(picker.value),token=++visitNumber;
      const valid=()=>picker.isConnected&&picker.value===p.id&&token===visitNumber;
      for(const option of menu?.querySelectorAll('[data-suite]')??[])option.remove();
      for(const [key,label,allow] of [['visit',local('走進房間','Visit room'),p.homeKey],['home',local('自由布置房間','Room studio'),profiles.get(p.id)?.mine]]){
        if(menu&&allow){const entry=new Option(label,key);entry.dataset.suite='';menu.add(entry,1);}
      }
      let build;
      if(p.homeKey){
        try{
          const rooms=await import('./suite-load.js');
          const room=await rooms.resolveRoom({...p,companionKind:companion(p.id),decor:life.get(p.id)?.decor?.selected},api);
          if(!valid())return;
          p.roomDesign=room;
          p.roomLabel=rooms.roomLabel(room,english);
          build=rooms.buildSuite;
        }catch{
          if(!valid())return;
          toast(local('房間暫時無法載入，請再試一次。','Could not load this room. Please retry.'));
          return;
        }
      }
      const info=p.roomLabel??(homeStyle(p).name+' · '+t(homeItem(p)));
      document.getElementById('map-subheading').textContent=info;
      with3D(scene => {
        if(!valid())return;
        if(build)scene.enableSuites(build);
        scene.focusPlace(home,p.floor,p.room);
      });
      announceLiteral(residentName(p)+' · '+info);
    }
    picker.onchange = visit;
    visit();
    picker.focus({ preventScroll: true });
  }

  function renderCollection(items) {
    const list = (items ?? []).filter(({ item }) => souvenirs[item]);
    return `<p class="profile-note" data-souvenirs>${list.length
      ? `房間陳列　${list.map(({ item, copies }) => `${souvenirs[item].name} × ${copies}`).join('、')}`
      : '房間目前沒有旅途紀念品。'}</p>`;
  }

  async function ledger(id) {
    const item = residentsById.get(id);
    if (!item) return;
    const version = ++economyRequest;
    present(named('{name}的島幣帳本', residentName(item)), `<p id="ledger-content" class="form-status" role="status">正在讀取島上日常…</p>
      ${shiftEntry(english,item.job.wage)}
      <div class="action-row">${button('跟著走', 'follow', id, 'primary')}${button('查看房間', 'resident-room', id)}${button('查看其他居民', 'directory', 'economy')}</div>`, 'ledger', true);
    try {
      const data = await api(`life?resident=${encodeURIComponent(id)}`);
      if (view !== 'ledger' || version !== economyRequest || !root.open) return;
      const state = data.states?.find(row=>row.id===id);
      if(!state){
        $('#ledger-content').textContent=local('帳本暫時無法同步，仍可使用生活試算。','Ledger unavailable. You can still try the budget.');
        return;
      }
      const entries = data.entries.length ? `<ol class="ledger">${data.entries.map(entry => `<li><span><strong>${esc(entry.kind === 'souvenir' ? entry.label.replace('沖繩紀念品', '潮港紀念品') : entry.label)}</strong><small>${formatter.format(entry.occurred)}</small></span><strong>${entry.amount > 0 ? '+' : ''}${entry.amount || '—'}</strong></li>`).join('')}</ol>` : '<p class="empty">起始餘額已建立，帳本會在居民完成活動後更新。</p>';
      life.set(item.id, state);
      world()?.setCollection(item.id, state.souvenirs ?? []);
      const area = $('#ledger-content');
      const newArea = document.createElement('div');
      newArea.innerHTML = `${settlementLate(data, data.now) ? `<p class="profile-note">帳本已結算至 ${formatter.format(data.accountedThrough)}，之後的交易會陸續補上。</p>` : ''}
        <dl class="facts ledger-totals"><div><dt>餘額</dt><dd>${state.balance} 島幣</dd></div><div><dt>收入</dt><dd>${state.income}</dd></div><div><dt>支出</dt><dd>${state.expenses}</dd></div><div><dt>活動</dt><dd>${state.activities} 次</dd></div></dl>
        <p>${esc(state.phaseLabel)} · ${esc(placesById.get(state.destination)?.name ?? '')}</p><details><summary>島上日常與住宅</summary><p>職業：${esc(state.job)}。住所：${esc(placesById.get(item.home)?.name)} ${item.floor + 1} 樓 ${item.room} 室。休閒偏好：${esc(state.hobby)}。</p></details>`;
      const entry=area.nextElementSibling;
      area.replaceWith(newArea);
      // Keep the budget controls stable even when a slow ledger response arrives.
      entry.insertAdjacentHTML('afterend',renderCollection(state.souvenirs)+entries);
    } catch (error) { if (view === 'ledger' && version === economyRequest) $('#ledger-content').textContent = error.message; }
  }

  const plazaEndpoint = () => view === 'plaza-management' ? 'promo/plaza' : 'plaza';

  function plaza(moderating = false, topic) {
    if(!moderating&&islandById.has(topic)&&topic!==memorialId)plazaTopic=topic;
    const chapters = isInkMap();
    const weekly = moderating ? null : weeklyTopic();
    const choices = islands.map(island => option(island.id, topicName(island, chapters))).join('');
    present(moderating ? '想法廣場留言管理' : '想法廣場', `${moderating
      ? `<p>可依議題篩選留言，展開留言即可查看和刪除回覆。刪除主留言時會一併刪除該串回覆。</p>
        <div class="action-row">${button('返回想法廣場', 'open-plaza')}
        <button class="button secondary" type="button" data-promo="logout" data-value="plaza">登出</button>
        <button class="button primary" type="button" data-action="plaza-manage" id="plaza-sign-in" hidden>重新登入</button></div>`
      : `<section class="facility-learning plaza-weekly" aria-labelledby="weekly-title">
        <h3 id="weekly-title">本週議題 · ${esc(weekly.place)}</h3>
        <p>${esc(weekly.question)}</p>
        <div class="action-row">${button('參與本週討論', 'weekly-topic', weekly.topic)}
          <span class="detail-meta">${esc(topicLabel(weekly.topic))}</span></div>
      </section>
      <form id="plaza-form" class="stack-form">
        <div class="form-grid"><label>暱稱 <input name="nickname" required maxlength="24" autocomplete="off"></label>
        <label>議題 <select name="island">${choices}</select></label></div>
        <div data-plaza-reading translate="no" aria-live="polite"></div>
        <p class="profile-note" id="plaza-guidance" translate="no">${local('請區分查證過的事實和個人觀點。引用資料可註明來源與日期，避免寫出他人的姓名或聯絡方式。','Separate verified facts from your views. Name the source and date when quoting. Omit personal and contact details.')}</p>
        <label>你的想法 <textarea aria-describedby="plaza-guidance" name="message" required minlength="2" maxlength="800" rows="3" placeholder="有哪個問題想繼續問下去？"></textarea></label>
      <label class="checkbox"><input name="consent" type="checkbox" required> 同意這則留言在想法廣場和跑馬燈公開顯示</label>
        <p class="form-status" role="status"></p><div class="action-row"><button class="button primary" name="submitPost">發布想法</button>${button('前往想法廣場', 'plaza-map')}${button('黃色小鴨船', 'transport', 'duck')}</div>
      </form>`}
      <div class="plaza-head"><h3>${chapters ? '廣場留言' : '島上留言'}</h3><label>篩選議題 <select id="plaza-filter">${option('all', '全部議題')}${choices}</select></label></div>
      <p id="plaza-status" class="form-status" role="status"></p><div id="plaza-feed" class="plaza-feed"></div>
      <button class="button secondary" type="button" id="plaza-more" data-community="more" hidden>載入更多</button>
      ${moderating ? '' : `<div class="plaza-footer">
        <details><summary>如何尊重不同的聲音？</summary>${facilityLearning('plaza', false, chapters)}</details>
        <button class="button secondary" type="button" data-action="plaza-manage">登入／管理留言</button>
        <p>想法廣場的留言與回覆，以及島上跑馬燈顯示的發言，均為發言者個人意見，不代表東吳大學人權學程立場。</p></div>`}`,
      moderating ? 'plaza-management' : 'plaza');
    if(!moderating){
      const choice=$('#plaza-form').elements.island,box=$('[data-plaza-reading]');
      if(islandById.has(plazaTopic))choice.value=plazaTopic;
      // Keep a direct discussion on the selected case above the weekly prompt.
      if(topic&&topic!==weekly.topic)choice.form.after($('.plaza-weekly'));
      void import('./plaza-reading.js').then(({discussionSource})=>{
        if(!box.isConnected)return;
        const refresh=()=>{box.innerHTML=discussionSource(choice.value,english);};
        choice.addEventListener('change',refresh);
        refresh();
      }).catch(()=>{box.hidden=true;});
    }
    $('#plaza-filter').value = plazaTopic;
    $('#plaza-filter').onchange = event => { plazaTopic = event.target.value; void readPlaza(); };
    void readPlaza();
  }

  function showPlazaError(status, error) {
    if (!status?.isConnected) return;
    const login = $('#plaza-sign-in');
    if (error.status === 401 && login) {
      status.textContent = '管理員登入目前無效，請重新登入。';
      login.hidden = false;
    } else status.textContent = error.message;
  }

  async function readPlaza(more = false) {
    const version = ++plazaRequest;
    const status = $('#plaza-status');
    const feed = $('#plaza-feed');
    const moreButton = $('#plaza-more');
    if (!status || !feed || !moreButton) return;
    status.textContent = '正在讀取留言…';
    moreButton.disabled = true;
    if (!more) {
      feed.replaceChildren();
      moreButton.hidden = true;
      plazaNext = null;
    }
    const args = new URLSearchParams({ topic: plazaTopic });
    if (more && plazaNext) args.set('before', String(plazaNext));
    try {
      const data = await api(`${plazaEndpoint()}?${args}`);
      if (version !== plazaRequest || !feed.isConnected) return;
      feed.insertAdjacentHTML('beforeend', data.entries.map(item => `<article data-post="${item.id}">
        <header><strong>${esc(item.nickname)}</strong><span>${esc(topicLabel(item.island))}</span></header>
        <p>${esc(item.message)}</p><time>${formatter.format(item.created)}</time>
        <div class="action-row"><button class="button secondary" type="button" data-community="thread" data-value="${item.id}" aria-expanded="false" aria-controls="thread-${item.id}">回覆（${item.replies}）</button>
        ${item.canDelete ? button('刪除留言', 'delete-plaza', '', 'secondary plaza-delete') : ''}</div>
        <section class="plaza-thread" id="thread-${item.id}" aria-label="問題回覆" hidden></section></article>`).join(''));
      plazaNext = data.next;
      status.textContent = data.entries.length || more ? '' : '這個議題還沒有留言。';
      moreButton.hidden = !plazaNext;
    } catch (error) { if (version === plazaRequest) showPlazaError(status, error); }
    finally { if (version === plazaRequest) moreButton.disabled = false; }
  }

  async function openThread(id, trigger) {
    const thread = $('#thread-' + id);
    const opening = thread.hidden;
    thread.hidden = !opening;
    trigger.setAttribute('aria-expanded', String(opening));
    if (!opening || thread.childElementCount) return;
    thread.innerHTML = `<p class="thread-status profile-note" role="status"></p><ol class="thread-list"></ol>
      <button type="button" class="button secondary" data-community="thread-more" data-value="${id}" hidden>更多回覆</button>
      ${view === 'plaza-management' ? '' : `<form class="stack-form reply-form" data-post="${id}">
      <label>回覆暱稱 <input name="nickname" required maxlength="24"></label>
      <label>你的回覆 <textarea name="message" required minlength="2" maxlength="800" rows="2"></textarea></label>
      <label class="checkbox"><input name="consent" type="checkbox" required> 同意公開顯示這則回覆</label>
      <button class="button primary" type="submit">送出回覆</button></form>`}`;
    await readThread(thread, id);
  }

  async function readThread(thread, id, after = 0) {
    const request = Symbol();
    threadRequests.set(thread, request);
    const status = $('.thread-status', thread);
    const list = $('.thread-list', thread);
    const more = $('[data-community="thread-more"]', thread);
    status.textContent = '正在讀取回覆…';
    more.disabled = true;
    try {
      const data = await api(`${plazaEndpoint()}/${id}/replies?after=${after}`);
      if (threadRequests.get(thread) !== request || !thread.isConnected) return;
      if (!after) list.replaceChildren();
      list.insertAdjacentHTML('beforeend', data.entries.map(replyCard).join(''));
      more.hidden = !data.next;
      more.dataset.after = data.next ?? '';
      status.textContent = list.childElementCount ? '' : '還沒有回覆。';
    } catch (error) { if (threadRequests.get(thread) === request) showPlazaError(status, error); }
    finally { if (threadRequests.get(thread) === request) more.disabled = false; }
  }

  function adjustReplyCount(article, change) {
    const toggle = $('[data-community="thread"]', article);
    const count = Math.max(0, Number(toggle.textContent.match(/\d+/)?.[0] ?? 0) + change);
    toggle.textContent = `回覆（${count}）`;
    return toggle;
  }

  async function deleteMessage(trigger) {
    const article = trigger.closest('[data-post]');
    const id = article.dataset.post;
    const reply = trigger.closest('[data-reply]');
    const thread = reply?.closest('.plaza-thread');
    const status = thread ? $('.thread-status', thread) : $('#plaza-status');
    if (!window.confirm(t(reply ? '確定要刪除這則回覆？' : '確定要刪除這則留言及其所有回覆？'))) return;
    trigger.disabled = true;
    try {
      await api(`${plazaEndpoint()}/${id}${reply ? '/replies/' + reply.dataset.reply : ''}`, 'DELETE');
      if (reply) {
        const toggle = adjustReplyCount(article, -1);
        reply.remove();
        if (thread.isConnected) {
          toggle.focus();
          await readThread(thread, id);
        }
      } else {
        boardRevision++;
        boardPosts = boardPosts.filter(post => String(post.id) !== id);
        world()?.setPlazaPosts(boardPosts);
        void refreshPlazaBoard();
        if (article.isConnected && root.open) {
          const adjacent = article.nextElementSibling ?? article.previousElementSibling;
          const moreButton = $('#plaza-more');
          article.remove();
          const nextFocus = adjacent?.querySelector('[data-community="thread"]')
            ?? (moreButton.hidden ? $('#plaza-filter') : moreButton);
          nextFocus.focus();
          if (!adjacent && moreButton.hidden) status.textContent = '這個議題還沒有留言。';
        }
      }
      toast(reply ? '已刪除回覆' : '已刪除留言');
    } catch (error) {
      showPlazaError(status, error);
    } finally { trigger.disabled = false; }
  }

  async function submitReply(form) {
    const id = form.dataset.post, thread = form.closest('.plaza-thread');
    const trigger = form.querySelector('button'), status = $('.thread-status', thread);
    const data = Object.fromEntries(new FormData(form));
    trigger.disabled = true;
    try {
      const { entry } = await api(`plaza/${id}/replies`, 'POST', { ...data, consent: data.consent === 'on' });
      const list = $('.thread-list', thread);
      if ($('[data-community="thread-more"]', thread).hidden && !list.querySelector(`[data-reply="${entry.id}"]`)) {
        list.insertAdjacentHTML('beforeend', replyCard(entry));
      }
      form.reset();
      adjustReplyCount(thread.parentElement, 1);
      status.textContent = '回覆已發布。';
    } catch (error) { status.textContent = error.message; }
    finally { trigger.disabled = false; }
  }

  async function submitPlaza(form) {
    const notice = $('.form-status', form);
    const data = Object.fromEntries(new FormData(form));
    const trigger = form.elements.submitPost;
    trigger.disabled = true;
    notice.textContent = '正在發布…';
    try {
      const { entry } = await api('plaza', 'POST', { ...data, consent: data.consent === 'on' });
      boardRevision++;
      boardPosts = [entry, ...boardPosts.filter(post => post.id !== entry.id)].slice(0, 20);
      world()?.setPlazaPosts(boardPosts);
      form.elements.message.value = '';
      form.elements.consent.checked = false;
      plazaTopic = data.island;
      if (view === 'plaza') { $('#plaza-filter').value = plazaTopic; await readPlaza(); }
      notice.textContent = '想法已發布。';
    } catch (error) { notice.textContent = error.message; }
    finally { trigger.disabled = false; }
  }

  function travelGuide(origin) {
    const start = Math.max(0, stations.findIndex(item => item.name === origin));
    const options = selected => stations.map((station,i) =>
      `<option value="${i}" ${selected === i ? 'selected' : ''}>${station.name}</option>`).join('');
    return `<details><summary>查詢車程與轉乘</summary>
      <div class="action-row"><label>上車站 <select id="rail-start">${options(start)}</select></label>
      <label>下車站 <select id="rail-end">${options((start+2)%stations.length)}</select></label></div>
      <p role="status" id="rail-route"></p>
      <p>前往潮港可在港灣站下車，沿棧橋步行到遷徙共融候機室。抵達潮港航空站後，可轉接駁車到海陶工坊。</p>
      <p>前往想法廣場，請到東吳人權學程後方的碼頭轉乘小鴨船。</p>
    </details>`;
  }

  let westTimer;
  function updateWest(read = false) {
    clearTimeout(westTimer);
    const panel = root.querySelector('#west-times');
    if (view !== 'west-bay' || !root.open || !panel) return;
    westTimer = setTimeout(updateWest, 500);
    const scene = isInkMap() ? null : world();
    const data = westTimetable(scene?.westBus, scene?.simulationNow);
    const waiting = t('切換到 3D 地圖後可查詢即時班次。');
    panel.hidden = !data;
    const replace = (key, text) => {
      const node = root.querySelector('#west-' + key);
      if (node.textContent !== text) node.textContent = text;
    };
    replace('next', data?.next ?? waiting);
    if (data) {
      root.querySelector('#west-hours').hidden = !data.service;
      root.querySelector('#west-period').hidden = !data.service;
      if (data.service) {
        replace('period', data.service.status);
        for (const route of data.service.routes) replace('hours-' + route.terminal, route.text);
      }
      replace('current', data.current);
      replace('transfer', data.transfer);
      for (const row of data.rows) replace(row.id, row.time);
    }
    if (read) {
      const message = data ? [data.next, data.service?.status, data.current, data.transfer].filter(Boolean).join(english ? '. ' : '。') : waiting;
      // Replacing the node makes repeat requests work even on a paused map.
      $('#dialog-announcement').replaceChildren(document.createTextNode(message));
    }
  }

  function showWestBay() {
    const names = westNames.map(name => esc(t(name)));
    const service = (from, to) => `<li><span>${names[from]} → ${names[to]}</span><strong id="west-${from}-${to}"></strong></li>`;
    present('西灣轉運中心', `<p class="detail-meta">B1 西岸生活線</p>
      <ol class="west-line" translate="no">${names.map(name => '<li>'+name+'</li>').join('')}</ol>
      <section class="west-status">
        <h3>下一班公車</h3>
        <p id="west-next" translate="no"></p>
        <div id="west-times" hidden>
          <p id="west-period" translate="no" hidden></p>
          <p id="west-current" translate="no"></p><p id="west-transfer" translate="no"></p>
          ${button('螢幕閱讀器報站', 'west-read')}
          <details><summary>各站發車倒數</summary><ul class="west-times" translate="no">
            ${[0,1,2].map(i => service(i,3)).join('')}${[3,2,1].map(i => service(i,0)).join('')}
          </ul></details>
          <details id="west-hours" translate="no" hidden>
            <summary>${english ? 'Last day buses and night service' : '日班末班與夜間接駁'}</summary>
            <p>${english ? 'In the game, B1 runs around the clock. Peak hours are 07:00–09:00 and 17:00–19:00. Night buses run from 22:00 until 06:00. All departures below are from West Bay in Taipei time.' : '遊戲中的 B1 全天行駛，尖峰時段為 07:00–09:00、17:00–19:00。夜班從 22:00 接續至清晨 06:00。以下為西灣發車時間，採台北時間。'}</p>
            <ul class="west-times">${[3,0].map(i => `<li><strong>${names[1]} → ${names[i]}</strong><span id="west-hours-${i}"></span></li>`).join('')}</ul>
          </details>
        </div>
      </section>
      <div class="action-row">${button('查看站內', 'west-view', 'open', 'primary')}
        ${button('查看站外', 'west-view', 'closed')}${button('全島交通與轉乘','transport','network')}${button('跟隨西岸公車', 'follow', 'west-bus')}</div>
      <h3>轉乘人權海岸線</h3>
      <p>從西灣下車後，沿黃色引導線往東搭電梯，通過有頂廊橋，再搭另一座電梯下到童年站月台。公車停穩後會伸出踏板，方便輪椅上下車。</p>
      <p>站內有低檯服務處、商店、無障礙洗手間及親子閱讀區。北出口通往社區醫院，南出口通往共學學校。</p>
      <details><summary>轉乘機車與潮港接駁車</summary>
        <p>M1 機車道接到 101 購物中心。從商場走到自由廣場站，搭四站到童年站，就能轉乘 B1。</p>
        <p>B2 在潮港當地接駁。請從港灣站步行到候機室，搭機抵達潮港後再換車。</p>
        ${departureLine()}
      </details>
      <div class="action-row">${button('人權海岸線', 'transport', 'rail')}${button('查看航班', 'transport', 'plane')}</div>`, 'west-bay');
    updateWest();
  }

  function viewWestBay(open) {
    root.close();
    goToMap();
    with3D(scene => {
      showMapContext('西灣轉運中心', 'B1 西岸生活線',
        `<button class="map-button" data-action="west-roof" data-open="${open}">${t(open ? '查看站外' : '查看站內')}</button>
         <button class="map-button" data-action="west-bay">查班次</button>`);
      scene.focusWestBay(open);
      $('#model-controls [data-action="west-roof"]').focus({ preventScroll:true });
    });
  }

  function showTransport(id = 'rail', railFacility) {
    if (id === 'network') {
      present('全島交通與轉乘',networkGuide() + '<div class="action-row">' +
        button('西灣轉運中心','transport','west-bay') + button('人權海岸線','transport','rail') + '</div>','network');
      bindNetwork(root);
      return;
    }
    if (id === 'west-bus' || id === 'west-bay') return showWestBay();
    if (id === 'rail') {
      const ink = isInkMap();
      const facilityName = stations.find(station => 'station-' + station.island === railFacility)?.name;
      present('人權海岸線', `<p>人權海岸線使用台北捷運 Matra VAL 256 車廂模型，三節編組沿外海環線停靠九座議題島。車站以棧橋接回島上步行路線。</p>
        ${facilityName ? `<h3>${esc(facilityName)}</h3>` : ''}${facilityLearning(railFacility ?? 'rail', false, ink)}
        <div class="rail-now"><p id="rail-now" role="status"></p><p id="rail-riders" translate="no" class="profile-note"></p></div>
        <div class="action-row">${ink ? '' : button('跟隨小火車', 'follow', 'rail', 'primary') + button('查看車廂', 'rail-car')}${button('西灣轉運中心', 'transport', 'west-bay')}${button(ink ? '以 3D 查看穿山隧道' : '看看穿山隧道', 'tunnel')}${button(ink ? '以 3D 查看環線全貌' : '查看環線全貌', 'overview')}</div>
        ${button('全島交通與轉乘','transport','network')}
        ${travelGuide(facilityName)}
        <details><summary>沿線停靠站</summary><ol>${stations.map(item => {
          const key = 'station-' + item.island;
          return `<li>${esc(item.name)}　${externalLink(item.reference, 'source-link')}${key === railFacility ? '' : facilityLearning(key, false, ink)}</li>`;
        }).join('')}</ol></details>`, 'rail');
      const start = $('#rail-start'), end = $('#rail-end');
      const updateRoute = () => {
        $('#rail-route').textContent = routeSummary(stations[start.value], stations[end.value]);
      };
      start.addEventListener('change', updateRoute);
      end.addEventListener('change', updateRoute);
      updateRoute();
      updateRail();
    } else {
      const details = {
        plane: ['CityJet CRJ-900 往返遷徙共融候機島與潮港海外島。', button('查看潮港全島', 'okinawa-map') + button('候機室資訊', 'place', 'airport')],
        duck: ['黃色小鴨船停靠東吳人權學程後方的棧橋與想法廣場碼頭。每班四個座位。', button('查看學程後方碼頭', 'duck-dock') + button('想法廣場', 'open-plaza')],
        shuttle: ['接駁車由潮港航空站開往手作商店，沿路經過潮港街區和北側山地。', button('查看潮港全島', 'okinawa-map')]
      };
      const [description, actions] = details[id] ?? ['從海面看群島的海岸與遠山。', button('港灣資訊', 'place', 'harbor')];
      present(transportLabels[id] ?? '島上交通', `<p>${description}</p>${facilityLearning(id, false, isInkMap())}${id === 'plane' ? departureLine() : ''}
        <div class="action-row">${button('跟隨交通工具', 'follow', id, 'primary')}${actions}</div>`, 'transport');
    }
  }

  function bridge(id) {
    const item = bridgeDesigns[id];
    if (!item) return;
    present(item.name, `<p class="detail-meta">${esc(item.form)} · ${esc(groundById.get(id).name)}</p><p>${esc(item.note)}</p>
      <div class="action-row">${button('去現場看看', 'bridge-map', id, 'primary')}</div>
      ${externalLink(['橋梁造型參考', item.url], 'source-link')}`, 'bridge');
  }

  function departureLabel() {
    const trip = lastLife && nextTrip(lastLife.epoch, lastLife.travelEpoch, originalResidents.length, Date.now() + lifeSkew);
    return trip ? named(`下一班航班　${formatter.format(trip.start + 60_000)} ・ {name}`, residentName(residents[trip.index]))
      : t('正在等候航班時間。');
  }

  function departureLine() {
    return `<p class="profile-note" translate="no" data-departure>${esc(departureLabel())}</p>`;
  }

  function travelPanel() {
    return `${departureLine()}<div class="action-row">${button('潮港海外島', 'okinawa-map')}${button('查看航班', 'transport', 'plane')}</div>`;
  }

  function updateRail() {
    if (view !== 'rail' || !root.open) return;
    const ink = isInkMap();
    const rail = ink ? null : world()?.rail;
    const text = t(rail ? (rail.stopped ? `停靠 ${rail.station.name}` : `行駛中 · 下一站 ${rail.next.name}`) : '環線共九站');
    if ($('#rail-now').textContent !== text) $('#rail-now').textContent = text;
    const riders = $('#rail-riders');
    riders.hidden = ink;
    const passengers = rail?.passengers.map(id => nameFor(profiles.get(id)) ??
      t(residentsById.get(id)?.name ?? figuresById.get(id)?.name)).filter(Boolean) ?? [];
    const label = passengers.length ? named('同行島民　{name}', passengers.join(nameSeparator))
      : t('這一段目前未觀察到同行島民。');
    if (riders.textContent !== label) riders.textContent = label;
  }

  function renderWeather() {
    present('台北天氣', `<div id="weather-details"></div>
      <label class="checkbox"><input type="checkbox" id="weather-sync" ${synched ? 'checked' : ''}> 同步台北天氣與日夜到群島</label>
      <div class="action-row">${button('更新天氣', 'refresh-weather')} ${externalLink(['Open-Meteo', 'https://open-meteo.com/'], 'source-link')}</div>`, 'weather');
    weatherDetails();
  }

  function weatherDetails() {
    if (view !== 'weather' || !root.open) return;
    const details = $('#weather-details');
    details.innerHTML = weather ? `<dl class="facts"><div><dt>目前</dt><dd>${Math.round(weather.temp)}°C · ${weatherLabel(weather.code)}</dd></div>
      <div><dt>風速</dt><dd>${weather.wind ?? '—'} km/h</dd></div><div><dt>降水</dt><dd>${weather.rain ?? '—'} mm</dd></div><div><dt>高低溫</dt><dd>${weather.high ?? '—'}° / ${weather.low ?? '—'}°</dd></div></dl>
      <p class="profile-note">${weather.stale ? '連線暫時中斷。下列為最近一次資料。 ' : ''}氣象模式時間 ${esc(weather.modelTime?.replace('T', ' ') ?? '—')}（台北）</p>`
      : '<p>目前讀不到台北天氣，請稍後重試。仍可手動切換群島日夜。</p>';
  }

  let weatherLoading = false;
  async function refreshWeather() {
    if (weatherLoading) return;
    weatherLoading = true;
    try {
      let data;
      try { data = await api('weather'); }
      catch {
        const response = await fetch(directForecast, { signal: AbortSignal.timeout(4500), cache: 'no-store' });
        if (!response.ok) throw new Error('weather_offline');
        data = parseWeather(await response.json());
      }
      weather = data;
      applyWeather(synched ? weather : null, synched);
      $('#weather-label').textContent = `台北 ${Math.round(weather.temp)}°`;
      $('#weather-label').parentElement.title = `台北 ${weatherLabel(weather.code)}`;
    } catch {
      if (weather) weather.stale = true;
      else $('#weather-label').textContent = '台北天氣';
    } finally {
      weatherLoading = false;
      weatherDetails();
    }
  }

  root.addEventListener('submit', event => {
    if (!['claim-form', 'plaza-form'].includes(event.target.id) && !event.target.matches('.reply-form')) return;
    event.preventDefault();
    if (event.target.id === 'claim-form') void saveClaim(event.target);
    else if (event.target.id === 'plaza-form') void submitPlaza(event.target);
    else void submitReply(event.target);
  });

  root.addEventListener('close', () => { if(!root.open)world()?.previewOutfit(null); });

  root.addEventListener('change', event => {
    if (event.target.matches('#claim-form select[name="outfit"]')) {
      const person = residentsById.get(event.target.form.dataset.id);
      const next = event.target.value;
      if (!person || !outfits[next]) return;
      const draft=drafts.get(event.target.form);
      if(draft)draft.daily.shirt=next;
      updateOutfitPreview(person, next);
      return;
    }
    if (event.target.id !== 'weather-sync') return;
    synched = event.target.checked;
    storeLocal('scu-atlas-weather-sync', synched);
    applyWeather(synched ? weather : null, synched);
  });

  root.addEventListener('click', event => {
    const item = event.target.closest('[data-community]');
    if (!item) return;
    const id = item.dataset.value;
    switch (item.dataset.community) {
      case 'tab': {
        tab = id;
        if(tab==='animals')checkAvailability();
        renderDirectory();
        break;
      }
      case 'directory': directory(id); break;
      case 'refresh': void refreshShared(); break;
      case 'person': person(figuresById.get(id) ?? residentsById.get(id) ?? servicePeople.find(person => person.id === id)); break;
      case 'animal': animal(id); break;
      case 'place': view = ''; openPlace(id); break;
      case 'island': root.close(); goToMap(); openIsland(id); break;
      case 'draft-style': void launch(id,'style',item.form);break;
      case 'style-studio': void launch(id,'style');break;
      case 'home-studio': void launch(id,'home');break;
      case 'visit-suite': if(view==='suite-picker')root.close();void launch(id,'visit');break;
      case 'join-open': void openJoining(); break;
      case 'join-retry':
        rosterState='loading';updateJoining();
        void refreshShared().finally(()=>{if(rosterState==='loading'){rosterState='error';updateJoining();}});
        break;
      case 'join-claim': case 'join-try': {
        if(rosterState!=='ready'||profiles.has(id)){void openJoining();break;}
        if(item.dataset.community==='join-try')void launch(id,'try-on');
        else claimForm('resident',id,true);
        break;
      }
      case 'join-play':
        root.close();goToMap();
        document.dispatchEvent(new CustomEvent('island-sports',{detail:'menu'}));
        break;
      case 'claim-resident': claimForm('resident', id); break;
      case 'claim-animal': claimForm('animal', id); break;
      case 'confirm-release': confirmRelease(id); break;
      case 'release': void release(id, item); break;
      case 'journal': journal(id); break;
      case 'journal-clear':
        if (view === 'journal' && residentsById.has(id)) {
          clearJournal(id);
          journal(id);
          announce(t('已清除此居民在這台裝置的手記。'));
        }
        break;
      case 'ledger': void ledger(id); break;
      case 'garage': showroom(id||residents.find(p=>eligible(p)&&profiles.get(p.id)?.mine)?.id||residents.find(p=>profiles.get(p.id)?.mine)?.id); break;
      case 'ride-check': confirmRide(id); break;
      case 'ride-buy': case 'ride-use': void saveRide(item.dataset.community,id,item); break;
      case 'home-shop':
        storeFilter = id;
        store(residents.find(p=>profiles.get(p.id)?.mine)?.id);
        break;
      case 'home-goods': storeFilter=''; store(id); break;
      case 'home-tab': storeFilter=id; store(activeShopper); break;
      case 'home-confirm': confirmGood(id); break;
      case 'home-buy': case 'home-equip': case 'home-reset': void saveHome(item.dataset.community,id,item); break;
      case 'resident-room': {
        const person = residentsById.get(id);
        if (!person) break;
        root.close();
        goToMap();
        openHome(person.home, person);
        break;
      }
      case 'follow':
        if (id === 'rail' && isInkMap()) break;
        root.close(); goToMap(); with3D(scene => scene.follow(id));
        break;
      case 'west-read': updateWest(true); break;
      case 'west-view': viewWestBay(id === 'open'); break;
      case 'rail-car':
        root.close();
        goToMap();
        showMapContext?.('人權海岸線', '車廂剖面 · 深紫色優先席與藍色輪椅停放區');
        with3D(scene => scene.enterCabin());
        break;
      case 'tunnel': root.close(); goToMap(); with3D(scene => scene.tunnel()); break;
      case 'overview': root.close(); goToMap(); with3D(() => resetMap()); break;
      case 'transport': showTransport(id); break;
      case 'bridge': bridge(id); break;
      case 'bridge-map': root.close(); goToMap(); with3D(scene => scene.focusBridge(id)); break;
      case 'okinawa-map':
        root.close();
        goToMap();
        with3D(scene => scene.focusOkinawa());
        showMapContext?.('潮港海外島', '海港街區與北丘');
        break;
      case 'duck-dock': root.close(); goToMap(); with3D(scene => scene.focusDuckDock()); break;
      case 'open-plaza': plaza(); break;
      case 'weekly-topic': {
        const form = $('#plaza-form'), filter = $('#plaza-filter');
        form.elements.island.value = id;
        form.elements.island.dispatchEvent(new Event('change'));
        if (filter.value !== id) {
          filter.value = plazaTopic = id;
          void readPlaza();
        }
        const { nickname, message } = form.elements;
        (nickname.value.trim() ? message : nickname).focus();
        announce(`已選擇${topicLabel(id)}，可以自行撰寫或閱讀相關留言。`);
        break;
      }
      case 'more': void readPlaza(true); break;
      case 'plaza-map':
        root.close();
        goToMap();
        focusPlaza();
        break;
      case 'thread': void openThread(id, item); break;
      case 'thread-more': void readThread($('#thread-' + id), id, Number(item.dataset.after)); break;
      case 'delete-plaza': void deleteMessage(item); break;
      case 'refresh-weather': void refreshWeather(); break;
    }
  });
  root.addEventListener('close', () => { if(!root.open)view = ''; });
  const railTimer = setInterval(() => { updateRail(); updateServices(); }, 1500);
  root.addEventListener('atlas-dispose', () => { clearTimeout(westTimer); clearInterval(railTimer); clearInterval(timer); clearInterval(weatherTimer); }, { once: true });

  return {
    manageClaims: () => claimManagement({ api, show: (title, body) => present(title, body, 'claim-management'), claimFields, refreshShared }),
    claimedByMe: () => residents.filter(person=>profiles.get(person.id)?.mine)
      .map(person=>({id:person.id,name:residentName(person)})),
    residentName, viewWestBay, shopButton, directory, openHome, homeStatus, visitSuite, plaza, managePlaza: () => plaza(true), person, bridge, travelPanel, servicePanel, serviceSummary, transport: showTransport, weather: renderWeather, publishWorld,
    start() {
      joinEntries=installJoinEntries(openJoining);
      void refreshShared();
      void refreshPlazaBoard();
      void refreshWeather();
      timer = setInterval(() => {
        if (document.hidden) return;
        void refreshShared();
        void refreshPlazaBoard();
      }, 27_000);
      weatherTimer = setInterval(() => { if (!document.hidden) void refreshWeather(); }, 600_000);
    },
    manualNight() {
      if (!synched) return;
      synched = false;
      storeLocal('scu-atlas-weather-sync', false);
      applyWeather(null, false);
      announce('已切換為手動日夜，台北天氣仍可查詢。');
    }
  };
}

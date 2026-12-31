import {mountShift,shiftEntry} from './shift-entry.js';
import {recordStudy} from './study-notes.js';
import {offerReading} from './city-reading.js';
import {sportsActions} from './play/entrances.js';
import {venueNote} from './venue-clock.js';
import {openIslands,coverMap} from './island-opening.js';
import {contactCache} from './contact-cache.js';
import {prepareTerrain} from './terrain-start.js';
import {primeMapArt} from './close-models.js';
import {cityObservations} from './city-observations.js';
import { rangeViews } from './scenic-views.js';
import { sceneParagraphs, sceneDescriptions } from './scene-descriptions.js';
import { english, t } from './language.js';
import { setupEnglishPhone } from './english-phone.js';
import {pin,records,remember,recordArticles} from './field-records.js';
import { weeklyIssue, weeklyIssueArticle, watchWeeklyIssues } from './weekly-issue.js';
import { setupPhotoMode } from './photo-controls.js';
import { setupExploreGuide } from './explore-guide.js';
import './explore-guide.css';
import { qualityName, handsetQuery } from './render-quality.js';
import { lessonEditor, lessonTopics } from './lesson-route.js';
import { preloadStreets } from './street-cache.js';
import { souvenirs } from './travel-schedule.js';
import { historicalNews, newsArticle } from './historical-news.js';
import { archiveDetails, eventArchive } from './history.js';
import '@fontsource-variable/dm-sans';
import './topic-timeline.css';
import { islands, islandById, links, regularIslands, topicName } from './islands.js';
import { chapterIntroduction, content, officialProgram, tour } from './content.js';
import { placesById } from './places.js';
import { civicServices } from './service-clock.js';
import { facilityReferences, landmarks } from './building-references.js';
import { icon, installIcons } from './icons.js';
import { badge } from './enamel.js';
import enamelArt from './enamel.svg?raw';
import { contentNotice, facilityLearning, harborOverview, memorialCredits, nodeNotes, updatedNote, villageHomeSummary } from './editorial.js';
import { figuresById, residentsById } from './citizens.js';
import { memorialId, memorialSetting, memorialChapterSetting } from './memorial.js';
import { addTextSelection, readableText } from './text-selection.js';
import { installPortraitAudio, pausePortraitAudio } from './figure-photos.js';
import { setupMapDock, setupExploreDock } from './map-dock.js';
import { createInkMap } from './ink-map.js';
import { promoApp } from './promo-ui.js';
import { communityApp } from './community-ui.js';
import { accessSettingsKey, applyReadingPreferences, readAccessSettings, readingPreferenceFields, readingSizeOptions, watchReadingPreferences } from './reading-preferences.js';
import { $, announce, escapeHtml, externalLink, readLocal, storeLocal, updatePressed } from './ui.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const settings = readAccessSettings();
const reduceMotion = () => settings.reduceMotion ?? motion.matches;
const mapStyleKey = 'scu-atlas-map-style-v1';
let mapStyle = readLocal(mapStyleKey, '3d') === 'ink' ? 'ink' : '3d';
// Begin on the 3D route before building the topic index. Opening a saved
// scroll or a text deep link should not request any 3D resources.
let firstTerrain=mapStyle==='3d' && !/^#text(?:-|$)/.test(location.hash) ? prepareTerrain() : null;
let inkMap, inkPaused = false, worldRequest, sceneIntent = 0;
let inRoom = false, mapVisible = false, activityPaused = false, labelsOn = true, orbiting = false;
const progressKey = 'scu-atlas-progress-v1';
const oldProgress = readLocal('hr-issue-islands-v1', {});
const stored = readLocal(progressKey, oldProgress) ?? {};
const eligibleForProgress = id => id !== memorialId && islandById.has(id);
const visited = new Set((Array.isArray(stored?.visited) ? stored.visited : []).filter(eligibleForProgress));
const saved = new Set((Array.isArray(stored?.saved) ? stored.saved : []).filter(eligibleForProgress));

let world, selected = null, filter = 'all', night = Boolean(stored.night);
let activeTour = tour;
let undoVisits, tourIndex = -1, modelId, nodeIndex, dialogFocus, sceneWeather = null, memorialReading = false;
let skySynced = readLocal('scu-atlas-weather-sync', true);
const community = communityApp({ dialog: showDialog, world: () => world, openPlace, openIsland, goToMap, showMapContext, resetMap,
  with3D, isInkMap: () => mapStyle === 'ink', focusPlaza,
  applyWeather(data, synced = true) { sceneWeather = data; skySynced = synced; world?.setWeather(data, synced); }, toast: showToast });

const promo = promoApp({ scene: () => world, dialog: showDialog, openPlazaManagement: community.managePlaza, openClaimManagement: community.manageClaims,
  autoplay: () => mapVisible && !document.hidden && mapStyle === '3d' && !reduceMotion() && !activityPaused && settings.autoMedia !== false &&
    !$('#main').hidden && !$('#dialog').open && (selected !== memorialId || indexPanel.hidden || $('#issue-detail').hidden),
  goToScreen() {
    if ($('#dialog').open) $('#dialog').close();
    goToMap();
    showMapContext('宣傳看板', '島上螢幕',
      `<button class="map-button" data-action="promo-watch"${promo.hasVideo ? '' : ' hidden'}>放大看影片</button>
       <button class="map-button" data-action="promo-question">人權提問</button>`);
    with3D(scene => scene.focusPromo());
  }
});

function initWorld() {
  if (mapStyle !== '3d' || $('#main').hidden) return Promise.resolve(null);
  if (worldRequest) return worldRequest;
  if (world) return Promise.resolve(world);
  worldRequest = loadWorld().finally(() => { worldRequest = null; });
  return worldRequest;
}

async function loadWorld() {
  const status = $('#world-status');
  const opening=openIslands();
  try {
    // Let the GPU initialise while the compressed road atlas is decoding.
    // Wait for it only at the point where we actually need paving.
    const streets=preloadStreets();
    const loading=import('./world.js');
    const terrain=firstTerrain??prepareTerrain(), contacts=contactCache();
    firstTerrain=null;
    const {createWorld}=await loading;
    if (mapStyle !== '3d' || $('#main').hidden) return null;
    primeMapArt();
    await opening.stage(1);
    world = await createWorld($('#viewport'), islands, { onSelect: openIsland,
      onAudioError: () => announce(t('自然音景載入失敗，請檢查網路連線。')),
      onPlace: (id, floor) => id === 'promo' ? promo.goToScreen() : openPlace(id, floor), onNode: openNode,
      onHomeActivity: community.homeStatus, onVisitSuite: community.visitSuite,
      nearbyActions: {
        photo: (shot,trigger,ride) => beginPhoto(world,shot,trigger,ride),
        walk: beginWalk, person: community.person, personName: community.residentName,
        transport: community.transport, follow: id => world.follow(id)
      },
      onPerson: community.person, onTransport: community.transport, onBridge: community.bridge, reduced: reduceMotion(), quality: qualityPicker.value,
      onDaylight(on) { night = on; updatePressed($('[data-action="night"]'), on); },
      onOverview: clearMapSelection, onReset: resetMap,
      onInterior(value) {
        inRoom = value;
        const light=$('#room-lighting');
        if(value && light)light.value='';
        promo.setDetailView(inRoom || Boolean(modelId));
      },
      onBuildStage:opening.stage,terrain,contacts,streets,
      onFirstFrame() { opening.finish(); },
      onZoom: level => { $('#zoom-level').textContent = level + '%'; } });
    world.night(night);
    world.pause(activityPaused || reduceMotion());
    world.labels(labelsOn);
    world.pinKeyboard(indexPanel.hidden);
    world.setWeather(sceneWeather, skySynced);
    world.audio.setMode(soundMode);
    world.audio.setMuted(audioMuted);
    syncMapVisibility();
    community.publishWorld();
    promo.paint();
    if (mapStyle === '3d' && !$('#main').hidden) restoreWorldFocus();
    return world;
  } catch (error) {
    const recoverFocus=$('#island-opening').contains(document.activeElement);
    opening.finish(true);
    status.textContent = t('無法載入 3D 地圖。你可以改看山水長卷或純文字版。');
    status.append(document.createElement('br'),
      Object.assign(document.createElement('button'), {
        type: 'button', className: 'map-button', textContent: '改用山水長卷', onclick: () => selectMapStyle('ink', true)
      }));
    if(recoverFocus)status.querySelector('button').focus({preventScroll:true});
    console.warn('3D 地圖初始化未完成', error.message);
    return null;
  }
}

document.body.insertAdjacentHTML('afterbegin', enamelArt);
installIcons();
if (english) setupEnglishPhone(() => updateNavigationLabels(mapStyle === 'ink'));
installPortraitAudio();
setupMapDock();
$('#collapse-tools').addEventListener('click', () => {
  if (portraitPanel.matches && !$('#tool-panel').hidden && !indexPanel.hidden) closePanel(false);
});
const mapReadingSize = $('#map-reading-size');
mapReadingSize.innerHTML = readingSizeOptions(settings.size);
mapReadingSize.addEventListener('change', () => {
  settings.size = mapReadingSize.value;
  storeLocal(accessSettingsKey, { ...readAccessSettings(), size: settings.size });
  applyAccess();
  announce(`文字大小已調整為 ${mapReadingSize.selectedOptions[0].textContent}。`);
});
applyAccess();
watchReadingPreferences(({ size, contrast, reduceMotion: preference, autoMedia }) => {
  Object.assign(settings, { size, contrast, reduceMotion: preference, autoMedia });
  applyAccess();
});
updatePressed($('[data-action="night"]'), night);

function setNight(on) {
  night = on;
  world?.night(on);
  updatePressed($('[data-action="night"]'), on);
}

const mobileMap = matchMedia('(max-width: 650px), (max-height: 600px)');
const map = $('#map');
setupExploreDock(map);
setupExploreGuide(map,showDialog);
$('#explore-rides').addEventListener('click',()=>community.transport('network'));
$('#explore-sites').addEventListener('click',()=>{
  const sites = [['yanbaru','北丘遠眺'],['lookout','山徑眺海'],['qixing','九份燈籠街'],
    ['shamao','烏來觀瀑'],['hehuan','武嶺遠景'],['tashan','阿里山林鐵']];
  showDialog('景點導覽','<div class="scenic-list">'+sites.map(([id,name])=>
    '<button class="button secondary" type="button" data-action="scenic-photo" data-site="'+id+'">'+badge('camera')+t(name)+'</button>').join('')+'</div>');
});
$('#north-up').addEventListener('click',()=>with3D(scene=>{
  if(orbiting){orbiting=false;syncActivity();}
  scene.northUp();
}));
const weeklyNews = watchWeeklyIssues(document);
recordArticles(weeklyIssue);
const { begin: beginPhoto, finish: endPhoto, walk: beginWalk, trip: beginTrip } = setupPhotoMode(map, with3D, announce, openIsland);
const stylePicker = $('#map-style');
const qualityKey = 'scu-atlas-quality-v1';
const qualityPicker = $('#map-quality');
const touchScreen = matchMedia(handsetQuery);
function syncQuality() {
  const mobile = touchScreen.matches;
  const autoOption = qualityPicker.querySelector('[value="auto"]');
  if (mobile && !autoOption) qualityPicker.prepend(new Option(t('自動調節'), 'auto'));
  if (!mobile) autoOption?.remove();
  const saved = qualityName(readLocal(qualityKey, mobile ? 'auto' : 'standard'));
  qualityPicker.value = saved === 'auto' && !mobile ? 'standard' : saved;
  world?.setQuality(qualityPicker.value);
}
syncQuality();
touchScreen.addEventListener('change', syncQuality);
qualityPicker.addEventListener('change', () => {
  storeLocal(qualityKey, qualityPicker.value);
  world?.setQuality(qualityPicker.value);
});
const inkView = $('#ink-view');
const soundButton = $('[data-action="sound"]');
const audioKey = 'scu-atlas-muted';
let audioMuted = readLocal(audioKey, true) === true;

const modeKey = 'scu-atlas-sound-source';
const savedMode = readLocal(modeKey,'screen');
let soundMode = ['screen','nature','mixed'].includes(savedMode) ? savedMode : 'screen';
const sourcePicker = $('#map-audio-source'), walkPicker = $('#walk-audio-source');
walkPicker.append(...Array.from(sourcePicker.options,option=>option.cloneNode(true)));
const walkMute = $('#walk-mute');

function updateSoundButton() {
  const label = t(audioMuted ? '取消靜音' : '靜音');
  sourcePicker.value = walkPicker.value = audioMuted ? 'off' : soundMode;
  for (const button of [soundButton,walkMute]) {
    button.title = label;
    button.setAttribute('aria-label',label);
    updatePressed(button, audioMuted);
    button.firstElementChild.innerHTML = icon(audioMuted ? 'silent' : 'speaker', 17);
  }
}
function applySound(muted) {
  audioMuted = muted;
  storeLocal(audioKey, audioMuted);
  updateSoundButton();
  world?.audio.setMode(soundMode);
  world?.audio.setMuted(audioMuted);
  if (!audioMuted) world?.audio.start();
}
for(const picker of [sourcePicker,walkPicker])picker.addEventListener('change',()=>{
  if(picker.value!=='off') {
    soundMode=picker.value;
    storeLocal(modeKey,soundMode);
  }
  applySound(picker.value==='off');
});
walkMute.addEventListener('click',()=>applySound(!audioMuted));
updateSoundButton();
new IntersectionObserver(([entry]) => {
  mapVisible = entry.isIntersecting;
  syncMapVisibility();
}).observe(map);
for (const type of ['pointerdown', 'pointerup', 'keydown', 'click']) map.addEventListener(type, event => {
  if (audioMuted || event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
  if (mapStyle === '3d' && !event.target.closest?.('[data-action="sound"], #walk-mute')) world?.audio.start();
}, true);
const indexPanel = $('#index');
const fullscreenButton = $('[data-action="full-map"]');
const fullscreenElements = [$('#dialog'), $('#announcement')];
const outsideMap = document.querySelectorAll('#skip-links, .skip, .site-header, #main > .intro, .site-footer');
let nativeFullscreen = false, fullscreenScroll = 0;

function playbackControl(button, paused, reduced, text) {
  const label = t(text);
  button.disabled = reduced;
  if (button.classList.contains('icon-only')) {
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = icon(paused && !reduced ? 'play' : 'pause', 17);
  } else button.textContent = label;
}

function syncInkMotion() {
  if (!inkMap) return;
  const reduced = reduceMotion();
  const button = $('[data-action="ink-pause"]');
  playbackControl(button, inkPaused, reduced,
    reduced ? '已減少行人動態' : inkPaused ? '播放畫中行人' : '暫停畫中行人');
  inkMap.animate(mapStyle === 'ink' && mapVisible && !$('#main').hidden && !document.hidden
    && !$('#dialog').open && !reduced && !inkPaused && !(selected === memorialId && !$('#issue-detail').hidden && !indexPanel.hidden), reduced);
}

function syncMapVisibility() {
  const showWorld = mapStyle === '3d' && !$('#main').hidden;
  const visible = showWorld && mapVisible && !document.hidden;
  world?.setVisible(visible);
  world?.audio.setVisible(visible);
  if (visible && !audioMuted) world?.audio.start();
  syncInkMotion();
  promo.updateMotion();
}

function restoreWorldFocus() {
  if (!world) return;
  if (modelId) world.enterModel(modelId, content[modelId].nodes, readingFrame());
  else if (selected) {
    const readingMemorial = selected === memorialId && !indexPanel.hidden && !$('#issue-detail').hidden;
    world.setMemorial(readingMemorial);
    if (selected !== memorialId || readingMemorial) world.focus(selected, readingFrame());
  }
}

function focusInk(id, smooth = false) {
  inkMap?.focus(id, { ...readingFrame(), smooth: smooth && !reduceMotion() });
}

function updateNavigationLabels(ink) {
  const compact = document.documentElement.hasAttribute('data-en-phone');
  const tourLabel = ink ? '十一篇導覽' : '十一島導覽';
  const indexLabel = ink ? '篇章索引' : '議題索引';
  $('[data-tour-start]').textContent = compact ? '11 stops' : tourLabel;
  $('[data-tour-label]').textContent = compact ? 'Tour' : tourLabel;
  $('[data-action="tour"]', map).setAttribute('aria-label', '開始' + tourLabel);
  for (const label of map.querySelectorAll('[data-index-label]')) {
    label.textContent = compact && label.closest('.index-jump') ? (ink ? 'Chapters' : 'Topics') : indexLabel;
  }
  indexPanel.setAttribute('aria-label', ink ? '篇章目錄' : '議題目錄');
  $('#skip-index').textContent = '跳到' + indexLabel;
  $('[data-people-label]').textContent = compact ? 'Directory' : ink ? '居民與設施' : '島民與設施';
  $('[data-residents-label]').textContent = ink ? '居民' : '島民';
  if (english) {
    const tour = $('.intro [data-action="tour"]');
    if (compact) tour.setAttribute('aria-label', ink ? 'Start tour of 11 chapters' : 'Start tour of 11 islands');
    else tour.removeAttribute('aria-label');
  }
}

function selectMapStyle(style, remember = false) {
  if (style !== 'ink' && style !== '3d') return;
  if (remember) storeLocal(mapStyleKey, style);
  const changed = map.dataset.mapStyle !== style;
  mapStyle = style;
  stylePicker.value = style;
  if (!changed) return;
  sceneIntent++;
  const ink = style === 'ink';
  const oldSurface = ink ? $('#viewport') : inkView;
  const restoreFocus = oldSurface.contains(document.activeElement) || $('#island-opening').contains(document.activeElement);
  if (ink) {
    endPhoto(false);
    world?.reset();
    if (modelId) currentHash('#' + modelId);
    modelId = null;
    orbiting = false;
    renderModelBar();
    inkMap ??= createInkMap(inkView, { onReset: resetMap, onPlaza: () => community.plaza(), onObservatory:openObservatory });
    inkMap.pinKeyboard(indexPanel.hidden);
  }
  map.dataset.mapStyle = style;
  if(!document.getElementById('island-opening').hidden)coverMap(map,!ink);
  $('[data-map-style-label]').textContent = ink ? '回到 3D' : '山水長卷';
  map.setAttribute('aria-label', ink ? '台灣人權山水長卷' : '台灣人權群島三維地圖');
  $('[data-overview-label]').textContent = ink ? '回到學程' : '群島全景';
  $('.map-overview [data-icon]').innerHTML = badge(ink ? 'gate' : 'boat');
  $('[data-action="switch-map-style"] [data-icon]').innerHTML = badge(ink ? 'stack' : 'scroll');
  updateNavigationLabels(ink);
  $('#viewport').hidden = ink;
  inkView.hidden = !ink;
  renderList();
  if (!indexPanel.hidden && !$('#issue-detail').hidden && selected) renderDetail();
  if (restoreFocus) $('.map-overview').focus({ preventScroll: true });
  measureMapPanels();
  syncMapVisibility();
  syncActivity();
  if (ink) {
    if (selected) focusInk(selected);
    else inkMap.reset();
  } else {
    if (world) restoreWorldFocus();
    void initWorld();
  }
}

function with3D(action) {
  if (mapStyle === 'ink') {
    selectMapStyle('3d');
    announce('已切換至 3D 群島。');
  }
  const intent = ++sceneIntent;
  if (world) action(world);
  else void initWorld().then(scene => {
    if (scene && intent === sceneIntent && mapStyle === '3d' && !$('#main').hidden) action(scene);
  });
}

function focusPlaza() {
  if (mapStyle === 'ink') {
    focusInk('plaza', true);
    $('[data-ink-island="plaza"]').focus({ preventScroll: true });
  } else {
    showMapContext('想法廣場', '小鴨船碼頭與交流廣場');
    with3D(scene => scene.focusPlace('plaza'));
  }
}

function chooseMapStyle(style) {
  selectMapStyle(style, true);
  announce('地圖樣式已切換為' + stylePicker.selectedOptions[0].textContent + '。');
}

stylePicker.addEventListener('change', () => chooseMapStyle(stylePicker.value));
document.addEventListener('visibilitychange', syncMapVisibility);

function restoreFullscreenElements() {
  for (const element of fullscreenElements) {
    if (!element.open && element.parentElement === map) document.body.append(element);
  }
}

function setFullMap(expanded, focus = true) {
  if (map.classList.contains('is-full-map') === expanded) return;
  if (expanded) {
    fullscreenScroll = window.scrollY;
    map.parentElement.style.minHeight = map.offsetHeight + 'px';
  }
  map.classList.toggle('is-full-map', expanded);
  document.body.classList.toggle('full-map-open', expanded);
  for (const region of outsideMap) region.inert = expanded;
  const label = expanded ? '離開全螢幕地圖' : '全螢幕地圖';
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.title = label;
  fullscreenButton.firstElementChild.innerHTML = icon(expanded ? 'minimize' : 'maximize', 17);
  if (!expanded) {
    map.parentElement.style.minHeight = '';
    restoreFullscreenElements();
    window.scrollTo({ top: fullscreenScroll, behavior: 'instant' });
  } else {
    for (const element of fullscreenElements) map.append(element);
  }
  measureMapPanels();
  if (focus) fullscreenButton.focus({ preventScroll: true });
}

async function toggleFullMap() {
  if (map.classList.contains('is-full-map')) {
    if (document.fullscreenElement === map) await document.exitFullscreen();
    else setFullMap(false);
    return;
  }
  if (!mobileMap.matches && document.fullscreenEnabled && map.requestFullscreen) {
    try {
      await map.requestFullscreen();
      return;
    } catch { /* Embedded browsers can still use the viewport-sized map. */ }
  }
  setFullMap(true);
}

document.addEventListener('fullscreenchange', () => {
  const isMap = document.fullscreenElement === map;
  if (!isMap && !nativeFullscreen) return;
  nativeFullscreen = isMap;
  const textOpen = !$('#text-view').hidden;
  setFullMap(isMap, !textOpen && !$('#dialog').open);
  if (textOpen) document.activeElement?.scrollIntoView({ block: 'nearest' });
});

const portraitPanel = matchMedia('(max-width: 650px) and (orientation: portrait)');
function measureMapPanels() {
  const { top, bottom } = map.getBoundingClientRect();
  map.style.setProperty('--map-height', (bottom - top) + 'px');
  const rightBottom=$('.map-header-actions').getBoundingClientRect().bottom;
  map.style.setProperty('--lens-top', Math.ceil(rightBottom-top+6)+'px');
  const endpoints = ['.promo-strip', '.map-header-actions', '.map-context-bar', ...(portraitPanel.matches ? ['.map-hud-left'] : [])]
    .map(selector => $(selector)).filter(element => !element.hidden)
    .map(element => element.getBoundingClientRect().bottom);
  map.style.setProperty('--panel-top', Math.ceil(Math.max(top, ...endpoints) - top + 8) + 'px');
  map.style.setProperty('--panel-bottom', Math.ceil(bottom - $('.map-footer').getBoundingClientRect().top + 7) + 'px');
}
const panelObserver = new ResizeObserver(measureMapPanels);
for (const element of map.querySelectorAll('.map-header, .map-hud-left, .promo-strip, .map-header-actions, .map-context-bar, .map-footer')) panelObserver.observe(element);

function setIndexOpen(open) {
  const moreTools = $('#collapse-tools');
  if (open && portraitPanel.matches && moreTools.getAttribute('aria-expanded') === 'true') moreTools.click();
  indexPanel.hidden = !open;
  world?.pinKeyboard(!open);
  inkMap?.pinKeyboard(!open);
  $('[data-action="index"]').setAttribute('aria-expanded', String(open));
  if (open) measureMapPanels();
  syncInkMotion();
}

function showIndex() {
  setIndexOpen(true);
  $('#index-home').hidden = false;
  $('#issue-detail').hidden = true;
  world?.setMemorial(false);
  promo.updateMotion();
  $('#index-home').scrollTop = 0;
  $('.index-content').scrollTop = 0;
  (portraitPanel.matches ? $('.index-header') : $('#search')).focus({ preventScroll: true });
}

function closePanel(focus = true) {
  setIndexOpen(false);
  world?.setMemorial(false);
  promo.updateMotion();
  if (focus) $('[data-action="index"]').focus({ preventScroll: true });
}

function focusMapOverview() {
  if (!map.classList.contains('is-full-map')) map.scrollIntoView({ block: 'nearest' });
  // A cold switch from the scroll to 3D leaves the map toolbar inert
  // until the renderer submits its first frame. Keep a visible focus target.
  const overview=$('.map-overview');
  (overview.closest('[inert]')?$('#world-status'):overview).focus({preventScroll:true});
}

function goToMap() {
  endPhoto(false);
  if ($('#main').hidden) $('[data-action="return-map"]').click();
  world?.exitModel(false);
  world?.clearInterior();
  clearMapSelection();
  closePanel(false);
  focusMapOverview();
}

function showMapContext(title, description, actions = '', roomId) {
  $('.map-context-bar').hidden = false;
  $('#map-heading').textContent = title;
  $('#map-subheading').textContent = description;
  const roomTool=roomId?`<label class="room-lighting"><span class="visually-hidden">室內互動</span>
    <select id="room-lighting"><option value="" disabled selected>室內互動</option>
      <option value="lesson">案例練習</option>
      ${roomId==='campus'?'<option value="walk">走進教室</option>':''}
      <option value="auto">自動採光</option><option value="open">拉開百葉窗</option>
      <option value="read">拉簾開燈</option><option value="rest">關燈休息</option></select></label>`:'';
  $('#model-controls').innerHTML = actions + roomTool + '<button class="map-button" data-action="reset">返回全景</button>';
  if(roomId)$('#room-lighting').onchange=async e=>{
    const menu=e.target,action=menu.value;
    menu.value='';
    if(action==='walk'){resetMap();beginWalk('classroom');return;}
    if(action!=='lesson'){world?.setRoomLighting(action);return;}
    if(menu.hasAttribute('aria-busy'))return;
    menu.setAttribute('aria-busy','true');
    try{
      const {studyRoom}=await import('./field-activities.js');
      if(menu.isConnected)studyRoom(map,roomId,english);
    }catch{announce(t('教材載入失敗，請再試一次。'));}
    finally{menu.removeAttribute('aria-busy');}
  };
  syncActivity();
  measureMapPanels();
  if (document.activeElement === $('.map-overview')) {
    $('#model-controls button:not([hidden]):not(:disabled)').focus({ preventScroll: true });
  }
}

function persistProgress() {
  storeLocal(progressKey, { visited: [...visited], saved: [...saved], night });
}

function issueContent(id) {
  return mapStyle === 'ink' && id === 'soochow' ? chapterIntroduction : content[id];
}

// Keep Chinese search terms alongside their English equivalents. Translate each
// authored field separately so a paragraph can be searched by any of its words.
const issueSearchTerms = new Map();
function issueMatches(item, chapters, query) {
  if (!query) return true;
  const key = (chapters ? 'ink:' : 'map:') + item.id;
  if (!issueSearchTerms.has(key)) {
    const data = issueContent(item.id);
    const fields = [item.name, topicName(item, true), item.category, item.summary,
      data.keywords, data.nodes, eventArchive[item.id], historicalNews[item.id]?.slice(0, 5)]
      .flat(Infinity).filter(value => typeof value === 'string');
    const terms = english ? [...fields, ...fields.map(value => t(value))] : fields;
    issueSearchTerms.set(key, terms.join(' ').toLowerCase());
  }
  return issueSearchTerms.get(key).includes(query);
}

function renderList() {
  const chapters = mapStyle === 'ink';
  const query = $('#search').value.trim().toLowerCase();
  const list = islands.filter(item => {
    return (filter === 'all' || (eligibleForProgress(item.id) && (filter === 'saved' ? saved.has(item.id) : !visited.has(item.id)))) &&
      issueMatches(item, chapters, query);
  });
  const count = `${list.length} ${chapters ? '項' : '座島嶼'}`;
  if ($('#island-count').textContent !== count) $('#island-count').textContent = count;
  $('#issue-list').innerHTML = list.map(island => `<button type="button" class="issue-row ${island.id === 'soochow' ? 'hub-row' : ''} ${selected === island.id ? 'selected' : ''}" data-island="${island.id}">
    <span class="island-swatch" style="--swatch:${island.color}" aria-hidden="true">${island.symbol}</span>
    <span class="row-info"><strong>${topicName(island, chapters)}</strong><small>${chapters && island.id === 'soochow' ? '學程導讀' : island.category}</small></span>
    <span class="row-arrow">${icon(visited.has(island.id) ? 'check' : 'chevron', 17)}</span>${visited.has(island.id) ? '<span class="visually-hidden">已探索</span>' : ''}
  </button>`).join('') || `<p class="empty">找不到符合條件的${chapters ? '篇章' : '島嶼'}。</p>`;
  $('#progress-count').textContent = `${visited.size} / ${regularIslands.length}`;
  $('#progress-bar').value = visited.size;
  $('[data-action="undo-progress"]').hidden = !undoVisits;
}

function currentHash(hash) {
  history.replaceState(null, '', hash || location.pathname + location.search);
}

function focusDetail() {
  function focusHeading() {
    if (!indexPanel.hidden && !$('#issue-detail').hidden) $('#issue-title')?.focus();
  }
  if (mapStyle === 'ink') focusHeading();
  else requestAnimationFrame(focusHeading);
}

function openIsland(id, { guided = false, focus = true, revisit = false } = {}) {
  const island = islandById.get(id);
  if (!island) return;
  if (!$('#text-view').hidden) {
    currentHash(`#text-${id}`);
    focusText(id);
    return;
  }
  endPhoto(false);
  sceneIntent++;
  if (modelId && id !== modelId) {
    world?.exitModel(false);
    modelId = null;
  }
  if (!modelId) renderModelBar();
  if (!guided) tourIndex = -1;
  nodeIndex = undefined;
  selected = id;
  memorialReading = false;
  if (eligibleForProgress(id)) {
    visited.add(id);
    persistProgress();
  }
  currentHash(`#${id}`);
  renderList();
  renderDetail(revisit);
  if (mapStyle === 'ink') focusInk(id, true);
  else if (!modelId && world) {
    world.setMemorial(id === memorialId);
    world.focus(id, readingFrame());
  }
  syncInkMotion();
  promo.updateMotion();
  if (focus) focusDetail();
}

function detailNode(node) {
  return `<div class="reading-note">${node[4] ? `<p class="detail-meta">${escapeHtml(node[4])}</p>` : ''}<p>${escapeHtml(node[2])}</p>
    ${archiveDetails(node[0] === '事件檔案' ? eventArchive[selected] : null, node[3], { topic: selected })}${nodeNotes(node[5], false, mapStyle === 'ink')}</div>`;
}

function readingFrame() {
  if (indexPanel.hidden) return null;
  const panel = indexPanel.getBoundingClientRect();
  const map = (mapStyle === 'ink' ? inkView : $('#viewport')).getBoundingClientRect();
  if (panel.right <= map.left || panel.left >= map.right || panel.top >= map.bottom || panel.bottom <= map.top) return null;
  const side = panel.width < map.width * .78 && panel.left > map.left;
  const top = Math.min(map.height * .46, Number.parseFloat($('#map').style.getPropertyValue('--panel-top')) || 0);
  return side ? { right: Math.min(map.width * .52, map.right - panel.left) }
    : { top, bottom: Math.min(map.height * .50, map.bottom - panel.top) };
}

function renderDetail(revisit=false) {
  const island = islandById.get(selected);
  if (!island) return;
  const chapters = mapStyle === 'ink';
  const data = issueContent(island.id);
  const activeNode = data.nodes[nodeIndex];
  const observation=cityObservations[island.id];
  const [buildingName, buildingSource, features] = landmarks[island.id];
  const guided = tourIndex >= 0;
  const memorial = island.id === memorialId;
  const introOnly = memorial && !memorialReading;
  const tourProgress = tourIndex === 0 ? (chapters ? '學程導讀' : '出發點') : `第 ${tourIndex} / ${activeTour.length - 1} ${chapters ? '篇' : '站'}`;
  const next = chapters ? '前往下一篇' : '前往下一站';
  const saveLabel = chapters ? '收藏篇章' : '收藏島嶼';
  const description = [guided ? 'tour-progress' : '', memorial ? 'notice-' + memorialId : ''].filter(Boolean).join(' ');
  $('#index-home').hidden = true;
  setIndexOpen(true);
  const region = $('#issue-detail');
  region.scrollTop = 0;
  region.hidden = false;
  region.innerHTML = `
    <div class="detail-top"><button class="plain" data-action="${activeNode ? 'back-node' : 'index'}">${icon('chevron', 15)} ${activeNode
      ? (chapters ? '回到篇章' : '回到島嶼') : (chapters ? '篇章索引' : '議題索引')}</button>
    <button class="icon-button" data-action="close-detail" aria-label="關閉議題">${icon('close', 18)}</button></div>
    <div class="detail-scroll">
      ${guided ? `<p id="tour-progress" class="detail-meta">${activeTour !== tour ? '課堂路線' : chapters ? '十一篇導覽' : '十一島導覽'}　${tourProgress}</p>` : ''}
      <span class="island-swatch detail-swatch" style="--swatch:${island.color}" aria-hidden="true">${island.symbol}</span>
      <p class="detail-meta">${escapeHtml(chapters && island.id === 'soochow' ? '學程導讀' : island.category)}</p>
      <h2 id="issue-title" tabindex="-1"${description ? ` aria-describedby="${description}"` : ''}>${escapeHtml(activeNode?.[1] ?? topicName(island, chapters))}</h2>
      ${memorial ? contentNotice(memorialId, introOnly && !guided ? '<button class="plain" type="button" data-action="close-detail">略過本展</button>' : '') : ''}
      ${introOnly
        ? `<p class="profile-note">${escapeHtml(chapters ? memorialChapterSetting : memorialSetting)}</p><button type="button" class="button primary" data-action="read-memorial">閱讀展覽</button>`
        : activeNode ? detailNode(activeNode) : `<p class="detail-lead">${escapeHtml(data.lead)}</p>${updatedNote(data.updated)}
        <div data-study-panel></div>
        <p class="profile-note">建築原型　${externalLink([buildingName, buildingSource], 'source-link')}<br>${escapeHtml(features)}</p>
        ${memorial ? memorialCredits(data.scope, false, chapters) : ''}
        <div class="detail-actions">
          ${island.id==='soochow' && !modelId ? '<button type="button" class="button secondary" data-action="field-trip" aria-controls="field-trip-tray">'+badge('gate')+'從校門出發</button>':''}
          ${memorial
            ? '<button type="button" class="button secondary" data-action="memorial-profile">檔案閱覽館 · 雷震</button>'
            : `<button class="button primary" data-action="${modelId ? 'replay' : 'model'}">${badge('stack')}${modelId ? '重新展開' : chapters ? '以 3D 查看模型' : '展開島嶼模型'}</button>
              <button class="icon-button ${saved.has(island.id) ? 'is-saved' : ''}" data-action="save" aria-pressed="${saved.has(island.id)}" aria-label="${saveLabel}" title="${saveLabel}">${icon('bookmark', 17)}</button>`}
          <button class="icon-button" data-action="share" aria-label="複製分享網址" title="複製分享網址">${icon('share', 17)}</button>
        </div>
        ${observation?`<section class="field-stop">
          <h3>${escapeHtml(t(observation.title))}</h3><p>${escapeHtml(t(observation.text))}</p>
          <button type="button" class="button secondary" data-action="observe" data-site="${island.id}">${icon('focus',17)}${chapters?'以 3D 看現場':'看街道設計'}</button>
          <button type="button" class="button secondary" data-action="field-trip" data-site="${island.id}" aria-controls="field-trip-tray">${badge('camera')}街景近拍</button>
        </section>`:''}
        ${weeklyIssueArticle(island.id)}
        ${newsArticle(island.id)}
        <div class="node-list">${data.nodes.map((node, index) => `<button type="button" data-node="${index}" class="node-row"><span><small>${escapeHtml(node[0])}${node[0] === '事件檔案' ? ' · 時間線' : ''}</small><strong>${escapeHtml(node[1])}</strong></span>${icon('chevron', 16)}</button>`).join('')}</div>
        <div class="related">${island.id === 'soochow' ? externalLink(officialProgram, 'source-link') : relatedLinks(island.id)}</div>`}
    </div>
    ${guided ? `<div class="tour-actions"><button class="button secondary" data-action="tour-prev" ${tourIndex === 0 ? 'disabled' : ''}>${chapters ? '上一篇' : '上一站'}</button><button class="button primary" data-action="tour-next">${tourIndex === activeTour.length - 1 ? '結束導覽' : introOnly ? '略過本展，' + next : next} ${icon('arrow', 16)}</button></div>` : ''}
  `;
  const panel=$('[data-study-panel]',region);
  if(panel){
    const materials=island.id==='soochow'
      ?import('./program-study.js').then(m=>m.programStudy({english,chapters}))
      :import('./rights-reading.js').then(m=>m.caseReading(island.id,{english}));
    void materials.then(html=>{
      if(!panel.isConnected)return;
      panel.innerHTML=html+(island.id==='labor'?shiftEntry(english):'');
      if(revisit){
        const entry=$('.case-entry',panel);
        if(entry){entry.open=true;$('summary',entry).focus();}
      }
    }).catch(()=>{
      panel.innerHTML=externalLink([english?'Read the text version':'閱讀純文字版',
        '/text.html'+(english?'?lang=en':'')+'#text-'+island.id],'source-link');
    });
  }
  if (!activeNode && !memorial) void weeklyNews.refresh();
}

function relatedLinks(id) {
  const related = links.filter(([a, b]) => a === id || b === id).slice(0, 3);
  const chapters = mapStyle === 'ink';
  return `<h3>${chapters ? '相關篇章' : '沿著橋探索'}</h3>${related.map(([a, b, label]) => {
    const other = islandById.get(a === id ? b : a);
    return `<button class="related-link" data-island="${other.id}"><strong>${topicName(other, chapters)}</strong><small>${escapeHtml(label)}</small></button>`;
  }).join('')}`;
}

function openNode(index) {
  if (!selected || !issueContent(selected).nodes[index]) return;
  nodeIndex = index;
  renderDetail();
  focusDetail();
}

function backToIsland() {
  const node = nodeIndex;
  nodeIndex = undefined;
  renderDetail();
  const target = $(`#issue-detail [data-node="${node}"]`);
  if (target) target.focus();
  else focusDetail();
}

function clearMapSelection() {
  sceneIntent++;
  const detailsOpen = !indexPanel.hidden && !$('#issue-detail').hidden;
  if (detailsOpen) closePanel($('#issue-detail').contains(document.activeElement));
  const modelControlsFocused = $('#model-controls').contains(document.activeElement);
  modelId = null;
  if (orbiting) {
    orbiting = false;
    world?.orbit(false);
    syncActivity();
  }
  selected = null;
  nodeIndex = undefined;
  tourIndex = -1;
  $('#index-home').hidden = false;
  $('#issue-detail').hidden = true;
  currentHash('');
  renderList();
  renderModelBar();
  syncInkMotion();
  if (modelControlsFocused) $('[data-action="reset"]').focus({ preventScroll: true });
}

function resetMap() {
  if (mapStyle === 'ink') inkMap?.reset();
  else world?.reset();
  clearMapSelection();
}

function openModel(id = selected, focus = true) {
  if (!id || !islandById.has(id)) return;
  if (id === memorialId) {
    openIsland(id, { guided: id === selected && tourIndex >= 0, focus });
    return;
  }
  if (mapStyle === 'ink') selectMapStyle('3d');
  sceneIntent++;
  world?.setMemorial(false);
  if (id !== selected) {
    tourIndex = -1;
    selected = id;
    visited.add(id);
    persistProgress();
  }
  nodeIndex = undefined;
  modelId = id;
  currentHash(`#model-${id}`);
  renderDetail();
  renderModelBar();
  world?.enterModel(id, content[id].nodes, readingFrame());
  if (focus) $('#model-picker').focus({ preventScroll: true });
}

function renderModelBar() {
  promo.setDetailView(inRoom || Boolean(modelId));
  if (!modelId) {
    $('.map-context-bar').hidden = true;
    $('#model-controls').replaceChildren();
    measureMapPanels();
    return;
  }
  const currentPicker = $('#model-picker');
  if (currentPicker) {
    currentPicker.value = modelId;
    $('#map-subheading').textContent = islandById.get(modelId).name;
    measureMapPanels();
    return;
  }
  showMapContext('單島模型', islandById.get(modelId).name,
    `<label><span class="visually-hidden">切換島嶼模型</span><select id="model-picker">${regularIslands.map(island => `<option value="${island.id}" ${island.id === modelId ? 'selected' : ''}>${island.name}</option>`).join('')}</select></label>
    <button class="map-button" data-action="orbit" aria-pressed="false">環繞</button>`);
  $('#model-picker').addEventListener('change', event => openModel(event.target.value, false));
}

function startTour(stops) {
  if ($('#dialog').open) $('#dialog').close();
  goToMap();
  activeTour = stops;
  tourIndex = -1;
  moveTour(1);
}

function editLesson(shared) {
  lessonEditor({ dialog: showDialog, ink: mapStyle === 'ink', copy, start: startTour, shared });
}

function moveTour(direction) {
  const index = tourIndex + direction;
  if (index >= activeTour.length) {
    resetMap();
    const tourEntry = map.classList.contains('is-full-map') ? map : $('.intro');
    $('[data-action="tour"]', tourEntry).focus({ preventScroll: true });
    return;
  }
  tourIndex = Math.max(0, index);
  openIsland(activeTour[tourIndex], { guided: true });
}

export function showDialog(title, body, literalTitle = false) {
  const dialog = $('#dialog');
  pausePortraitAudio(dialog);
  const heading = $('#dialog-title');
  heading.translate = !literalTitle;
  heading.textContent = literalTitle ? title : t(title);
  $('#dialog-announcement').textContent = '';
  $('#dialog-body').innerHTML = body;
  if (!dialog.open) {
    dialogFocus = document.activeElement;
    dialog.showModal();
  }
  dialog.scrollTop = 0;
  $('#dialog-title').focus({ preventScroll: true });
  syncInkMotion();
  promo.updateMotion();
}

function openObservatory(region,key){
  const walking=!$('#walk-tray').hidden;
  showDialog(mapStyle==='ink'?'萬國人權館':'世界人權觀測島',
    '<div id="exhibition" role="region" aria-labelledby="dialog-title"><p role="status">'+
    (english?'Loading exhibitions…':'展覽載入中…')+'</p></div>');
  const root=$('#exhibition');
  void import('./observatory-ui.js').then(({openGlobe})=>openGlobe(root,{
    english,region,key,walking,reduceMotion,enter(story){
      if(walking){
        void world?.exhibit(story.id,false);
        $('#viewport canvas')?.focus({preventScroll:true});
      }else{
        goToMap();
        with3D(scene=>{
          showMapContext(t('世界人權觀測島'),story.name+' · '+story.title,
            '<button class="map-button" data-action="observatory">'+badge('globe')+t('轉動地球儀')+'</button>'+
            '<button class="map-button" data-action="visit-observatory">'+badge('walk')+t('登島漫遊')+'</button>');
          void scene.exhibit(story.id).then(shown=>{
            if(!shown)announce(english?'Exhibition unavailable. Try again.':'展景暫時無法載入，請再試一次。');
          });
        });
      }
    }
  })).catch(()=>{
    if(root.isConnected)root.innerHTML='<a class="source-link" href="/text.html'+(english?'?lang=en':'')+
      '#text-observatory">'+(english?'Open the text exhibitions':'開啟純文字展覽')+'</a>';
  });
}

function openPlace(id, floor = null) {
  if(id==='observatory'){openObservatory();return;}
  if (id === 'magician') { goToMagician(); return; }
  const place = placesById.get(id);
  const vista = rangeViews[id];
  if (!place && !vista && id !== 'promo') return;
  if (id === 'plaza') { community.plaza(); return; }
  const walking = !$('#walk-tray').hidden;
  if (selected && !walking) {
    world?.exitModel(false);
    clearMapSelection();
  }
  const visit = walking
    ? `<button class="button primary" data-action="close-dialog">返回漫遊</button>
       <button class="button secondary" data-look="${id}">在地圖上查看</button>`
    : `<button class="button primary" data-look="${id}">${mapStyle === 'ink' ? '以 3D 查看設施' : '去現場看看'}</button>`;
  if (vista) {
    const description = sceneDescriptions.find(scene => scene.id === id);
    const guests = walking ? [] : [...residentsById.values()].filter(person=>{
      const trip=world?.social?.(person.id);
      return trip?.arrived && trip.excursion===id;
    });
    showDialog(vista.name, `<p class="detail-meta">${vista.caption}</p><p>${escapeHtml(description.text)}</p>
      <div class="action-row">
        ${pin(id)}${visit}
        ${id==='shamao' || id==='tashan' ? `<button class="button secondary" data-action="scenic-ride" data-site="${id}">${id==='shamao'?'搭乘烏來纜車':'搭乘阿里山林鐵'}</button>` : ''}
        <button class="button secondary" data-action="scenic-photo" data-site="${id}">從這裡取景</button>
      </div>
      ${guests.length?`<div class="action-row"><strong>${english?'Visiting now':'正在觀光的居民'}</strong>
        ${guests.map(p=>`<button type="button" class="button secondary" data-community="person" data-value="${p.id}"><bdi translate="no">${escapeHtml(community.residentName(p))}</bdi></button>`).join('')}
      </div>`:''}`);
    return;
  }
  if (id === 'promo') {
    showDialog('宣傳看板', `${facilityLearning(id, false, mapStyle === 'ink')}<div class="action-row">
      <button class="button primary" data-action="promo">前往宣傳看板</button>
      <button class="button secondary" data-action="promo-watch"${promo.hasVideo ? '' : ' hidden'}>放大看影片</button></div>`);
    return;
  }
  const ref = facilityReferences[id] ?? (place.source ? [place.name, place.source, place.intro] : null);
  const overview = id === 'naha-airport' ? harborOverview : '';
  const villageHome = place.model === 'village-home';
  const note=venueNote(id,world?.venueTime ?? Date.now(),english);
  showDialog(place.name, `${villageHome ? villageHomeSummary(place, ref, english) : `<p class="detail-meta">${place.type}</p><p>${place.intro}</p>`}
    ${walking?'':sportsActions(id,english)}
    ${note?`<p class="profile-note">${escapeHtml(note)}</p>`:''}
    ${overview ? `<p class="profile-note">${escapeHtml(overview)}</p>` : ''}${facilityLearning(id, false, mapStyle === 'ink')}
    ${community.servicePanel(id)}${id === 'airport' || id === 'naha-airport' ? community.travelPanel() : ''}
    ${id === 'souvenir-shop' ? `<dl class="facts">${Object.values(souvenirs).map(item => `<div><dt>${escapeHtml(item.name)}</dt><dd>${item.price} 島幣</dd></div>`).join('')}</dl>` : ''}
    ${ref && !villageHome ? `<p class="profile-note">場景原型　${externalLink(ref, 'source-link')}<br>${escapeHtml(ref[2])}</p>` : ''}
    <div class="action-row">${pin(id)}${visit}
    ${id === 'lookout' ? '<button class="button secondary" data-action="scenic-photo" data-site="lookout">從這裡取景</button>' : ''}
    ${id === 'yanbaru' ? '<button class="button secondary" data-action="yanbaru-photo">從觀景台眺望</button>' : ''}
    ${['hospital','school','wheel'].includes(id) ? '<button class="button secondary" data-action="west-bay">B1 西岸生活線</button>' : ''}
    ${place.island === 'okinawa' ? '<button class="button secondary" data-action="village">前往紅瓦村</button>' : ''}
    ${id === 'shureimon' ? '<button class="button secondary" data-action="magician">觀看黑魔導士</button>' : ''}
    ${place.island === 'red-tile-village' ? '<button class="button secondary" data-action="village-region">查看潮港一帶</button>' : ''}
    ${community.shopButton(id)}
    ${place.interior ? `<button class="button secondary" data-interior="${id}">${badge('room')}${mapStyle === 'ink' ? '以 3D 觀看室內' : '觀看室內'}</button>` : ''}
</div>`);
  offerReading($('#dialog-body'),id,english);
}

function goToMagician() {
  if ($('#dialog').open) $('#dialog').close();
  goToMap();
  with3D(scene => scene.focusMagician());
  showMapContext('黑魔導士雕像', '潮港海外島');
}

let textRequest=0;
async function showText(id = null) {
  const request=++textRequest;
  if (document.fullscreenElement === map) void document.exitFullscreen();
  else setFullMap(false, false);
  world?.setMemorial(false);
  const view = $('#text-view');
  $('#main').hidden = true;
  view.hidden = false;
  if (!view.childElementCount) {
    syncMapVisibility();
    let textArticle;
    try { ({textArticle}=await import('./text-content.js')); }
    catch {
      if(!view.hidden && request===textRequest)location.assign('/text.html'+(english?'?lang=en':'')+(id?'#text-'+encodeURIComponent(id):''));
      return;
    }
    if(view.hidden || request!==textRequest)return;
    view.innerHTML = `
      <div class="text-header"><div><p class="kicker"><span></span>純文字探索</p><h1 id="text-title" tabindex="-1">東吳人權島</h1></div><button class="button secondary" data-action="return-map">回到地圖</button></div>
      <div class="text-actions"><button class="button secondary" data-action="copy-text">複製全文</button><a href="/text.html${english ? '?lang=en' : ''}">靜態文字版</a></div>
      <article id="text-content">${textArticle(english)}</article>`;
    addTextSelection($('#text-content'));
  }
  void import('./observatory-reading.js').then(m=>m.refreshExhibits(english));
  void weeklyNews.refresh();
  $('#skip-main').href = '#text-title';
  $('#skip-index').hidden = true;
  $('#skip-text').hidden = true;
  syncMapVisibility();
  syncActivity();
  currentHash(id ? `#text-${id}` : '#text');
  if (id) focusText(id);
  else $('#text-title').focus();
}

function focusText(id) {
  const target = document.getElementById('text-' + id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start' });
}

function returnMap() {
  settings.textMode = false;
  storeLocal(accessSettingsKey, settings);
  const view = $('#text-view');
  pausePortraitAudio(view);
  view.hidden = true;
  $('#main').hidden = false;
  $('#skip-main').href = '#page-title';
  $('#skip-index').hidden = false;
  $('#skip-text').hidden = false;
  currentHash(modelId ? '#model-' + modelId : selected ? '#' + selected : '');
  syncActivity();
  selectMapStyle(mapStyle);
  syncMapVisibility();
  if (mapStyle === '3d') {
    if (selected === memorialId && !indexPanel.hidden && !$('#issue-detail').hidden) world?.focus(memorialId, readingFrame());
    void initWorld();
  }
  ($('#phone-menu') ?? $('[data-action="map"]')).focus();
}

function syncActivity() {
  const reduced = reduceMotion();
  const paused = reduced || activityPaused || mapStyle !== '3d' || !$('#text-view').hidden;
  for (const pauseButton of document.querySelectorAll('[data-action="pause"]')) {
    playbackControl(pauseButton, activityPaused, reduced,
      reduced ? '已減少地圖動態' : activityPaused ? '繼續活動' : '暫停活動');
  }
  for (const button of document.querySelectorAll('[data-action="orbit"]')) {
    button.disabled = paused;
    updatePressed(button, orbiting && !paused);
  }
  world?.pause(paused);
  world?.orbit(orbiting && !paused);
  syncInkMotion();
  promo.updateMotion();
}

function applyAccess() {
  if (applyReadingPreferences(settings)) world?.refreshLabelLayout();
  mapReadingSize.value = settings.size ?? 'normal';
  if (!mapReadingSize.value) mapReadingSize.value = 'normal';
  document.documentElement.toggleAttribute('data-full-motion', settings.reduceMotion === false);
  document.body.classList.toggle('reduce-motion', reduceMotion());
  world?.reduce(reduceMotion());
  if (reduceMotion()) orbiting = false;
  syncActivity();
}

function sceneReading() {
  const location = $('#map-heading').textContent;
  const place = !$('.map-context-bar').hidden && [...placesById.values()].find(p => t(p.name) === location);
  return `<p>可用標題逐處閱讀地標和人物動作。路上相遇的居民有時會彼此點頭，熟人空著手時也會揮手回禮。</p>
    ${sceneParagraphs(place?.island || modelId || selected)}`;
}

function accessDialog() {
  showDialog('無障礙與閱讀設定', `<form class="stack-form" id="access-form">
    <label class="checkbox"><input name="textMode" type="checkbox" ${!$('#text-view').hidden ? 'checked' : ''}> 開啟純文字探索</label>
    <label><span id="motion-label">動態效果</span><select name="motion" aria-labelledby="motion-label">
      <option value="system">依裝置設定</option><option value="reduced">減少動態效果</option><option value="full">完整動態效果</option>
    </select></label>
    <label class="checkbox"><input name="autoMedia" type="checkbox" ${settings.autoMedia !== false ? 'checked' : ''}> 允許宣傳素材自動播放</label>
    <p class="profile-note">減少動態效果會暫停自動運鏡、畫中行人、輪播和影片。可用箭頭切換圖片。</p>
    ${readingPreferenceFields(settings)}
    ${mapStyle === '3d' && $('#text-view').hidden ? `<details class="scene-reading"><summary>場景描述</summary>${sceneReading()}</details>` : ''}
    <p class="profile-note">按 Tab 移動、Enter 使用按鈕、Esc 關閉內容。3D 地圖可用方向鍵旋轉、＋／－縮放；山水長卷可用左右方向鍵展卷。</p>
    <div class="action-row"><button class="button primary" type="submit">套用設定</button><button class="button secondary" data-action="about" type="button">關於本站</button></div>
    </form>`);
  const form = $('#access-form');
  form.elements.motion.value = typeof settings.reduceMotion !== 'boolean' ? 'system' : (settings.reduceMotion ? 'reduced' : 'full');
  form.onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const wasText = !$('#text-view').hidden;
    settings.textMode = form.elements.textMode.checked;
    const motionMode = form.elements.motion.value;
    if (motionMode === 'system') delete settings.reduceMotion;
    else settings.reduceMotion = motionMode === 'reduced';
    settings.autoMedia = form.elements.autoMedia.checked;
    settings.contrast = form.elements.contrast.checked;
    settings.size = form.elements.size.value;
    storeLocal(accessSettingsKey, settings);
    $('#dialog').close();
    applyAccess();
    if (settings.textMode && !wasText) showText(selected);
    if (!settings.textMode && wasText) returnMap();
    announce('閱讀與無障礙設定已更新。');
  };
}

motion.addEventListener('change', () => {
  if (typeof settings.reduceMotion === 'boolean') return;
  applyAccess();
});

async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    announce(message);
    showToast(message);
  } catch {
    showDialog('手動複製', `<textarea class="copy-area" aria-label="可複製內容" readonly>${escapeHtml(text)}</textarea>`);
    $('.copy-area').select();
  }
}

let toastTimer;
export function showToast(message) {
  let toast = $('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    fullscreenElements.push(toast);
    (map.classList.contains('is-full-map') ? map : document.body).append(toast);
  }
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2300);
}

export function handleLocation() {
  const hash = location.hash.slice(1);
  if (hash === 'text' || hash.startsWith('text-')) showText(hash === 'text' ? null : hash.slice(5));
  else if (hash === 'map') returnMap();
  else if (settings.textMode && $('#text-view').hidden) {
    const id = hash.startsWith('model-') ? hash.slice(6) : hash;
    showText(islandById.has(id) ? id : null);
  }
  else if (hash.startsWith('lesson=')) {
    const topics = lessonTopics(hash.slice(7, 260).split(','));
    if (topics.length) editLesson(topics);
  }
  else if (hash.startsWith('model-')) openModel(hash.slice(6), false);
  else if (islandById.has(hash)) openIsland(hash, { focus: false });
}

$('#search').addEventListener('input', renderList);
$('#skip-main').addEventListener('click', event => {
  event.preventDefault();
  $(event.currentTarget.hash)?.focus();
});
$('#skip-index').addEventListener('click', event => {
  event.preventDefault();
  map.scrollIntoView({ block: 'nearest' });
  showIndex();
});
$('#dialog').addEventListener('close', event => {
  if (event.currentTarget.open) return;
  pausePortraitAudio(event.currentTarget);
  if (!map.classList.contains('is-full-map')) restoreFullscreenElements();
  if (document.activeElement === document.body) {
    const fallback = map.classList.contains('is-full-map') ? fullscreenButton : $('[data-action="access"]');
    const target = dialogFocus?.isConnected && dialogFocus.getClientRects().length ? dialogFocus : fallback;
    target.focus({ preventScroll: true });
  }
  syncInkMotion();
  promo.updateMotion();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || $('#dialog').open || event.defaultPrevented) return;
  if (!$('#tool-panel').hidden && $('#tool-dock').contains(event.target)) {
    event.preventDefault();
    $('#collapse-tools').click();
    $('#collapse-tools').focus();
  } else if (!indexPanel.hidden && map.contains(event.target)) {
    event.preventDefault();
    if (!$('#issue-detail').hidden && nodeIndex !== undefined) {
      backToIsland();
    } else closePanel();
  } else if (map.classList.contains('is-full-map') && document.fullscreenElement !== map) {
    setFullMap(false);
  }
});
document.addEventListener('toggle',({target})=>{
  if(target.open&&target.matches('.shift-choice'))void mountShift(target,english);
  if(target.open&&target.matches('.case-entry'))recordStudy({type:'case',id:target.closest('[data-case]').dataset.case});
},true);
document.addEventListener('observatory:read',({detail})=>recordStudy({...detail,type:'world'}));
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if(button.dataset.perspective){
    const lab=button.closest('.lab');
    for(const choice of lab.querySelectorAll('[data-perspective]'))updatePressed(choice,choice===button);
    $('.lab-result',lab).textContent=button.dataset.perspective;
    return;
  }
  if (button.dataset.pin) {
    const id=button.dataset.pin;
    const saved=button.getAttribute('aria-pressed')==='true';
    remember('pins',id);
    const marked=records().pins.includes(id);
    button.setAttribute('aria-pressed',String(marked));
    announce(t(marked===saved?'瀏覽器未能儲存書籤。':marked?'已收進探索手冊。':'已移除書籤。'));
    return;
  }
  if (button.dataset.island) {
    if (button.closest('#dialog')?.open) $('#dialog').close();
    openIsland(button.dataset.island,{revisit:button.hasAttribute('data-revisit')});
  }
  if (button.dataset.node !== undefined) openNode(Number(button.dataset.node));
  if (button.dataset.filter) {
    filter = button.dataset.filter;
    for (const item of document.querySelectorAll('.filter')) updatePressed(item, item === button);
    renderList();
  }
  if (button.dataset.look || button.dataset.interior) {
    endPhoto(false);
    const id = button.dataset.look ?? button.dataset.interior;
    remember('stops',id);
    const place = placesById.get(id);
    const inside = Boolean(button.dataset.interior);
    const service = id === 'tower' || civicServices.includes(id);
    if (mapStyle === 'ink') selectMapStyle('3d');
    $('#dialog').close();
    closePanel(false);
    if (inside && ['housing', 'village-home'].includes(place.model)) return community.openHome(id);
    if (inside || service) {
      const floorNames = id === 'tower' ? ['商店與結帳', '書籍與展覽', '生活選物', '休息區', '觀景層'] : [];
      const floors = inside && place.floors > 1
        ? `<label class="floor-control">樓層 <select id="floor-picker">${Array.from({ length: place.floors }, (_, i) => `<option value="${i}">${i + 1} 樓${floorNames[i] ? ` · ${floorNames[i]}` : ''}</option>`).join('')}</select></label>` : '';
      showMapContext(place.name, inside ? '室內剖面' : '設施現場', floors +
        (service ? `<button class="map-button" data-action="pause"></button>
          <p class="service-hud" translate="no" data-live-service="${id}">${escapeHtml(community.serviceSummary(id))}</p>` : ''),inside?id:null);
      const picker = $('#floor-picker');
      if (picker) picker.onchange = event => world?.focusPlace(id, Number(event.target.value));
      (picker ?? $('#model-controls button:not([hidden]):not(:disabled)')).focus();
    } else {
      renderModelBar();
      $('.map-overview').focus();
    }
    with3D(scene => scene.focusPlace(id, inside ? 0 : null));
  }
  switch (button.dataset.action) {
    case 'map': goToMap(); break;
    case 'field-book':
      import('./field-book.js').then(({openBook})=>openBook({
        // Supply lookups from the loaded map. A second static import in
        // the lazy album would split out the same catalogues on cold load.
        dialog:showDialog,visited,saved,mine:community.claimedByMe(),openObservatory,initialTopic:button.dataset.noteTopic,
        route:lessonTopics(readLocal('scu-atlas-lesson-v1',[])),
        topic:id=>t(topicName(islandById.get(id),mapStyle==='ink')),
        entryFor(id){
          const place=placesById.get(id)??(Object.hasOwn(rangeViews,id)?rangeViews[id]:null);
          return place?{entry:place,kind:'place'}:{entry:figuresById.get(id)??residentsById.get(id),kind:'person'};
        }
      })).catch(()=>announce(t('手冊載入失敗，請再試一次。')));
      break;
    case 'field-trip':
      goToMap();
      with3D(scene=>{
        if(!scene.scenicPhotos)scene.reset(false);
        beginTrip(scene,button,button.dataset.site);
      });
      break;
    case 'observe': {
      const id=button.dataset.site;
      const stop=cityObservations[id];
      if(!stop)break;
      const index=tourIndex;
      goToMap();
      with3D(scene=>{
        showMapContext(t(stop.title),t('街道觀察'),'<button type="button" class="map-button" data-action="return-observation" data-site="'+id+'" data-tour="'+index+'">'+t('回到議題')+'</button>');
        scene.observeStreet(id,stop.local);
      });
      break;
    }
    case 'return-observation': {
      const id=button.dataset.site;
      const index=Number(button.dataset.tour);
      tourIndex=activeTour?.[index]===id?index:-1;
      openIsland(id,{guided:tourIndex>=0});
      break;
    }
    case 'scenic-ride':
    case 'scenic-photo':
    case 'yanbaru-photo': {
      const site = button.dataset.site ?? 'yanbaru';
      remember('stops',site);
      $('#dialog').close();
      goToMap();
      with3D(scene => {
        // Save the destination, not a frame in the flight from the old focus.
        scene.focusPlace(site, null, null, false);
        const ride = button.dataset.action === 'scenic-ride';
        const shot = ride ? (site === 'shamao' ? 'cable' : 'forest') : site;
        beginPhoto(scene, shot, $('.map-overview'), ride);
      });
      break;
    }
    case 'switch-map-style':
      chooseMapStyle(mapStyle === 'ink' ? '3d' : 'ink');
      focusMapOverview();
      break;
    case 'return-3d':
      chooseMapStyle('3d');
      focusMapOverview();
      break;
    case 'full-map': void toggleFullMap(); break;
    case 'people': community.directory(); break;
    case 'observatory': openObservatory();break;
    case 'visit-observatory': resetMap();beginWalk('observatory',$('#explore-world'));break;
    case 'plaza': community.plaza(false,button.dataset.discuss); break;
    case 'claims-manage': void promo.openManagement('claims'); break;
    case 'plaza-manage': void promo.openManagement('plaza'); break;
    case 'promo': promo.goToScreen(); break;
    case 'promo-watch': promo.watch(); break;
    case 'promo-question': openPlace('promo'); break;
    case 'promo-manage': void promo.openManagement(); break;
    case 'weather': community.weather(); break;
    case 'network': community.transport('network'); break;
    case 'west-bay': community.transport('west-bay'); break;
    case 'west-roof': community.viewWestBay(button.dataset.open !== 'true'); break;
    case 'rail': community.transport('rail'); break;
    case 'map-access':
    case 'access': accessDialog(); break;
    case 'describe-scenes': showDialog('地圖上的人物與動作', sceneReading()); break;
    case 'magician': goToMagician(); break;
    case 'village':
    case 'village-region': {
      if ($('#dialog').open) $('#dialog').close();
      goToMap();
      const region = button.dataset.action === 'village-region';
      with3D(scene => scene.focusVillage(region));
      showMapContext(region ? '潮港一帶' : '紅瓦村島', '竹富島古村風貌');
      break;
    }
    case 'index':
      if (button.classList.contains('index-jump') && !indexPanel.hidden && !$('#index-home').hidden) closePanel();
      else showIndex();
      break;
    case 'pause': activityPaused = !activityPaused; syncActivity(); break;
    case 'ink-pause': inkPaused = !inkPaused; syncInkMotion(); break;
    case 'ink-left': inkMap?.pan(-1, !reduceMotion()); break;
    case 'ink-right': inkMap?.pan(1, !reduceMotion()); break;
    case 'labels': labelsOn = !labelsOn; world?.labels(labelsOn); updatePressed(button, labelsOn); break;
    case 'zoom-in': world?.zoom(1.24); break;
    case 'zoom-out': world?.zoom(1 / 1.24); break;
    case 'reset': resetMap(); break;
    case 'night': community.manualNight(); setNight(!night); persistProgress(); break;
    case 'sound': applySound(!audioMuted); break;
    case 'orbit': {
      orbiting = !orbiting;
      syncActivity();
      break;
    }
    case 'clear-progress': undoVisits = [...visited]; visited.clear(); persistProgress(); renderList(); announce('已清除足跡，可復原。'); break;
    case 'undo-progress': for (const id of undoVisits ?? []) visited.add(id); undoVisits = null; persistProgress(); renderList(); $('[data-action="clear-progress"]').focus(); announce('已復原足跡。'); break;
    case 'close-dialog': $('#dialog').close(); break;
    case 'close-detail': closePanel(); break;
    case 'back-node': backToIsland(); break;
    case 'model': openModel(); break;
    case 'read-memorial':
      memorialReading = true;
      renderDetail();
      focusDetail();
      break;
    case 'timeline-profile': community.person(figuresById.get(button.dataset.figure)); break;
    case 'memorial-profile': community.person(figuresById.get('figure-27')); break;
    case 'replay': world?.replay(); announce('已重新展開議題節點。'); break;
    case 'save': {
      if (!eligibleForProgress(selected)) break;
      if (saved.has(selected)) saved.delete(selected); else saved.add(selected);
      persistProgress(); renderList();
      button.classList.toggle('is-saved', saved.has(selected));
      updatePressed(button, saved.has(selected));
      announce(saved.has(selected) ? '已加入收藏。' : '已取消收藏。');
      break;
    }
    case 'share': {
      const link = new URL(location.href);
      if (english) link.searchParams.set('lang', 'en');
      void copy(link.href, '分享網址已複製');
      break;
    }
    case 'lesson': editLesson(); break;
    case 'tour': startTour(tour); break;
    case 'tour-prev': moveTour(-1); break;
    case 'tour-next': moveTour(1); break;
    case 'text': showText(); break;
    case 'copy-text': void copy(readableText($('#text-content')), '全文已複製'); break;
    case 'return-map': returnMap(); break;
    case 'about': showDialog('關於東吳人權島', `<p>這座群島是自主製作的人權教育網站。從學程主島出發，可以走訪十一座議題島。橋梁表示可以一起討論的問題，地標經過微縮與重新設計。</p><p>可用鍵盤、議題索引或純文字頁探索。事件檔案附日期、地區及資料來源，生活情境為教學練習。</p><p>${externalLink(officialProgram, 'source-link')}　${externalLink(['3D 素材來源', '/art/character-attribution.html' + (english ? '?lang=en' : '')], 'source-link')}</p>`); break;
  }
});
window.addEventListener('hashchange', handleLocation);
renderList();
handleLocation();
if ($('#text-view').hidden) selectMapStyle(mapStyle);

community.start();
promo.start();

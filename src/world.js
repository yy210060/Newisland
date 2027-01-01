import {railDetail} from './rail-art.js';
import {watchProp} from './model-levels.js';
import {propDetail} from './prop-detail.js';
import {raceDay} from './ekiden-clock.js';
import {observatory} from './observatory-site.js';
import {pavingQueue} from './paving-queue.js';
import {staticBatches} from './static-batches.js';
import {approach} from './approach.js';
import {setupContextActions} from './context-actions.js';
import './context-actions.css';
import {programQueue} from './prelink.js';
import {reserveNightLamps} from './stable-lights.js';
import {printPhoto} from './photo-print.js';
import {createFlight} from './flight-controls.js';
import {mapGestures} from './map-gestures.js';
import {mobileDistricts} from './mobile-districts.js';
import {viewAssets} from './view-assets.js';
import {clearSight,turnRoom} from './clear-sight.js';
import {scenicViews} from './scenic-views.js';
import {northHill} from './north-hill-site.js';
import {liftPosition} from './north-hill.js';
import {scenes as showcaseScenes} from './showcase-camera.js';
import {createShowcase} from './showcase-player.js';
import {photoSession} from './photo-session.js';
import { t, english } from './language.js';
import { photoLens } from './photo-lens.js';
import { exposure } from './photo-light.js';
import {localCastLoader} from './cast-loader.js';
import { trainCabin } from './train-cabin.js';
import { civicLiftControls } from './skywalk.js';
import { entranceSensors } from './sliding-doors.js';
import { levelFor } from './terraces.js';
import { makeScooterBridge } from './scooter-bridge.js';
import { cityLife } from './city-life.js';
import { createBreeze } from './breeze.js';
import { createCoastalLife } from './coastal-life.js';
import { cloudSea } from './cloud-sea.js';
import { forestService } from './ridge-rides.js';
import { ridgeLight } from './ridge-light.js';
import { makeOffshoreTraffic } from './offshore.js';
import { makeMarineScenery } from './marine-scenery.js';
import { focusArtLight, setArtLight } from './art-light.js';
import { makeWindFlags } from './wind-flags.js';
import { makeStreetLights } from './street-lights.js';
import { atmosphere, applySunlight } from './atmosphere.js';
import { ambulanceBay } from './ambulance.js';
import {reserveTraffic} from './reserve-traffic.js';
import {roomContinuity} from './room-continuity.js';
import { alignShadow, shadowDue } from './shadow-frame.js';
import { skyState } from './sky-clock.js';
import { activeTrip } from './travel-schedule.js';
import { residents, originalResidents } from './citizens.js';
import * as THREE from 'three';
import { loadCloseModel, mountSceneModel } from './close-models.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { applyStreetSurface, showPavementDetails, loadMaterialTiles } from './streets.js';
import { createOcean, createSky, seaLevel } from './ocean.js';
import { addShallows, coastOutline, elevation, makeTerrain, renderedSurface, setInteriorGroundOpening } from './terrain.js';
import { interiorFloorSize } from './interior-art.js';
import { dailyIslands, dailyLinks, groundById, inset, mainMapIslands, okinawa, overseasIslands, village, ranges, islandById } from './islands.js';
import { memorialId } from './memorial.js';
import { satellitesByIsland } from './satellite-buildings.js';
import { districtDetail, makeLandmarks, makeInterior, makeSatelliteBuilding } from './models.js';
import { buildingAccess, places, placesById } from './places.js';
import { createPromoScreen, promoDisplay, promoIsland } from './promo-screen.js';
import { createPlazaBoard } from './plaza-board.js';
import { makeMapAudio } from './map-audio.js';
import { createTransit } from './transport.js';
import {cottageOutline} from './cat-cottage.js';
import {createCampusGarden} from './campus-garden.js';
import { gardenCat } from './pet-home.js';
import { gardenDisplay } from './cat-routine.js';
import { createWalkers } from './walkers.js';
import { createWeather } from './weather-effects.js';
import { createWeatherLight } from './weather-light.js';
import { handsetQuery, mobilePacing, overviewRatio, qualityName, renderBudget, resolution, frameDeadline, unfoldExhibits } from './render-quality.js';
import { createSeasonalEvents } from './seasonal-events.js';
import { updateLandSeason } from './land-seasons.js';
import { wetWeather } from './weather.js';
import { bridgePath, makeBridges } from './bridges.js';
import { bridgeDesigns } from './bridge-references.js';
import { groundHeight } from './okinawa.js';
import { duckStops } from './plaza-ferry.js';
import { icon } from './icons.js';
import { setNightLights, windowSchedule } from './night-lighting.js';
import { makeIslandLabelLayout } from './map-labels.js';
import { islandMark, placeMark } from './signage.js';
import { landmarkLots } from './architecture.js';
import { mountainRidges } from './mountains.js';
import { towerCenter, towerShaftBottom, towerTop } from './tower-layout.js';
import { atlasDirection, mapApproach, clearCameraDepth, interiorZoom, legacyMapSize, mapOffset, mapTarget, fixedOutlineFrame, overviewHalfSize } from './map-view.js';
import { airportSeatPlot, plazaScreenPlot } from './streetscape-plan.js';

const overviewZoomStart = 2.1;
// Keep the lower edge of each name above the new roofs, tree crowns and hoops.
const recreationPins = { lookout: 4.54, garden: 5.35, park: 5.65, court: 4.86 };

export async function createWorld(root, islands, { onBuildStage, terrain:terrainJob, contacts, streets, nearbyActions, onSelect, onPlace, onNode, onPerson, onTransport, onBridge, onZoom, onFirstFrame, onDaylight, onOverview, onReset, onHomeActivity, onVisitSuite, onInterior, onAudioError, reduced = false, quality = 'standard' } = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: 'high-performance' });
  const smallViewport = matchMedia('(max-width: 650px), (max-height: 600px)');
  const handset = matchMedia(handsetQuery);
  const pacing = mobilePacing();
  quality = qualityName(quality);
  let budget = renderBudget(quality, smallViewport.matches);
  let area = 1, nextFrame = 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label', t('三維群島地圖'));
  renderer.domElement.setAttribute('aria-describedby', 'map-keyboard-help');
  root.append(renderer.domElement);
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'map-labels';
  root.append(labelRenderer.domElement);
  const visiblePins = new Set();
  let pinTabs = true;
  const pinVisibility = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      const visible = target.parentNode === labelRenderer.domElement && intersectionRatio >= .98;
      if (visible) visiblePins.add(target);
      else visiblePins.delete(target);
      target.tabIndex = pinTabs && visible ? 0 : -1;
    }
  }, { root, threshold: .98 });
  function pinLabel(button) {
    button.tabIndex = -1;
    pinVisibility.observe(button);
    return new CSS2DObject(button);
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#154356');
  scene.fog = new THREE.Fog(0xb7e0ec, 150, 600);
  const camera = new THREE.OrthographicCamera(-70, 70, 70, -70, .1, 950);
  const compass = document.querySelector('#north-up svg');
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !reduced;
  controls.dampingFactor = .12;
  controls.enablePan = true;
  controls.minPolarAngle = .12;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(58);
  controls.screenSpacePanning = false;
  controls.minZoom = .74;
  controls.maxZoom = 4.8;
  controls.autoRotateSpeed = .25;
  controls.target.set(0, 0, 0);
  const hemisphere = new THREE.HemisphereLight('#fff4d7', '#749e9c', 1.55);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight('#ffdeb2', 2.85);
  sun.position.set(-76, 83, 55);
  scene.add(sun, sun.target);
  sun.shadow.mapSize.setScalar(budget.shadow || 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 45, far: 205 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .031;
  sun.shadow.bias = -.00012;
  let lastShadow = -Infinity;
  const shadowCenter = new THREE.Vector3(Infinity, 0, 0);

  const ocean = createOcean(), sky = createSky(invalidate);
  scene.add(ocean.mesh, sky.group);
  const prelink=programQueue(renderer,scene,camera);
  const islandGroup = new THREE.Group();
  const labelGroup = new THREE.Group();
  scene.add(islandGroup, labelGroup);
  const markers = new Map();
  let selectedCoast, pointedCoast, walkEntry;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let sceneDirty = true, labelsDirty = true, labelVisible = true, animation = null, paused = false, isReduced = reduced;
  let labelLayoutDue = false, labelLayoutTimer, controllingCamera = false;
  let nightActive = null, shadowDirty = true;
  let photo = null, panorama;
  let weatherNow, followsClock = true, clockMinute = NaN;
  let lifeStates = new Map(), lastObserved = -Infinity;
  let active = null, interior = null, model = null, satellites = null, overview = null, bloomStart = null;
  let memorial = false, westView = false;
  let followed, lastFrame = 0, activitySeconds = 0, primeLife = true, residentClock;
  // A new camera angle or a late model can require a redraw while paused.
  // Keep the shared rail, pedestrians and services at their last visible time.
  let sceneTime, pendingLife, exposureTime;
  function useLife(data, skew) {
    residentClock = { epoch: data.epoch, travelEpoch: data.travelEpoch, skew };
    walkers.setLife(data);
  }
  let lastActivityUpdate = -Infinity;
  const followTarget = new THREE.Vector3(), delta = new THREE.Vector3();
  let baseSize = 72;
  let focusScale = 1;
  let aspect = 1, overviewViewport;
  let reachedOverviewLimit = false;
  let outwardZoom = null;
  const backward = new THREE.Vector3();
  const map = root.parentElement;
  const nearby = nearbyActions && setupContextActions(map, nearbyActions);
  let nearbyHint;
  const banner = map.querySelector('#promo-strip');
  const target = mapTarget;
  const offset = mapOffset;

  const scenery = new THREE.Group();
  const terrain = new THREE.Group();
  terrain.name = 'archipelago-terrain-and-roads';
  const streetEdges = [];
  // Use actual plant locations when baking the island contact maps.
  // Overlap material decoding with the city build, only after WebGL has
  // succeeded. The same texture objects are reused for all of the islands.
  loadMaterialTiles(invalidate);
  const plantShade = new Map();
  const posts = [];
  const breeze = createBreeze();
  await onBuildStage?.(2);
  const shadeMaps=await terrainJob?.settle();
  contacts?.restore(shadeMaps);
  const landmarks = makeLandmarks(invalidate, posts, breeze.material, breeze.fabric, plantShade);
  prelink(ocean.mesh,sky.group);
  await onBuildStage?.(3);
  await streets;
  const grounds = new Map();
  const paving=pavingQueue(()=>{
    contacts?.finish();
    terrainJob?.afterDraw(renderedSurface,contacts?.snapshot());
  });
  function addPaving(island, ground, peripheral=false) {
    grounds.set(island.id, ground);
    if (peripheral && handset.matches) {
      paving.add(island,()=>paintDistrict(island,ground));
    } else paintDistrict(island,ground);
  }
  function paintDistrict(island,ground) {
    const create = applyStreetSurface(island, ground, invalidate, plantShade.get(island.id), true, contacts);
    if (create) streetEdges.push({ create, island });
  }
  scene.add(terrain, scenery);
  for (const range of ranges) {
    const ground = makeTerrain(range);
    addShallows(ground, range, ocean.coastMaterial, seaLevel);
    ground.name = 'outer-mountain-' + range.profile;
    ground.userData.place = range.profile;
    terrain.add(ground);
  }
  const bridges = makeBridges();
  terrain.add(bridges.group);
  const scooterBridge = makeScooterBridge();
  terrain.add(scooterBridge.group);
  for (const island of [...dailyIslands, ...overseasIslands]) {
    const ground = makeTerrain(island);
    addPaving(island, ground, true);
    addShallows(ground, island, ocean.coastMaterial, seaLevel);
    ground.userData.area = island.id;
    islandGroup.add(ground);
  }
  await onBuildStage?.(4);
  const bridgeAnchors = new Map();
  const placeLabels = [...places.filter(place => place.id !== 'campus' && place.id !== inset.id),
    ...ranges.map(range => ({ id:range.profile, range, name:scenicViews.get(range.profile).name })),
    { id: 'west-bay', name: '西灣轉運中心', local: [0, 0] },
    { id: 'promo', name: '宣傳看板', local: [0, -.05] },
    { id: 'red-tile-village', island: village.id, name: village.name, local: [0, 8.7] }];
  for (const place of placeLabels) {
    const island = place.range || (place.id === 'west-bay' ? {x:-72.05, z:28.85} : place.id === 'promo' ? promoIsland : groundById.get(place.island));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'place-pin';
    button.dataset.placePin = place.id;
    button.innerHTML = placeMark(place);
    button.append(t(place.name));
    button.addEventListener('click', () => place.id === 'west-bay' ? onTransport?.(place.id) : onPlace?.(place.id === village.id ? 'village-hall' : place.id));
    const label = pinLabel(button);
    const pinHeight = recreationPins[place.id];
    if (pinHeight) label.center.y = 1;
    const height = levelFor(place.id) + (pinHeight ?? { 'west-bay': 6.7, tower: 5.2, promo: promoDisplay.top + .90, airport: 4.3 }[place.id] ?? 3.1);
    if (place.interior && place.id !== 'tower') {
      label.userData.normalHeight = island.id === okinawa.id ? groundHeight(...place.local) + 2.4 : height;
      label.userData.roofHeight = island.id === okinawa.id ? label.userData.normalHeight + 2.1 :
        levelFor(place.id)+(({ hospital: 8.6, school: 8.2, villa: 8.6, 'villa-east': 8.6, market: 6.4,
          airport: 5.2, fire: 6.1, police: 6.1, office: 6.6 })[place.id] ?? 6.8);
    }
    if (place.range) {
      const [x,y,z]=scenicViews.get(place.id).pin;
      label.center.y=1;
      label.position.set(island.x+x, y, island.z+z);
    } else if (place.id==='yanbaru') {
      label.center.y=1;
      label.position.set(island.x-8.6,northHill.deck+3.48,island.z-14.6);
    } else label.position.set(island.x + place.local[0], island.id === okinawa.id ? groundHeight(...place.local) + 2.4 : height, island.z + place.local[1]);
    // Anchor the park name over its east grove, clear of the clinic's
    // ramp in the arrival view, including when the text size is raised.
    if (place.id === 'park') {
      label.position.x += place.size[0] * .39;
      label.center.x = 0;
    }
    label.userData.westBay = place.id === 'west-bay';
    label.userData.villageName = place.id === village.id;
    label.userData.villageHouse = place.model === 'village-home';
    label.visible = false;
    labelGroup.add(label);
  }

  for (const [from, to] of dailyLinks) {
    const points = bridgePath(from, to);
    const center = Math.floor(points.length/2);
    const mid = points[center].clone().lerp(points[points.length-1-center], .5);
    mid.y += to === 'harbor-island' ? 1.45 : 2.5;
    bridgeAnchors.set(to, mid);
    const button = document.createElement('button');
    button.className = 'place-pin bridge-pin';
    button.type = 'button';
    button.innerHTML = placeMark({ id: 'bridge' });
    button.append(t(bridgeDesigns[to].name));
    button.addEventListener('click', () => onBridge?.(to));
    const label = pinLabel(button);
    label.position.copy(mid);
    label.visible = false;
    labelGroup.add(label);
  }

  const promoGround = makeTerrain(promoIsland);
  addPaving(promoIsland, promoGround);
  addShallows(promoGround, promoIsland, ocean.coastMaterial, seaLevel);
  promoGround.userData.area = promoIsland.id;
  islandGroup.add(promoGround);
  const listener = {};
  const audio = makeMapAudio(onAudioError);
  const screen = createPromoScreen(invalidate, audio.attachVideo, root);
  screen.group.userData.area = promoIsland.id;
  const plazaBoard = createPlazaBoard(invalidate);
  islandGroup.add(screen.group, plazaBoard.group);
  // A single persistent root allows picking even when the regional exhibit changes.
  const gallery = new THREE.Group();
  gallery.position.set(observatory.x,0,observatory.z);
  gallery.userData.area = gallery.userData.place = observatory.id;
  addShallows(gallery, observatory, ocean.coastMaterial, seaLevel);
  islandGroup.add(gallery);
  let exhibition,loadingGallery;
  function prepareGallery(){
    loadingGallery??=import('./observatory-world.js').then(({mountExhibition})=>{
      exhibition=mountExhibition(gallery,invalidate);
      invalidateView();
      return exhibition;
    }).catch(()=>{
      loadingGallery=null;
      return null;
    });
    return loadingGallery;
  }
  const clinic = ambulanceBay();
  scenery.add(clinic.group);
  const localTraffic=reserveTraffic();
  scenery.add(localTraffic.group);
  const transit = createTransit(invalidate);
  terrain.add(transit.infrastructure);
  const offshore = makeOffshoreTraffic(undefined, invalidate);
  const marine = makeMarineScenery(undefined, invalidate,handset.matches);
  marine.update(0, reduced);
  scenery.add(transit.group, offshore.group, marine.group);
  const walkers = createWalkers(transit, invalidate, scooterBridge.signals);
  let extras, commuters, ridgeLife;
  const loadCast=localCastLoader(create=>{
    ({extras,commuters,ridgeLife}=create(invalidate));
    scene.add(extras.group);
    scenery.add(commuters.group,ridgeLife.group);
    primeLife=shadowDirty=true;
    invalidate();
  });
  let dutySeconds,noticeAt=-10,noticeSequence=-1;
  const activitySignals={
    notice:0,
    wheel:()=>1-THREE.MathUtils.smoothstep(transit.wheelDoor(activitySeconds).delay,0,.54)
  };
  const flags = makeWindFlags();
  scenery.add(flags.group);
  scene.add(walkers.group);
  const campusGarden=createCampusGarden();
  campusGarden.userData.area='soochow';
  const cottage=cottageOutline();
  campusGarden.add(cottage);
  islandGroup.add(campusGarden);
  const garden=gardenDisplay(walkers.group,invalidate,cottage);
  let walkProfile, suiteBuilder;
  function refreshWalkAvatar(){
    const session=photo?.session;
    if(!session?.street)return;
    const walker=session.street;
    walker.avatar?.dispose();
    const avatar=session.createAvatar(walkProfile,invalidate,()=>
      walker.openBuilding?'daily':wetWeather(weatherNow)?'rain':
      Number.isFinite(weatherNow?.temp)&&weatherNow.temp<18?'cold':'daily');
    walker.setAvatar(avatar);
    scene.add(avatar.group);
    walkers.setStreetVisitor(session.walking || walker.onBoard ? avatar.id : null);
    primeLife=shadowDirty=true;
  }
  const weather = createWeather(invalidate);
  scene.add(weather.group);
  await onBuildStage?.(5);
  const daylight = createWeatherLight(Math.random,landmarks);
  scenery.add(daylight.group);
  const seasons = createSeasonalEvents();
  scenery.add(seasons.group);
  const trade = cityLife();
  scenery.add(trade.group);
  const coastalLife = createCoastalLife(posts);
  const ridgeSun = ridgeLight(landmarks);
  scenery.add(ridgeSun.group);
  scenery.add(coastalLife.group,coastalLife.harbor);
  reserveNightLamps(landmarks);
  const streetLights = makeStreetLights(posts, bridges.railLights, landmarks, transit.infrastructure, {steady:true});
  scene.add(streetLights.group);
  islandGroup.add(landmarks);
  const windowTime = {value:0};
  const updateWindows = windowSchedule(landmarks, residents, windowTime);
  let lastHomeLight = -1;
  const beach = groundById.get('beach-island');
  const beachScenery = new THREE.Group();
  beachScenery.position.set(beach.x, 0, beach.z);
  beachScenery.userData.area = beach.id;
  beachScenery.userData.place = 'beach';
  islandGroup.add(beachScenery);
  const beachReady = mountSceneModel('atlas-human-rights-beach', beachScenery, null, invalidate, model => {
    model.traverse(part => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
  });
  landmarks.updateMatrixWorld(true);
  const showBatches=staticBatches(landmarks,bridges.group,transit);
  const revealResident = clearSight(landmarks);
  const showDetail = districtDetail(landmarks);
  const showPropDetail=propDetail(scene);
  const showRailDetail=railDetail(transit.infrastructure,landmarks);
  const updateDoors = entranceSensors(landmarks);
  const syncCivicLift = civicLiftControls(landmarks);
  const rooms=roomContinuity(landmarks);
  const pointOnHill = new THREE.Vector3(...liftPosition(11));
  pointOnHill.x += okinawa.x;
  pointOnHill.z += okinawa.z;
  const hillLift = landmarks.getObjectByName('north-hill-lift');
  const climber = landmarks.getObjectByName('tower-climber');
  const magician = landmarks.getObjectByName('dark-magician-mount');
  const magicianAt = magician?.getWorldPosition(new THREE.Vector3());
  const airportSeat = landmarks.getObjectByName('airport-friren-seat');
  const loadAirportSeat = () => loadCloseModel('airport-friren').then(asset => {
    if (!asset) return;
    const seated = asset.clone(true);
    seated.name = 'airport-friren';
    const bounds = new THREE.Box3().setFromObject(seated, true);
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) return;
    const scale = airportSeatPlot.height / height;
    bounds.getCenter(seated.position).multiplyScalar(-scale);
    seated.position.y = .004 - bounds.min.y * scale;
    seated.scale.setScalar(scale);
    seated.traverse(part => {
      if (part.isMesh) part.castShadow = part.receiveShadow = true;
    });
    airportSeat.add(seated);
    watchProp('airport-friren',seated,invalidate);
    shadowDirty = true;
    invalidate();
  });
  const loadStatue = () => loadCloseModel('dark-magician').then(asset => {
    if (!asset || !magician) return;
    const figure = asset.clone(true);
    figure.name = 'dark-magician-statue';
    const bounds = new THREE.Box3().setFromObject(figure);
    const height = bounds.max.y - bounds.min.y;
    if (height <= 0 || !Number.isFinite(height)) return;
    const size = 2.65 / height;
    figure.scale.setScalar(size);
    figure.position.y = .20 - bounds.min.y * size;
    figure.traverse(part => {
      if (!part.isMesh) return;
      part.castShadow = true;
      part.material = part.material.clone();
      part.material.metalness = Math.min(.22, part.material.metalness);
      part.material.roughness = Math.max(.57, part.material.roughness);
      if (part.material.map) {
        part.material.emissiveMap = part.material.map;
        part.material.emissive.set('#cdd2e6');
        part.material.emissiveIntensity = .14;
      }
    });
    magician.add(figure);
    shadowDirty = true;
    invalidate();
  });

  // The two overseas exhibits share the same camera approach. Begin both
  // transfers in the margin beyond the viewport. Never swap a visible model.
  const overseasBounds = new THREE.Sphere(new THREE.Vector3(okinawa.x,3,okinawa.z),okinawa.radius+8);
  const exhibits=viewAssets([[airportSeat,loadAirportSeat,6],[magician,loadStatue,5]]);
  const prepareOverseas=()=>exhibits.request();

  const tower = placesById.get('tower'), towerIsland = groundById.get(tower.island);
  const [shaftX, shaftZ] = towerCenter(...tower.local, tower.size[1]);
  let climbStart;
  const wulaiCabin = landmarks.getObjectByName('wulai-cable-car');
  const waterfall = landmarks.getObjectByName('mountain-shamao')?.children.find(part => part.userData.waterfall)?.userData.waterfall;
  const alishan = landmarks.getObjectByName('mountain-tashan')?.children.find(part => part.userData.forestTrain);
  const forestTrain = alishan?.userData.forestTrain;
  walkers.setRidgeVehicles({cable:wulaiCabin,coach:alishan?.getObjectByName('alishan-coach')});
  const mountainRides = { cable:wulaiCabin, forest:alishan?.getObjectByName('alishan-engine') };
  const loveMaterial = landmarks.getObjectByName('mountain-hehuan')?.children.find(part => part.userData.loveMaterial)?.userData.loveMaterial;
  const landLayout = [...mainMapIslands, ...dailyIslands, ...overseasIslands, observatory, promoIsland, ...ranges].map(island => {
    const land = coastOutline(island);
    const points = [...land];
    const lot = landmarkLots[island.id];
    const buildings = places.filter(place => place.island === island.id)
      .map(place => [...place.local, ...place.size, place.id === 'tower' ? towerShaftBottom : 2.1 + (place.floors ?? 2) * 1.18]);
    if (island.id === tower.island) {
      buildings.push([shaftX, shaftZ, 3.9, 3.88, towerTop - 3]);
      points.push(new THREE.Vector3(island.x + shaftX, towerTop, island.z + shaftZ));
    }
    if (island === observatory) buildings.push([0,-3,15,8,11]);
    if (lot) buildings.push([...lot, island.id === 'soochow' ? 7 : 6]);
    if (island.id === inset.id) buildings.push([...plazaScreenPlot.local, ...plazaScreenPlot.size, 7.35]);
    if (island.id === promoIsland.id) buildings.push([0, 0, promoDisplay.frameWidth, .7, promoDisplay.top + .3]);
    if (island.biome === 'mountain') {
      points.push(...mountainRidges(island, elevation));
      const model = landmarks.getObjectByName('mountain-' + island.profile);
      const { min, max } = new THREE.Box3().setFromObject(model);
      for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) {
        points.push(new THREE.Vector3(x, min.y, z), new THREE.Vector3(x, max.y, z));
      }
    }
    for (const [x, z, w, d, y] of buildings) for (const side of [-1, 1]) for (const end of [-1, 1]) {
      points.push(new THREE.Vector3(island.x + x + side * w / 2, y, island.z + z + end * d / 2));
    }
    return { id: island.id, land, points };
  });
  const islandLabelLayout = makeIslandLabelLayout(root, landLayout, english);
  const fullOutline = landLayout.flatMap(({ points }) => points);
  const localOutline = landLayout.filter(({ id }) => id && !overseasIslands.some(island => island.id === id) && id !== promoIsland.id)
    .flatMap(({ points }) => points);
  const fitMain = fixedOutlineFrame(localOutline);
  const fitAll = fixedOutlineFrame(fullOutline);
  const worldBounds = new THREE.Box3().setFromPoints(fullOutline);
  for (const island of mainMapIslands) {
    const ground = makeTerrain(island);
    addPaving(island, ground);
    addShallows(ground, island, ocean.coastMaterial, seaLevel);
    ground.userData.area = island.id;
    islandGroup.add(ground);
  }
  for (const island of [...mainMapIslands,observatory]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'island-pin' + (island.id === 'soochow' ? ' hub-pin' : '');
    button.style.setProperty('--pin', island.color);
    button.dataset.islandId = island.id;
    const highlight = () => { pointedCoast = island; invalidate(); };
    const unlight = () => { if (pointedCoast === island) { pointedCoast = null; invalidate(); } };
    button.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') highlight(); });
    button.addEventListener('pointerleave', unlight);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) highlight(); });
    button.addEventListener('blur', unlight);
    // Place labels in their final language before measuring for collision avoidance.
    const name = t(island.name);
    button.setAttribute('aria-label', name);
    button.title = name;
    button.innerHTML = islandMark(island.id) + '<span data-island-name></span>';
    button.lastElementChild.textContent = name;
    button.addEventListener('click', () => island===observatory || island.id===inset.id ? onPlace?.(island.id) : onSelect(island.id));
    const label = pinLabel(button);
    label.position.set(island.x + (island.labelX ?? 0), 3.7, island.z + (island.labelZ ?? island.radius * .18));
    Object.assign(label.userData, { permanent: true, islandId: island.id });
    label.visible = false;
    labelGroup.add(label);
    markers.set(island.id, button);
  }

  await onBuildStage?.(6);
  const mobileDetail=mobileDistricts(landmarks,grounds,invalidate);
  const daylightDirection = new THREE.Vector3();
  let air = atmosphere(skyState(Date.now()));

  function applyNight(on) {
    if (nightActive === on) return;
    nightActive = on;
    setNightLights(scene, on);
    if (interior?.userData.occupant) {
      interior.userData.lit = undefined;
      primeLife = true;
    }
    setArtLight(on);
    transit.light(on);
    marine.night(on);
    if (waterfall) waterfall.night.value = Number(on);
    if (loveMaterial) loveMaterial.emissiveIntensity = on ? .48 : 0;
    if (!photo) onDaylight?.(on);
    shadowDirty = true;
    invalidate();
  }

  function refreshExposure(weatherChanged = true) {
    followsClock = photo.time !== 'auto' || photo.synced;
    if (!followsClock) applyNight(photo.night);
    const {data, timestamp} = exposure(Date.now(), photo.forecast, photo.time, photo.sky);
    // A different hour changes the sky and forecast day flag only. Keep
    // cloud drift, rain, flags and marine conditions on their existing clock.
    if (weatherChanged) configureWeather(data, timestamp);
    else {
      weatherNow = data;
      updateSky(timestamp, true);
    }
  }

  function configureWeather(data, timestamp) {
    weatherNow = data;
    weather.configure(data);
    walkers.setRain(wetWeather(data), Boolean(data && (data.rain ?? 0) < 5 && [51,53,55,61,63,80].includes(data.code)),data?.temp);
    weather.update(isReduced ? 0 : activitySeconds);
    ocean.weather(data, wetWeather(data));
    marine.weather(data);
    flags.weather(data);
    flags.update(activitySeconds, isReduced);
    primeLife = true;
    updateSky(timestamp ?? Date.now(), timestamp !== undefined);
  }

  function updateSky(now, exposed = false) {
    if (photo && !exposed) now = exposure(now, photo.forecast, photo.time, photo.sky).timestamp;
    exposureTime = now;
    const next = skyState(now, weatherNow, followsClock ? null : Boolean(nightActive));
    applyNight(next.night);
    const season=updateLandSeason(now,photo?.season);
    seasons.update(now,next.night,photo?.season);
    air=atmosphere(next,weatherNow,season);
    daylight.sky(now, next, air, weatherNow, Boolean(photo));
    sky.update(next, weatherNow, air);
    ocean.sky(next, sky.direction, sky.horizon, air);
    scene.fog.color.copy(air.horizon);
    sun.color.copy(air.direct);
    sun.intensity = air.intensity;
    hemisphere.color.copy(air.ambient);
    hemisphere.intensity = air.fill;
    applySunlight(air, sky.direction, hemisphere, sun);
    ridgeSun.sky(air,sky.direction);
    lastHomeLight = -1;
    daylightDirection.copy(sky.direction);
    daylightDirection.y = air.slope;
    daylightDirection.normalize().multiplyScalar(132);
    sun.position.copy(sun.target.position).add(daylightDirection);
    shadowDirty = true;
    invalidate();
  }

  function invalidate() { sceneDirty = true; }
  function invalidateView() { sceneDirty = true; labelsDirty = true; }
  function scheduleLabelLayout() {
    invalidateView();
    clearTimeout(labelLayoutTimer);
    labelLayoutDue = false;
    if (controllingCamera || animation || controls.autoRotate) return;
    labelLayoutTimer = setTimeout(() => {
      labelLayoutDue = true;
      invalidateView();
    }, 180);
  }

  function measureOverview() {
    const rect = root.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // The HUD has zero client rects in photo mode. Only the camera tray
    // occupies the frame, including after a phone rotates or text grows.
    if (photo) {
      const tray = map.querySelector('#photo-tray');
      overviewViewport = {width:rect.width, height:rect.height, top:12, right:0,
        bottom:tray && !tray.hidden ? Math.max(12,rect.bottom-tray.getBoundingClientRect().top+8) : 12};
      invalidateView();
      return;
    }
    const footer = map.querySelector('.map-footer').getBoundingClientRect();
    const contextBar = map.querySelector('.map-context-bar');
    const contextBottom = contextBar.hidden ? rect.top : contextBar.getBoundingClientRect().bottom;
    const drawer = map.querySelector('#index').getBoundingClientRect();
    const sideDrawer = drawer.width > 0 && drawer.left > rect.left + rect.width * .45;
    const measured = {
      width: rect.width, height: rect.height,
      top: Math.max(0, Math.max(contextBottom, banner?.getBoundingClientRect().bottom ?? rect.top) - rect.top + 9),
      bottom: Math.max(0, rect.bottom - Math.min(footer.top, drawer.width && !sideDrawer ? drawer.top : footer.top) + 9),
      right: sideDrawer ? rect.right - drawer.left + 8 : 0
    };
    if (overviewViewport && Object.keys(measured).every(key => measured[key] === overviewViewport[key])) return;
    overviewViewport = measured;
    islandLabelLayout.clear();
    invalidateView();
  }

  function frameCamera() {
    backward.copy(camera.position).sub(controls.target).normalize();
    const blend = overviewViewport && !interior && !model ? 1 - THREE.MathUtils.smoothstep(camera.zoom, 1, overviewZoomStart) : 0;
    let half = baseSize, centerX = 0, centerY = 0;
    if (blend) {
      const central = fitMain(backward, overviewViewport);
      const far = 1 - THREE.MathUtils.smoothstep(camera.zoom, controls.minZoom, 1);
      const full = far ? fitAll(backward, overviewViewport) : central;
      half = THREE.MathUtils.lerp(baseSize, THREE.MathUtils.lerp(central.half, full.half * camera.zoom, far), blend);
      centerX = THREE.MathUtils.lerp(central.centerX, full.centerX * camera.zoom, far) * blend;
      centerY = THREE.MathUtils.lerp(central.centerY, full.centerY * camera.zoom, far) * blend;
    }
    const old = [camera.left, camera.right, camera.top, camera.bottom, camera.far];
    camera.left = centerX - half * aspect;
    camera.right = centerX + half * aspect;
    camera.top = centerY + half;
    camera.bottom = centerY - half;
    camera.far = clearCameraDepth(camera, controls.target, backward, worldBounds, seaLevel);
    if (old[0] !== camera.left || old[1] !== camera.right || old[2] !== camera.top ||
      old[3] !== camera.bottom || old[4] !== camera.far) camera.updateProjectionMatrix();
  }

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    map.style.setProperty('--map-height', h + 'px');
    // Recompose only a resting default view, never a player's orbit.
    const home = !photo && !active && !model && !interior && !animation && !controllingCamera &&
      camera.zoom <= 1 && controls.target.distanceToSquared(mapTarget) < 1e-6 &&
      camera.position.clone().sub(controls.target).angleTo(atlasDirection(aspect)) < 1e-5;
    aspect = w / h;
    if (home) {
      camera.position.copy(controls.target).add(atlasDirection(aspect));
      controls.update();
    }
    const oldScale = focusScale;
    baseSize = overviewHalfSize(aspect);
    focusScale = baseSize / legacyMapSize(aspect);
    controls.minZoom = h < 450 && aspect > 1.4 ? .83 : .74;
    controls.maxZoom = (interior ? interior.userData.room ? 34 : 26 :
      westView ? 12 : followed && (isRunner(followed)||walkers.lookup(followed)) ? followLimit(followed) : 4.8) * focusScale;
    camera.zoom = Math.max(controls.minZoom, camera.zoom);
    if (camera.zoom > 1.01 && oldScale !== focusScale) camera.zoom = Math.min(controls.maxZoom, camera.zoom * focusScale / oldScale);
    islandLabelLayout.clear();
    measureOverview();
    frameCamera();
    camera.updateProjectionMatrix();
    area = w * h;
    pacing.reset();
    budget = renderBudget(quality, smallViewport.matches);
    renderer.setPixelRatio(resolution(quality, smallViewport.matches, camera.zoom / focusScale >= 2.55,
      Boolean(interior), devicePixelRatio, area));
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    invalidateView();
  }
  const observer = new ResizeObserver(resize);
  void document.fonts?.ready.then(() => {
    measureOverview();
    islandLabelLayout.clear();
    invalidateView();
  });
  if (banner) new ResizeObserver(measureOverview).observe(banner);
  const hudObserver = new ResizeObserver(() => {
    measureOverview();
    scheduleLabelLayout();
  });
  for (const item of map.querySelectorAll('.map-hud-left, .map-header-actions, .map-footer, .map-context-bar, #index, #tool-panel, #photo-tray, .lens-dock, #nearby-actions')) hudObserver.observe(item);
  observer.observe(root);

  function move(nextTarget, zoom, smooth = true, direction = camera.position.clone().sub(controls.target)) {
    if (!nextTarget.equals(controls.target) || zoom <= 1) selectedCoast = walkEntry = null;
    pointedCoast = null;
    const offset = new THREE.Spherical().setFromVector3(direction);
    offset.phi = THREE.MathUtils.clamp(offset.phi, controls.minPolarAngle, controls.maxPolarAngle);
    const nextPosition = new THREE.Vector3().setFromSpherical(offset).add(nextTarget);
    if (overseasBounds.containsPoint(nextTarget)) prepareOverseas();
    if(!memorial && !model && !interior && zoom>1.12 && !navigator.connection?.saveData)loadCast.warm();
    if (!smooth || isReduced) {
      animation = null;
      controls.target.copy(nextTarget);
      camera.position.copy(nextPosition);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      controls.update();
      scheduleLabelLayout();
      return;
    }
    const path = mapApproach(camera.position.clone().sub(controls.target),
      nextPosition.clone().sub(nextTarget),camera.zoom,zoom);
    animation = { targetFrom: controls.target.clone(), targetTo: nextTarget, to: nextPosition,
      zoomTo: zoom, start: performance.now(), ...path };
  }

  function readingTarget(center, zoom, view, direction = offset) {
    if (!view) return center;
    const back = direction.clone().normalize();
    const right = new THREE.Vector3(back.z, 0, -back.x).normalize();
    const up = new THREE.Vector3().crossVectors(back, right);
    const scale = 2 * baseSize / (zoom * Math.max(1, root.clientHeight));
    return center.addScaledVector(right, (view.right ?? 0) * scale / 2)
      .addScaledVector(up, ((view.top ?? 0) - (view.bottom ?? 0)) * scale / 2);
  }

  function zoomBy(step) {
    islandLabelLayout.clear();
    if (step < 1) beginManualZoom();
    const zoom = THREE.MathUtils.clamp(camera.zoom * step, controls.minZoom, controls.maxZoom);
    if (zoom === controls.minZoom && !model && !interior && !westView) {
      followed = null;
      move(mapTarget.clone(), zoom, false);
    } else {
      move(controls.target.clone(), zoom, false);
      finishManualZoom();
    }
  }

  function focus(id, view) {
    const item = islands.find(island => island.id === id);
    if (!item) return;
    followed = null;
    clearInterior();
    active = id;
    setMemorial(id === memorialId);
    for (const [key, marker] of markers) marker.classList.toggle('selected', key === id);
    const zoom = (memorial ? 3.65 : 2.55) * focusScale * (view ? .82 : 1);
    const direction = memorial ? offset : camera.position.clone().sub(controls.target);
    move(readingTarget(new THREE.Vector3(item.x, .5, item.z), zoom, view, direction), zoom, !memorial, direction);
    selectedCoast = item;
    walkEntry = id;
  }

  function showOnly(id) {
    terrain.visible = !id;
    scenery.visible = !id && !interior;
    if (scenery.visible) primeLife = true;
    walkers.group.visible = !id;
    streetLights.group.visible = !id;
    shadowDirty = true;
    for (const part of islandGroup.children) if (part !== landmarks) part.visible = !id || part.userData.area === id;
    landmarks.traverse(part => {
      if (part.userData.area) part.visible = !id || part.userData.area === id;
    });
    labelGroup.visible = !id;
    invalidateView();
  }

  function setMemorial(on) {
    if (memorial === on) return;
    memorial = on;
    root.toggleAttribute('data-memorial-view', on);
    weather.group.visible = !on;
    sky.group.visible = !on;
    controls.autoRotate = false;
    showOnly(on ? memorialId : model);
    if (on) audio.update(controls.target, 1, false, false);
    else {
      clockMinute = NaN;
      primeLife = true;
    }
  }

  function clearSatellites() {
    if (!satellites) return;
    scene.remove(satellites);
    satellites.traverse(part => {
      if (part.isCSS2DObject) {
        visiblePins.delete(part.element);
        pinVisibility.unobserve(part.element);
        part.element.remove();
      }
      if (part.userData.satelliteLand) { part.geometry.dispose(); part.material.dispose(); }
      if (part.isInstancedMesh) part.dispose();
    });
    satellites = null;
  }

  function replay() {
    if (!satellites) return;
    bloomStart = isReduced ? null : performance.now();
    for (const item of satellites.children) item.scale.setScalar(isReduced ? 1 : .08);
    invalidateView();
  }

  function enterModel(id, nodes, view) {
    const island = islandById.get(id);
    if (!island) return;
    followed = null;
    setMemorial(false);
    clearInterior();
    if (!overview) overview = { target: controls.target.clone(), position: camera.position.clone(), zoom: camera.zoom };
    model = id;
    showOnly(id);
    clearSatellites();
    satellites = new THREE.Group();
    satellites.position.set(island.x, 0, island.z);
    const nodeColors = ['#bf8b68', '#9bb27e', '#8bb3aa', '#cea870'];
    const angles = [-2.44, -0.9, .66, 2.28];
    for (let i = 0; i < nodes.length; i++) {
      const item = new THREE.Group();
      const a = angles[i];
      const r = island.radius * 1.27 + 4.4;
      item.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * .88);
      const land = new THREE.Mesh(new THREE.CylinderGeometry(2.48, 2.24, .71, 25), new THREE.MeshStandardMaterial({ color: nodeColors[i], roughness: .92 }));
      land.position.y = 1.29;
      Object.assign(land.userData, { node: i, satelliteLand: true });
      const shelf = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 1.88, 1.38, 25),
        new THREE.MeshStandardMaterial({ color: '#716958', roughness: 1 }));
      shelf.position.y = .29;
      Object.assign(shelf.userData, { node: i, satelliteLand: true });
      const building = makeSatelliteBuilding(id, i);
      building.userData.node = i;
      item.add(shelf, land, building);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'island-pin satellite-pin';
      button.style.setProperty('--pin', nodeColors[i]);
      const [name] = satellitesByIsland[id][i];
      button.textContent = t(name);
      button.setAttribute('aria-label', t(nodes[i][0]) + (english ? ' · ' : '・') + t(name));
      button.addEventListener('click', () => onNode?.(i));
      const label = pinLabel(button);
      label.position.set(0, 5.18, 0);
      item.add(label);
      satellites.add(item);
    }
    scene.add(satellites);
    setNightLights(satellites, Boolean(nightActive));
    const aspect = root.clientWidth / root.clientHeight;
    const available = view ? Math.min(1 - (view.right ?? 0) / root.clientWidth,
      1 - ((view.top ?? 0) + (view.bottom ?? 0)) / root.clientHeight) : 1;
    const fit = Math.min(2.08 * focusScale, baseSize * Math.min(1, aspect) / (island.radius * 1.27 + 9)) * Math.max(.55, available);
    move(readingTarget(new THREE.Vector3(island.x, 1, island.z), fit, view), fit, true, offset.clone());
    replay();
  }

  function exitModel(restore = true) {
    if (!model) return;
    clearSatellites();
    model = null;
    showOnly(null);
    if (restore && overview) move(overview.target, overview.zoom, true, overview.position.clone().sub(overview.target));
    overview = null;
    invalidate();
  }

  // Keep a single reusable open classroom at close map zoom. The explicit
  // indoor view owns its own cutaway and always takes precedence.
  let lessonRoom;
  const school=placesById.get('school'),schoolGround=groundById.get(school.island);
  function prepareClassroom(){
    if(lessonRoom)return false;
    lessonRoom=makeInterior(school,schoolGround,0);
    lessonRoom.userData.place='school';
    for(const {group,z} of lessonRoom.userData.cutWalls)group.visible=z!==1;
    lessonRoom.traverse(o=>{if(o.isLight)o.visible=false;});
    lessonRoom.visible=false;
    scene.add(lessonRoom);
    return true;
  }
  const anticipate=approach({
    streets:streetEdges,school:schoolGround,classroom:prepareClassroom,pets:walkers.preparePets,
    available:()=>sceneVisible && !document.hidden && !memorial && !model && !interior && !photo,
    enqueue:task=>window.requestIdleCallback?window.requestIdleCallback(task,{timeout:300}):setTimeout(task,24)
  });
  function schoolView(near){
    const show=near && camera.zoom/focusScale>(lessonRoom?.visible?3.45:3.85) &&
      Math.hypot(controls.target.x-schoolGround.x,controls.target.z-schoolGround.z)<15;
    if(show===Boolean(lessonRoom?.visible))return;
    prepareClassroom();
    lessonRoom.visible=show;
    landmarks.traverse(o=>{
      if(o.userData.exterior==='school' && !o.isMesh)
        o.visible=!show && interior?.userData.cutaway!=='school' && photo?.session.walking?.openBuilding!=='school';
    });
    shadowDirty=true; invalidate();
  }

  function clearInterior(keepFrame = false) {
    if (westView) {
      westView = false;
      transit.bay.setOpen(false);
      if (!keepFrame) onInterior?.(false);
      shadowDirty = labelsDirty = true;
      invalidateView();
    }
    controls.maxZoom = 4.8 * focusScale;
    if (!interior) return;
    walkers.setCutaway(null);
    primeLife = true;
    setInteriorGroundOpening(grounds.get(interior.userData.groundOpening));
    shadowDirty = true;
    for (const [layer, visible] of interior.userData.backdrop ?? []) layer.visible = visible;
    scene.remove(interior);
    interior.getObjectByName('room-shade')?.removeFromParent();
    if(interior.userData.dispose)interior.userData.dispose();
    else interior.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
    landmarks.traverse(part => {
      if (part.userData.exterior === interior.userData.cutaway) part.visible = true;
    });
    interior = null;
    if (!keepFrame) onInterior?.(false);
    scenery.visible = !model;
  }

  function homeSignature(id) {
    const state = lifeStates.get(id);
    return JSON.stringify([residents.find(p=>p.id===id)?.homeKey,state?.decor?.selected,walkers.companionKind(id),state?.souvenirs?.map(s=>s.item)]);
  }

  function refreshHomeDisplay() {
    const person = interior?.userData.occupant;
    if (!person) return;
    if (homeSignature(person.id) !== interior.userData.display) {
      focusPlace(person.home, person.floor, person.room);
    }
  }

  function enterCabin() {
    followed = null;
    exitModel(false);
    clearInterior(true);
    setMemorial(false);
    interior = trainCabin();
    onInterior?.(true);
    const layers = [islandGroup, terrain, sky.group, ocean.mesh, streetLights.group, weather.group, walkers.group];
    interior.userData.backdrop = layers.map(layer => [layer, layer.visible]);
    for (const layer of layers) layer.visible = false;
    scene.add(interior);
    scenery.visible = false;
    controls.maxZoom = 26 * focusScale;
    primeLife = shadowDirty = true;
    measureOverview();
    const view = overviewViewport ?? { width: root.clientWidth, height: root.clientHeight, top: 0, bottom: 0 };
    const framing = new THREE.Vector3(26, 86, 123);
    const zoom = THREE.MathUtils.clamp(interiorZoom(interior.userData.size, framing, view, baseSize),
      1.6 * focusScale, controls.maxZoom * .84);
    move(readingTarget(new THREE.Vector3(0,.9,0), zoom, view, framing), zoom, false, framing);
  }

  function focusPlace(id, floor = null, room = null, smooth = true) {
    followed = null;
    nearbyHint = floor === null ? id : null;
    const scenic = scenicViews.get(id);
    if (scenic) {
      clearInterior();
      measureOverview();
      const { island, center, direction, fit } = scenic;
      const point = new THREE.Vector3(island.x + center[0], center[1], island.z + center[2]);
      const angle = new THREE.Vector3(...direction);
      controls.maxZoom = 24 * focusScale;
      const ideal = overviewViewport && interiorZoom(fit, angle, overviewViewport, baseSize);
      const zoom = THREE.MathUtils.clamp(ideal || 7*focusScale, 1.65*focusScale, 21*focusScale);
      move(readingTarget(point, zoom, overviewViewport, angle), zoom, smooth, angle);
      walkEntry = id;
      return;
    }
    const place = placesById.get(id);
    if (!place) return;
    const island = groundById.get(place.island);
    clearInterior(floor !== null && place.interior);
    const x = island.x + place.local[0], z = island.z + place.local[1];
    if (floor !== null && place.interior) {
      const tenant = residents.find(p => p.home === id && p.floor === floor && p.room === (room ?? 1));
      const occupant = tenant && {...tenant, companionKind:walkers.companionKind(tenant.id), furnishings:lifeStates.get(tenant.id)?.decor?.selected};
      const collection = [];
      if (occupant) collection[occupant.room - 1] = lifeStates.get(occupant.id)?.souvenirs ?? [];
      room = occupant?.room;
      if(suiteBuilder&&occupant?.roomDesign){
        const base=buildingAccess(place,floor).room[1];
        interior=suiteBuilder(occupant.roomDesign);
        interior.position.set(x,base,z);
        interior.userData.floorHeight=base;
        interior.userData.size=[10.4,5.65];
      }else interior = makeInterior(place, island, floor, collection, occupant);
      onInterior?.(true);
      if (occupant) {
        interior.userData.occupant = occupant;
        interior.userData.display = homeSignature(occupant.id);
        const layers = [islandGroup, terrain, sky.group, ocean.mesh, streetLights.group, weather.group];
        interior.userData.backdrop = layers.map(layer => [layer, layer.visible]);
        for (const layer of layers) layer.visible = false;
      }
      walkers.setCutaway({ id, x: interior.position.x, z: interior.position.z,
        size: interior.userData.size, y: interior.userData.floorHeight, occupant, suite:interior.userData });
      primeLife = true;
      interior.userData.cutaway = id;
      interior.userData.staffFloor = floor;
      interior.userData.room = room;
      if (!occupant && floor === 0) {
        const localX = interior.position.x - island.x, localZ = interior.position.z - island.z;
        const [width, depth] = interiorFloorSize(interior.userData);
        paving.ensure(island.id);
        setInteriorGroundOpening(grounds.get(island.id),
          [localX - width / 2, localZ - depth / 2, localX + width / 2, localZ + depth / 2]);
        interior.userData.groundOpening = island.id;
      }
      controls.maxZoom = (room ? 34 : 26) * focusScale;
      if(interior.userData.setNight)interior.userData.setNight(+!!nightActive);
      else setNightLights(interior, Boolean(nightActive));
      landmarks.traverse(part => { if (part.userData.exterior === id) part.visible = false; });
      scene.add(interior);
      scenery.visible = false;
      shadowDirty = true;
    }
    const landmark = floor === null && id === 'tower';
    const facade = floor === null;
    // Look over the pavilion roof to keep the reading garden's steps in view.
    const framing = room ? new THREE.Vector3(22, 89, 106) : landmark ? new THREE.Vector3(18, 61, 114) :
      id === 'garden' ? new THREE.Vector3(13, 152, 70) :
      facade ? new THREE.Vector3(19, 88, 138) : new THREE.Vector3(21, 107, 112);
    const centerX = x + (floor === null && id === 'fire' ? -1.7 : 0);
    const centerY = interior ? interior.userData.floorHeight + .79 : landmark ? (towerTop + 1.6) / 2 :
      island.id === okinawa.id ? groundHeight(...place.local) : 1 + levelFor(id);
    const center = new THREE.Vector3(centerX, centerY, interior?.position.z ?? z);
    if (interior) {
      measureOverview();
      const view = overviewViewport ?? { width: root.clientWidth, height: root.clientHeight, top: 0, bottom: 0 };
      const bounds = interior.userData.size;
      const zoom = THREE.MathUtils.clamp(interiorZoom(bounds, framing, view, baseSize),
        1.6 * focusScale, controls.maxZoom * .84);
      move(readingTarget(center, zoom, view, framing), zoom, !room, framing);
    } else if (id === 'yanbaru') {
      measureOverview();
      const angle = new THREE.Vector3(-48,77,113);
      center.set(island.x-9.1,northHill.deck-.78,island.z-13.28);
      controls.maxZoom = 24 * focusScale;
      const fit = overviewViewport && interiorZoom([11.6,10.3],angle,overviewViewport,baseSize);
      const zoom = THREE.MathUtils.clamp(fit || 10*focusScale,3.4*focusScale,18*focusScale);
      move(readingTarget(center,zoom,overviewViewport,angle),zoom,smooth,angle);
    } else if (id === 'harbor') {
      // Look along the channel so the neighbouring roof and bridge cannot
      // hide the line. Frame the quay and float below the promotions banner.
      measureOverview();
      const angle = new THREE.Vector3(114, 90, 46);
      center.set(island.x - .3, 1.35, island.z + 2.25);
      controls.maxZoom = 15 * focusScale;
      const fit = overviewViewport && interiorZoom([7.6, 11.5], angle, overviewViewport, baseSize);
      const zoom = THREE.MathUtils.clamp(fit || 8 * focusScale, 3.4 * focusScale, 10 * focusScale);
      move(readingTarget(center, zoom, overviewViewport, angle), zoom, true, angle);
    } else if (id === inset.id) {
      measureOverview();
      const angle = new THREE.Vector3(10, 63, 126);
      const zoom = Math.min(3.73 * focusScale, baseSize * Math.min(1, aspect) / 14.25);
      center.y = 2.78;
      center.z -= .68;
      move(readingTarget(center, zoom, overviewViewport, angle), zoom, true, angle);
    } else {
      const recreation = recreationPins[id] !== undefined;
      if ((place.interior || recreation) && !landmark) {
        measureOverview();
        controls.maxZoom = 9 * focusScale;
        center.y += recreation ? 1.95 : 2.3;
        if (id === 'garden') center.z += 1.38;
        const limit = (recreation ? 8.8 : 6.7) * focusScale;
        const zoom = overviewViewport ? Math.max(1.6 * focusScale, Math.min(limit,
          interiorZoom([place.size[0] + 2, place.size[1] + 6], framing, overviewViewport, baseSize))) : 4.6 * focusScale;
        move(readingTarget(center, zoom, overviewViewport, framing), zoom, true, framing);
      } else move(center, 3.4 * focusScale, true, framing);
    }
    if (floor === null) {
      selectedCoast = island;
      walkEntry = id;
    }
  }

  function reset(smooth = true, zoom = controls.minZoom, direction = atlasDirection(aspect)) {
    outwardZoom = null;
    followed = null;
    exitModel(false);
    setMemorial(false);
    clearInterior();
    controls.autoRotate = false;
    active = null;
    for (const marker of markers.values()) marker.classList.remove('selected');
    islandLabelLayout.clear();
    reachedOverviewLimit = zoom === controls.minZoom;
    move(target.clone(), zoom, smooth, direction);
  }

  function beginManualZoom() {
    if (photo || (!interior && !model && !memorial && !westView)) return;
    // A gesture is an explicit interruption of the room's camera animation.
    animation = null;
    outwardZoom ??= camera.zoom;
  }

  function finishManualZoom() {
    const before = outwardZoom;
    outwardZoom = null;
    if ((!interior && !model && !memorial && !westView) || before === null || camera.zoom > overviewZoomStart ||
        (camera.zoom >= before && camera.zoom > controls.minZoom + .0001)) return;
    const direction = camera.position.clone().sub(controls.target);
    reset(true, controls.minZoom, direction);
    onOverview?.();
  }

  const canvas = renderer.domElement;
  const projected = new THREE.Vector3();
  const gestures = mapGestures(() => { followed = null; }, beginManualZoom);
  function releaseGestures() {
    // A browser may switch tabs without delivering the final pointerup.
    if (!gestures.reset()) return;
    controllingCamera = false;
    controls.disconnect();
    controls.connect(canvas);
    scheduleLabelLayout();
  }
  window.addEventListener('blur', releaseGestures);
  canvas.addEventListener('contextmenu', gestures.ignoreTap);
  canvas.addEventListener('wheel', event => {
    if (event.deltaY > 0) beginManualZoom();
  }, { capture: true, passive: true });
  canvas.addEventListener('pointermove', gestures.move, { capture: true });

  function hitsAt(x, y, rect) {
    pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const roots = [islandGroup, terrain, scenery, walkers.group, extras?.group, satellites, interior, sportPark?.root, relay?.group].filter(object => object?.visible);
    const hits = [];
    for (const entry of raycaster.intersectObjects(roots, true)) {
      let hidden = false, data;
      for (let part = entry.object; part; part = part.parent) {
        if (!part.visible) { hidden = true; break; }
        const tag = part.userData;
        if (!data && (tag.ekiden || tag.sportAt || tag.island || tag.place || tag.bridge || tag.sceneryStaff || tag.walker || tag.person || tag.animal || tag.transport || tag.node !== undefined)) data = tag;
      }
      if (!hidden) hits.push({ entry, data });
    }
    return hits;
  }

  function opaque(entry) {
    const mat = Array.isArray(entry.object.material) ? entry.object.material[entry.face?.materialIndex] : entry.object.material;
    return mat && mat.colorWrite && mat.depthWrite && (!mat.transparent || mat.opacity > .8);
  }

  function animalFraming(position,id) {
    // A slightly raised, front-facing view keeps the bed and patio together.
    const gardenView=id===gardenCat;
    const preferred = gardenView ? new THREE.Vector3(9,101,117) : new THREE.Vector3(15,80,130);
    const aim = position.clone();
    if(!gardenView)aim.y+=.39;
    const up = new THREE.Vector3(0, 1, 0);
    const sight = new THREE.Raycaster();
    for (const yaw of [0, .66, -.66, 1.32, -1.32, 1.98, -1.98, Math.PI]) {
      const framing = preferred.clone().applyAxisAngle(up, yaw);
      const eye = aim.clone().add(framing);
      sight.set(eye, framing.clone().negate().normalize());
      sight.far = framing.length() - .06;
      const blocked = sight.intersectObject(landmarks, true).some(hit => {
        if (!opaque(hit)) return false;
        for (let part = hit.object; part; part = part.parent) if (!part.visible) return false;
        return true;
      });
      if (!blocked) return framing;
    }
    return preferred;
  }

  function visibleResident(hitList, wanted) {
    for (const { entry, data } of hitList) {
      if (!opaque(entry)) continue;
      const person = data?.person ?? data?.animal ?? (data?.walker && entry.instanceId !== undefined ? walkers.pick(entry.instanceId, data.walker) : null);
      if (person && (!wanted || wanted === person)) return person;
      return null;
    }
    return null;
  }

  function nearbyResident(x, y, rect, reach) {
    const near = [];
    for (const { person, point, hidden } of walkers.targets) {
      if (hidden) continue;
      projected.copy(point).project(camera);
      if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) continue;
      const px = rect.left + (projected.x + 1) * rect.width / 2;
      const py = rect.top + (1 - projected.y) * rect.height / 2;
      const distance = Math.hypot(px - x, py - y);
      if (distance <= reach) near.push({ person, px, py, distance, depth: projected.z });
    }
    near.sort((a, b) => a.distance - b.distance || a.depth - b.depth);
    return near.find(mark => document.elementFromPoint(mark.px, mark.py) === canvas &&
      visibleResident(hitsAt(mark.px, mark.py, rect), mark.person))?.person;
  }

  canvas.addEventListener('pointerdown', event => {
    if (gestures.down(event)) animation = null;
  });
  canvas.addEventListener('pointercancel', gestures.cancel);
  canvas.addEventListener('lostpointercapture', gestures.cancel);
  canvas.addEventListener('pointerup', event => {
    if (!gestures.up(event) || photo) return;
    const x = event.clientX, y = event.clientY;
    const rect = canvas.getBoundingClientRect();
    const hitList = hitsAt(x, y, rect);
    const resident = visibleResident(hitList);
    if (resident) { onPerson?.(resident); return; }
    const visible = hitList.find(({ entry }) => opaque(entry));
    if (visible?.data?.sceneryStaff) return;
    const tagged = hitList.find(({ data }) => data && !data.walker && !data.sceneryStaff);
    const direct = tagged?.data;
    if(direct?.ekiden){relay?.open();return;}
    if(direct?.sportAt&&!model&&!interior){
      document.dispatchEvent(new CustomEvent('island-sports',{detail:direct.sportAt(tagged.entry.point,tagged.entry.instanceId)}));
      return;
    }
    if (direct?.node !== undefined) { onNode?.(direct.node); return; }
    if (direct?.place && !model) { onPlace?.(direct.place); return; }
    if (direct?.bridge && !model) { onBridge?.(direct.bridge); return; }
    if (direct?.transport) { onTransport?.(direct.transport, direct.railFacility); return; }
    if (model) return;
    const near = nearbyResident(x, y, rect, event.pointerType === 'touch' ? 22 : 10);
    if (near) { onPerson?.(near); return; }
    if (direct?.island === promoIsland.id) onPlace?.('promo');
    else if (direct?.island === inset.id) onPlace?.(inset.id);
    else if (islandById.has(direct?.island)) onSelect(direct.island);
    else {
      const district = groundById.get(direct?.island);
      if (!district) return;
      const point = tagged.entry.point;
      const distance = item => Math.hypot(point.x - district.x - item.local[0], point.z - district.z - item.local[1]);
      const closest = places.filter(item => item.island === district.id).sort((a, b) => distance(a) - distance(b))[0];
      if (closest) onPlace?.(closest.id);
    }
  });

  renderer.domElement.addEventListener('keydown', event => {
    if (photo?.session.active || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Home' || ['+', '=', '-'].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Home') {
        if (photo) move(photo.center, photo.zoom, false, photo.direction);
        else onReset?.();
      }
      else zoomBy(event.key === '-' ? 1 / 1.24 : 1.24);
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const axis = new THREE.Vector3(0, 1, 0);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const direction = camera.position.clone().sub(controls.target).applyAxisAngle(axis, event.key === 'ArrowLeft' ? .14 : -.14);
      move(controls.target.clone(), camera.zoom, false, direction);
    } else {
      const direction = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(direction);
      spherical.phi = THREE.MathUtils.clamp(spherical.phi + (event.key === 'ArrowUp' ? -.10 : .10), .14, controls.maxPolarAngle);
      move(controls.target.clone(), camera.zoom, false, new THREE.Vector3().setFromSpherical(spherical));
    }
  });
  controls.addEventListener('start', () => { controllingCamera = true; scheduleLabelLayout(); });
  controls.addEventListener('end', () => { controllingCamera = false; scheduleLabelLayout(); });
  controls.addEventListener('change', scheduleLabelLayout);
  reset(false, 1);
  resize();
  // The base map is interactive independently of the last GLB download.
  // Refresh paused views as well once all background attachments have settled.
  const ready = Promise.allSettled([transit.ready, sky.ready, marine.ready, weather.ready, walkers.ready,
    plazaBoard.ready, beachReady, alishan?.userData.railReady])
    .then(() => { shadowDirty = true; primeLife = true; invalidate(); });
  let sceneVisible = true;
  let nearArt = false, overviewPeople=false;
  const peopleView = new THREE.Frustum(), viewProjection = new THREE.Matrix4();
  function advanceTransit(railSeconds,tripSeconds){
    transit.bay.setEpoch(residentClock?.epoch);
    transit.update(activitySeconds,railSeconds,tripSeconds,isReduced);
    // Start a still tour with a vista rather than a close wall. If motion
    // is disabled during a ride, keep its exact position.
    const stillStart = isReduced && !activitySeconds;
    wulaiCabin?.userData.move(residentClock ? railSeconds : stillStart ? 19 : activitySeconds);
    forestTrain?.(residentClock ? forestService(railSeconds) : stillStart ? 51 : activitySeconds);
  }

  const gardenTarget=new THREE.Vector3();
  function isRunner(id){return typeof id==='string'&&id.startsWith('ekiden-');}
  function followLimit(id){return isRunner(id)?15:id===gardenCat?32:8.6;}
  function trackingPoint(id) {
    if(isRunner(id))return relay?.cast.targets[Number(id.slice(7))];
    if(id===gardenCat){
      gardenTarget.copy(walkers.lookup(id));
      gardenTarget.y+=.47;
      return gardenTarget;
    }
    return transit.followPoint(id) ?? walkers.social(id)?.focus ?? walkers.lookup(id);
  }

  let relay,season=0,revision=0,nextDayCheck=0;
  function visitRelay(team,stop){
    if(!relay)return;
    if(team===null&&stop===undefined){reset();return;}
    const islandFocus=stop===-1&&(handset.matches||banner?.hidden?new THREE.Vector3(33,4.7,108):new THREE.Vector3(33,9.25,103.2));
    const point=islandFocus||(team===null?relay.cast.endpoints[stop]:relay.cast.targets[team]);
    if(!point)return;
    controls.autoRotate=false;
    followed=team===null?null:'ekiden-'+team;
    controls.maxZoom=(followed?followLimit(followed):4.8)*focusScale;
    const framing=relay.stops[stop]==='hakone'?new THREE.Vector3(-132,81,54):new THREE.Vector3(22,109,125);
    const zoom=followed?10:stop===-1?(handset.matches?1.78:banner?.hidden?2.68:2.06):4.7;
    move(point.clone(),zoom*focusScale,true,framing);
  }
  function checkRelay(wall){
    nextDayCheck=wall+1000;
    const today=raceDay(wall);
    if(today===season)return;
    season=today;
    const attempt=++revision;
    if(relay){
      if(isRunner(followed))reset(false);
      if(isRunner(photo?.followed))photo.followed=null;
      relay.dispose();relay=null;invalidate();
    }
    if(!today)return;
    Promise.all([import('./ekiden.js'),today>1?import('./ekiden-hill.js'):null,today>1?import('./ekiden-island.js'):null])
      .then(([{buildRelay},hill,island])=>{
        if(attempt!==revision)return;
        if(raceDay(Date.now())!==today){season=0;nextDayCheck=0;return;}
        relay=buildRelay(today,{scene,map,visit:visitRelay},hill,island);
        invalidate();
      }).catch(error=>{
        if(attempt===revision){season=0;nextDayCheck=Date.now()+30000;}
        console.warn('Relay unavailable',error);
      });
  }
  let sportPark,parkLoading;
  function ensurePark(){
    return parkLoading??=import('./play/district.js').then(({district})=>{
      sportPark=district(scene,beach,invalidate);
      invalidate();
      return sportPark;
    }).catch(error=>{parkLoading=null;throw error;});
  }
  function playWeather(){
    return {night:!!nightActive,rain:!!wetWeather(weatherNow),wind:Math.min(1.35,(weatherNow?.wind??8)/28)};
  }
  function renderFrame(time) {
    // The modal has its own demand-rendered canvas. Avoid drawing two worlds.
    if(document.getElementById('island-studio')?.open){lastFrame=time;return;}
    const deadline = frameDeadline(time, nextFrame, budget.interval);
    if (deadline === null) return;
    nextFrame = deadline;
    let followBlend=1;
    if (animation) {
      const t = Math.min(1, (time - animation.start) / animation.duration);
      followBlend = animation.sample(t,camera);
      controls.target.lerpVectors(animation.targetFrom, animation.targetTo, followBlend);
      camera.position.add(controls.target);
      camera.updateProjectionMatrix();
      if (t === 1) animation = null;
      scheduleLabelLayout();
    }
    if (satellites && !isReduced && bloomStart !== null) {
      if (unfoldExhibits(satellites.children, time - bloomStart)) bloomStart = null;
      invalidateView();
    }
    const frame = Math.min(.08, Math.max(0, (time - (lastFrame || time)) * .001));
    lastFrame = time;
    const film=photo?.session.showcase;
    if(film && !document.hidden && film.step(time))invalidate();
    const running = !paused && !isReduced && !document.hidden && !film?.paused;
    let walker=photo?.session.walking;
    if(photo?.session.flight && !document.hidden && photo.session.flight.step(frame,isReduced))invalidate();
    const wall=Date.now();
    if(wall>=nextDayCheck||wall<nextDayCheck-30000)checkRelay(wall);
    if(relay){
      const outside=!(memorial||model||interior||westView);
      relay.frame(wall,activitySeconds,outside,outside&&!photo,running,nightActive);
    }
    const activePlay=photo?.direct?.play??walker?.play;
    if(activePlay&&(activePlay.ended||activePlay.paused)&&!sceneDirty)return;
    if(activePlay&&!document.hidden)invalidate();
    else if(walker&&!walker.playOpen&&!document.hidden&&walker.step(frame,isReduced))invalidate();
    // A stationary view still accepts keyboard, wheel and touch input. The
    // controls' change listener schedules a redraw if damping moves the camera.
    if (!running && !sceneDirty && !primeLife && !animation && !screen.playing &&
        !controllingCamera && outwardZoom === null && !controls.autoRotate) {
      if (controls.enableDamping) controls.update(frame);
      return;
    }
    if (running || sceneTime === undefined) sceneTime = Date.now();
    const clockNow = sceneTime, minute = Math.floor(clockNow / 60_000);
    if (!memorial && clockMinute !== minute) {
      clockMinute = minute;
      updateSky(clockNow);
    }
    if (running) {
      activitySeconds += frame;
      if (pendingLife) {
        useLife(pendingLife.data, pendingLife.skew);
        pendingLife = undefined;
        primeLife = true;
      }
    }
    const shot = photo?.session.active || activePlay ? photo.session : null;
    // A self-contained room needs only its own lights and geometry. Keep
    // the original camera, GPU context, pixel ratio and saved street position.
    if(activePlay?.scene){
      const game=activePlay;
      if(!document.hidden)game.step(frame);
      game.aim(shot.view,shot.focus,aspect);
      renderer.render(game.scene,shot.view);
      game.afterDraw(renderer.domElement);
      sceneDirty=false;
      return;
    }
    const now = clockNow + (residentClock?.skew ?? 0);
    const trip = !memorial && residentClock && activeTrip(residentClock.epoch, residentClock.travelEpoch, originalResidents.length, now);
    const railSeconds = residentClock ? (now - residentClock.epoch) / 1000 : activitySeconds;
    const tripSeconds = trip ? (now - trip.start) / 1000 : null;
    // The same frame of the train drives the view, culling and station activity.
    const rideAdvanced = shot && (running || primeLife);
    if (rideAdvanced) advanceTransit(railSeconds,tripSeconds);
    if(shot?.street){
      if(!document.hidden&&!walker?.playOpen)shot.street.tickTransit(railSeconds,paused||isReduced);
      // A door can open on this frame. Use the new observer for the lens,
      // sound and lift controls, including on a return from the background.
      walker=shot.walking;
    }
    if(activePlay){
      if(walker?.avatar&&!activePlay.usesStreetAvatar)walker.avatar.group.visible=false;
      if(!document.hidden)activePlay.step(frame);
      activePlay.aim(shot.view,shot.focus,aspect);
    }else if(shot){
      shot.view.far=950;
      shot.aim(activitySeconds,aspect,sky.direction);
    }
    const frameFocus = shot?.focus ?? controls.target;
    const eye = shot?.view ?? camera;
    const detailScale = shot?.scale ?? camera.zoom / focusScale;
    sportPark?.update(frameFocus,detailScale,!!(model||interior||memorial),activitySeconds,!running,activePlay,playWeather(),!photo);
    // Give close models a separate exit threshold during pinch and wheel zoom.
    nearArt = !model && !interior && detailScale >= (nearArt ? 2.2 : 2.4);
    eye.updateMatrixWorld();
    peopleView.setFromProjectionMatrix(viewProjection.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    if (exhibits.pending && !memorial && !model && !interior && peopleView.intersectsSphere(overseasBounds)){
      if(handset.matches)exhibits.request(peopleView);
      else prepareOverseas();
    }
    const allowMapDetail=!photo&&!model&&!interior&&!walker&&quality!=='ultra'&&quality!=='fine';
    overviewPeople=allowMapDetail&&detailScale<(overviewPeople?1.58:1.34);
    if (walkers.showDetails(frameFocus, nearArt, followed, peopleView, handset.matches&&allowMapDetail,overviewPeople)) primeLife = true;
    if (!extras && !memorial && (camera.zoom>1.12 || model || interior || shot)) loadCast(time);
    const localRoles = !model && !interior && detailScale >= (extras?.group.visible ? 1.55 : 1.72);
    const cutaway=interior?.userData.staffFloor>0?null:interior?.userData.cutaway;
    const roomCast=interior && !interior.userData.occupant && !interior.userData.room &&
      placesById.get(cutaway)?.island;
    const showCast = Boolean(!memorial && (roomCast || localRoles || model));
    const predictedScale=animation?animation.zoomTo/focusScale:detailScale;
    anticipate(time,frameFocus,predictedScale,animation?.targetTo,
      !onFirstFrame && !model && !interior && !photo && !memorial && predictedScale>=1.52 && !navigator.connection?.saveData);
    schoolView(!walker && !interior && !model && nearArt);
    const wholeCity = !memorial && !interior && !model && !lessonRoom?.visible;
    showBatches(wholeCity,walker?.openBuilding==='campus'?'soochow':walker?.openBuilding?walker.area:null);
    rooms.update(interior,frameFocus,detailScale,activitySeconds,nightActive,!running,handset.matches,!model&&!memorial&&!westView&&!walker?.openBuilding);
    if (extras?.showDetails(peopleView, frameFocus, showCast, model || roomCast,cutaway)) primeLife = true;
    if (!memorial && (primeLife || (running && (nearArt || activitySeconds - lastActivityUpdate >= .030)))) {
      const liftFrame = activitySeconds - lastActivityUpdate;
      lastActivityUpdate = activitySeconds;
      if (!rideAdvanced) advanceTransit(railSeconds,tripSeconds);
      walkers.update(activitySeconds, now, isReduced, !nightActive && (weatherNow?.cloud ?? 0) < 80 ? sky.direction : null, walker, extras?.neighbours);
      // Only sample an active, synchronised simulation. Never infer the
      // time while the app was closed, a tab was hidden or a photo staged.
      if (residentClock && !photo && !document.hidden && (!paused || isReduced) &&
          (now-lastObserved>=1500 || now<lastObserved)) {
        walkers.recordDay(now,seasons.group);
        lastObserved=now;
      }
      if (running || dutySeconds === undefined) dutySeconds = railSeconds;
      if(plazaBoard.sequence!==noticeSequence){
        noticeSequence=plazaBoard.sequence;noticeAt=activitySeconds;
      }
      if (hillLift && localRoles && frameFocus.distanceToSquared(pointOnHill)<1600)
        hillLift.position.set(...liftPosition(activitySeconds,isReduced));
      activitySignals.now=photo ? exposureTime : clockNow;
      activitySignals.positions=walkers.positions;
      clinic.group.visible=localRoles && !interior;
      if(clinic.group.visible)clinic.update(railSeconds,isReduced,nightActive);
      localTraffic.update(railSeconds,localRoles && !interior && !memorial,peopleView,walkers.positions,extras?.positions,isReduced,nightActive);
      activitySignals.night=nightActive;
      activitySignals.rain=air.wet;
      activitySignals.temp=photo?.season && photo.season!=='auto'?undefined:weatherNow?.temp;
      activitySignals.season=air.season;
      activitySignals.wind=weatherNow?.wind??0;
      activitySignals.railTime=residentClock ? forestService(railSeconds) : activitySeconds;
      activitySignals.notice=1-THREE.MathUtils.smoothstep(activitySeconds-noticeAt,.9,2.65);
      extras?.update(dutySeconds, isReduced, tripSeconds,activitySignals);
      updateDoors(extras?.positions.length ? walkers.positions.concat(extras.positions) : walkers.positions, running ? frame : 0, isReduced || !nearArt, activitySignals.now);
      if(walker?.area!=='civic-services-island')syncCivicLift(walkers.positions, running ? frame : 0, isReduced || !nearArt);
      if (nightActive && lastHomeLight !== Math.floor(now / 500)) {
        lastHomeLight = Math.floor(now / 500);
        updateWindows(isReduced ? 0 : minute, residentClock ? id => walkers.atHome(id, now) : null,
          Math.floor(activitySignals.now / 60000));
      }
      if (interior?.userData.occupant) {
        const action = walkers.atHome(interior.userData.occupant.id, now);
        const status = walkers.social(interior.userData.occupant.id)?.label ?? action ?? 'away';
        if (residentClock && interior.userData.action !== status) {
          interior.userData.action = status;
          onHomeActivity?.(interior.userData.occupant, interior.userData.action);
        }
        const lit = Boolean(nightActive && action && action !== 'sleep');
        if (interior.userData.lit !== lit) {
          if(interior.userData.setNight){
            if(!interior.userData.lighting||interior.userData.lighting==='auto')interior.userData.setNight(nightActive?(lit?1:.65):0);
          }else setNightLights(interior, lit);
          interior.userData.lit = lit;
        }
      }
      if (scenery.visible) {
        commuters?.update(localRoles, peopleView, frameFocus, railSeconds, tripSeconds, isReduced, wetWeather(weatherNow), walkers.westRides,residentClock?.epoch,walkers.railBookings,walker);
        offshore.update(activitySeconds, isReduced);
        marine.update(activitySeconds, isReduced);
        flags.update(activitySeconds, isReduced);
      }
      if(!walker)bridges.syncLifts(walkers.positions, isReduced ? Infinity : liftFrame);
      if (!isReduced) weather.update(activitySeconds);
      if (waterfall) waterfall.time.value = isReduced ? 0 : activitySeconds;
      primeLife = false;
      invalidate();
    }
    garden.frame(eye,frameFocus,nearArt && !memorial && !walker?.openBuilding,activitySeconds,isReduced,nightActive,walkers.gardenPet,weatherNow?.temp);
    walker?.tickNeighbours?.(time*.001);
    if(walker && sceneDirty){
      bridges.syncLifts(walkers.positions,frame,walker.feet);
      transit.bay.setWalkViewer(walker.area==='west-bay'?walker.feet:null);
      if(walker.area==='civic-services-island')syncCivicLift([walker.feet,...walkers.positions],frame,isReduced);
      if(hillLift && walker.hillRide!==null){
        const [x,y,z]=liftPosition(0),[dx,dy]=liftPosition(15);
        hillLift.position.set(THREE.MathUtils.lerp(x,dx,walker.hillRide),THREE.MathUtils.lerp(y,dy,walker.hillRide),z);
      }
    }
    if (followed && running) {
      const point = trackingPoint(followed);
      if (point) {
        // The subject can move many metres during a camera approach. Aim
        // at the current frame before the approach ends to avoid a final snap.
        if(animation)followTarget.lerpVectors(animation.targetFrom,point,followBlend);
        else followTarget.copy(point);
        delta.copy(followTarget).sub(controls.target);
        if (delta.lengthSq() > .0001) {
          camera.position.add(delta);
          controls.target.copy(followTarget);
          scheduleLabelLayout();
        }
      }
    }
    controls.update(frame);
    finishManualZoom();
    const boardDistance = Math.hypot(controls.target.x - plazaBoard.group.position.x, controls.target.z - plazaBoard.group.position.z);
    plazaBoard.update(frame, !running || isReduced || Boolean(interior || model) || camera.zoom / focusScale < 1.35 || boardDistance > 34);
    const atOverviewLimit = !interior && !model && camera.zoom <= controls.minZoom + .0001;
    if (atOverviewLimit && !reachedOverviewLimit && !animation) {
      followed = null;
      camera.position.add(delta.copy(mapTarget).sub(controls.target));
      controls.target.copy(mapTarget);
      scheduleLabelLayout();
    }
    reachedOverviewLimit = atOverviewLimit;
    // Local switches affect only the cutaway. Apply after automatic night
    // and occupancy changes, including when the simulation is paused.
    const lighting=interior?.userData.lighting;
    if(lighting&&lighting!=='auto'&&!interior.userData.setNight){
      const lamp=interior.children.find(part=>part.isPointLight);
      if(lamp && lamp.visible!==(lighting==='read'))setNightLights(interior,lighting==='read');
    }
    if (transit.bay.setFollowing(followed === 'west-bus')) shadowDirty = labelsDirty = sceneDirty = true;
    const ear = walker?.feet ?? (shot ? eye.position : frameFocus);
    const insideRoom = Boolean(interior || walker?.insideRoom);
    listener.x = ear.x;
    listener.z = ear.z;
    listener.rightX = eye.matrixWorld.elements[0];
    listener.rightZ = eye.matrixWorld.elements[2];
    listener.inside = insideRoom;
    listener.quiet = Boolean(memorial || model);
    listener.scale = shot ? detailScale : camera.zoom <= 1.12 ? 1 : detailScale;
    listener.wind = weatherNow?.wind ?? 7;
    listener.rain = air.wet ? Math.min(1,.64+(weatherNow?.rain ?? 0)*.06) : 0;
    listener.night = nightActive;
    audio.update(walker?.feet ?? controls.target, walker ? detailScale : camera.zoom <= 1.12 ? 1 : detailScale,
      !memorial && !insideRoom && !model, followed === 'rail', listener);
    if (climber) {
      const { x, z } = controls.target;
      const nearTower = !model && !interior && camera.zoom / focusScale >= 2.6 &&
        Math.hypot(x - towerIsland.x - shaftX, z - towerIsland.z - shaftZ) < 26;
      if (nearTower) {
        if (climbStart === undefined) { climbStart = activitySeconds; invalidate(); }
        if (sceneDirty) climber.userData.pose(activitySeconds - climbStart, isReduced);
      } else if (climbStart !== undefined) {
        climbStart = undefined;
        climber.visible = false;
        invalidate();
      }
    }
    if (screen.playing && !document.hidden) invalidate();
    if (!sceneDirty) return;
    const exploring = !(interior || model || memorial || photo || westView || animation);
    nearby?.(exploring ? frameFocus : null, detailScale, walkers.targets, followed, nearbyHint);
    if (!animation) nearbyHint = null;
    if (interior) {
      const { x, z } = interior.position;
      const dx = camera.position.x - x, dz = camera.position.z - z;
      turnRoom(interior.userData.cutWalls,dx,dz);
    }
    const preserveDetail=Boolean(interior||model||photo||quality==='ultra');
    showDetail(detailScale,preserveDetail);
    showPropDetail(detailScale,!allowMapDetail||!!followed);
    showRailDetail(detailScale,!allowMapDetail);
    // Following a resident opens a hole in walls. Never let those walls
    // hide another object when the opening, cutaway or photo lens is active.
    const packedCity=wholeCity && !walker && !followed && !shot && !photo;

    const close = detailScale >= 2.55;
    const still = isReduced || memorial || Boolean(interior || model);
    if(gallery.visible)exhibition?.update(activitySeconds,nightActive?1:0,still||paused);
    const automatic = handset.matches && quality === 'auto';
    const level = automatic ? pacing.sample(time, budget.interval, running && !still && !photo && !onFirstFrame) : 0;
    daylight.frame(activitySeconds, still, close, frameFocus, smallViewport.matches || handset.matches);
    weather.precipitation(activitySeconds, frameFocus, detailScale, still, level>0 && !close);
    breeze.update(activitySeconds, weatherNow, still);
    windowTime.value = still ? 0 : activitySeconds;
    if (scenery.visible) trade.update(photo ? exposureTime : clockNow,activitySeconds,still,eye,frameFocus,detailScale,air.wet,dutySeconds,air.season);
    if (scenery.visible) coastalLife.update(isReduced ? 0 : activitySeconds, frameFocus,
      detailScale, nightActive, air.wet, photo?.direct?.fishingShore??walker?.fishingShore);
    if (scenery.visible) ridgeSun.frame(frameFocus,detailScale,quality);
    if (scenery.visible) ridgeLife?.update(activitySeconds,frameFocus,detailScale,nightActive,air.wet,still);
    const wetness = showPavementDetails(interior ? 0 : THREE.MathUtils.smoothstep(detailScale, 1.65, 2.85), Boolean(interior || model), air, clockNow, Boolean(photo && !walker), activitySeconds, still);
    streetLights.wetness(wetness);
    streetLights.signs(walker?.feet ?? frameFocus, air.dark, exposureTime,
      close && !model && !interior && !memorial, Boolean(walker?.insideRoom));
    if (!shot) frameCamera();
    mobileDetail(handset.matches,detailScale,preserveDetail,packedCity,true,camera);
    paving.beforeDraw(eye);
    for (const item of streetEdges) {
      const { island } = item;
      const distance = Math.hypot(island.x - frameFocus.x, island.z - frameFocus.z);
      const active = close && !interior && !model && (!memorial || island.id === memorialId) && distance < island.radius + 27;
      if (active && item.create) {
        item.edges = item.create();
        item.create = null;
        shadowDirty = true;
      }
      if (item.edges) item.edges.visible = active;
    }
    focusArtLight(frameFocus, close && !model && !interior, handset.matches);
    const compact = smallViewport.matches;
    const nativeRatio = resolution(quality, compact, close, Boolean(interior), devicePixelRatio, area);
    const ratio = overviewRatio(nativeRatio, level, close || nearArt || Boolean(followed));
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    const shadow = close && budget.shadow > 0;
    if (shot || labelsDirty || shadowDirty) streetLights.focus(frameFocus, nightActive, close && !interior, handset.matches);
    if (sun.castShadow !== shadow || shadow && (shadowDirty || shadowCenter.distanceToSquared(frameFocus) > 4 ||
        shadowDue(activitySeconds,lastShadow,compact,running && !still,level))) {
      sun.castShadow = shadow;
      renderer.shadowMap.enabled = shadow;
      if (shadow) {
        lastShadow = activitySeconds;
        alignShadow(shadowCenter,frameFocus,daylightDirection,budget.shadow);
        sun.target.position.copy(shadowCenter);
        sun.position.copy(shadowCenter).add(daylightDirection);
        renderer.shadowMap.needsUpdate = true;
        shadowDirty = false;
      }
    }
    sky.group.position.set(frameFocus.x, 0, frameFocus.z);
    revealResident(followed && !photo && !interior && !model && !memorial && walkers.lookup(followed),camera,renderer.domElement);
    scene.fog.near = shot ? Math.max(7,eye.position.distanceTo(frameFocus)*.86) : camera.position.distanceTo(controls.target) + (interior || model ? 100 : air.fogNear);
    scene.fog.far = scene.fog.near + air.fogRange;
    ocean.selectCoast(photo || memorial || interior || model || followed ? null : pointedCoast ?? selectedCoast,
      pointedCoast || (animation && !isReduced) ? .83 : .38);
    // The opaque sea covers every ray only in a checked overhead view.
    // Keep celestial models independent and restore the dome before even
    // one corner of the view can see the horizon.
    const seaFillsView = ocean.frame(isReduced || memorial ? 0 : activitySeconds, eye,
      close && !interior, scene.fog, handset.matches, packedCity && !close);
    sky.dome.visible = !seaFillsView || Boolean(photo);
    if(shot?.highland){
      if(!panorama){panorama=cloudSea();scene.add(panorama.mesh);}
      panorama.show(eye.position,air,sky.direction);
    } else if(panorama) panorama.mesh.visible=false;
    streetLights.view(photo || shot || interior || model || !streetLights.group.visible ? null : eye,
      packedCity && !close && !shadow);
    if(onFirstFrame)prelink(scene);
    const light=walker?.play&&!walker.play.usesStreetAvatar?null:walker?.lighting;
    try {
      light?.begin(renderer,hemisphere,air,wetness,walker,frame,still||paused);
      if (photo?.save) {
        const done = photo.save;
        photo.save = null;
        const draw=lens=>photo.depth ? photo.lens.render(scene,lens,frameFocus,photo.depth) : renderer.render(scene,lens);
        printPhoto(renderer,eye,lens=>shot ? shot.paint(()=>draw(lens)) : draw(lens),photo.print,done);
      } else if(shot)shot.paint(()=>photo.depth ? photo.lens.render(scene,eye,frameFocus,photo.depth) : renderer.render(scene,eye));
      else if (photo?.depth) photo.lens.render(scene, camera, controls.target, photo.depth);
      else renderer.render(scene, camera);
    } finally {
      light?.end();
      activePlay?.afterDraw(renderer.domElement);
    }
    screen.project(camera, overviewViewport, !photo && !memorial && !interior && !model, (x, y) => {
      const rect = root.getBoundingClientRect();
      return hitsAt(rect.left + x, rect.top + y, rect).find(({ entry }) => opaque(entry))?.data?.place === 'promo';
    });
    // The camera tray hides every HTML map pin. Skip the entire CSS2D
    // traversal and collision layout until endPhoto invalidates the map.
    if (labelsDirty && !photo) {
      if(compass)compass.style.transform='rotate('+controls.getAzimuthalAngle()+'rad)';
      for (const label of labelGroup.children) {
        const distance = Math.hypot(label.position.x - controls.target.x, label.position.z - controls.target.z);
        if (label.userData.roofHeight) {
          const { normalHeight, roofHeight } = label.userData;
          const near = THREE.MathUtils.smoothstep(camera.zoom / focusScale, 3.45, 5.35);
          label.position.y = THREE.MathUtils.lerp(normalHeight, roofHeight, near);
        }
        const local = label.userData.villageName ? camera.zoom >= 1.16 && distance < 64 :
          label.userData.villageHouse ? camera.zoom / focusScale >= (label.visible ? 4.6 : 4.8) && distance < 10 :
            camera.zoom >= (label.visible ? 1.4 : 1.5) && distance <= (label.visible ? 30 : 26);
        label.visible = labelVisible && !interior && !westView &&
          !(label.userData.westBay && followed === 'west-bus') && (label.userData.permanent || local);
      }
      labelRenderer.render(scene, camera);
      if (labelVisible && labelGroup.visible && !model && !interior && !westView) islandLabelLayout.position(camera, labelGroup.children, camera.zoom, labelLayoutDue);
      else islandLabelLayout.clear();
      labelLayoutDue = false;
      onZoom?.(Math.round(camera.zoom * 100));
    }
    if (labelsDirty) {
      labelsDirty = false;
      // Keep the free-camera slider in sync with pinch, wheel and keyboard zoom.
      if (photo?.onMagnification && !shot && photo.lastZoom !== camera.zoom) {
        photo.lastZoom = camera.zoom;
        photo.onMagnification(camera.zoom/photo.zoom,controls.minZoom/photo.zoom,controls.maxZoom/photo.zoom);
      }
    }
    sceneDirty = false;
    if (onFirstFrame) {
      onFirstFrame();
      onFirstFrame = null;
      setTimeout(()=>ensurePark().catch(()=>{}),350);
      paving.afterDraw();
      void prepareGallery();
    }
  }
  renderer.setAnimationLoop(renderFrame);
  return {
    observeStreet(id,[x,z]){
      const island=groundById.get(id);
      if(!island||id===memorialId)return;
      followed=null;
      setMemorial(false);
      measureOverview();
      const direction=id==='gender'||id==='housing'?new THREE.Vector3(-4.5,10.95,7.5):new THREE.Vector3(2.7,8.95,10);
      const center=new THREE.Vector3(island.x+x,2.05,island.z+z);
      controls.maxZoom=24*focusScale;
      const fit=overviewViewport && interiorZoom([8,7],direction,overviewViewport,baseSize);
      const zoom=THREE.MathUtils.clamp(fit||10*focusScale,3.4*focusScale,19*focusScale);
      move(readingTarget(center,zoom,overviewViewport,direction),zoom,true,direction);
    },
    focus, reset, focusPlace, enterCabin, clearInterior, enterModel, exitModel, replay, setMemorial, ready,
    setQuality(value) {
      const name = qualityName(value);
      if (name === quality) return;
      quality = name;
      pacing.reset();
      budget = renderBudget(name, smallViewport.matches);
      // Three creates a shadow target once. Drop it before changing resolution.
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(budget.shadow || 1024);
      shadowDirty = true;
      nextFrame = 0;
      invalidateView();
    },
    setVisible(visible) {
      if (sceneVisible === visible) return;
      sceneVisible = visible;
      photo?.session.showcase?.resetClock();
      pacing.reset();
      if (!visible) releaseGestures();
      nextFrame = lastFrame = 0;
      if (visible) primeLife = true;
      renderer.setAnimationLoop(visible ? renderFrame : null);
      if (visible) invalidateView();
    },
    audio: {
      setMode(value) { audio.setMode(value); if (value==='nature') screen.mute(); },
      setMuted(value) { audio.setMuted(value); if (value) screen.mute(); },
      setVisible: audio.setVisible,
      start() { audio.start(); screen.resume(); }
    },
    focusBridge(id) {
      const center = bridgeAnchors.get(id);
      if (!center) return;
      followed = null;
      exitModel(false);
      clearInterior();
      move(center.clone(), 3.0 * focusScale, true, offset.clone());
    },
    focusOkinawa() {
      followed = null;
      exitModel(false);
      clearInterior();
      const fit = Math.min(baseSize * Math.min(1, root.clientWidth / root.clientHeight) / 33, 2.6 * focusScale);
      move(new THREE.Vector3(okinawa.x, 1, okinawa.z), fit, true, offset.clone());
    },
    focusVillage(region = false) {
      followed = null;
      exitModel(false);
      clearInterior();
      const width = root.clientWidth, height = root.clientHeight;
      const villageView = { top: overviewViewport?.top ?? 0, bottom: overviewViewport?.bottom ?? 0 };
      const available = Math.max(.58, 1 - (villageView.top + villageView.bottom) / height);
      if (region) {
        const center = new THREE.Vector3((village.x + okinawa.x) / 2 - 3, 1, (village.z + okinawa.z) / 2 + 4);
        const fit = Math.min(1.88 * focusScale, baseSize * Math.min(available, width / height) / 64);
        move(readingTarget(center, fit, villageView), fit, true, offset.clone());
      } else {
        const center = new THREE.Vector3(village.x, 1.2, village.z);
        const fit = Math.min(3.8 * focusScale, baseSize * Math.min(available, width / height) / 20);
        move(readingTarget(center, fit, villageView), fit, true, offset.clone());
      }
    },
    focusMagician() {
      if (!magicianAt) return;
      followed = null;
      exitModel(false);
      clearInterior();
      const zoom = 9.2 * focusScale;
      controls.maxZoom = zoom;
      move(magicianAt.clone().add(new THREE.Vector3(0, 1.40, 0)), zoom, true, new THREE.Vector3(29, 48, 82));
    },
    focusDuckDock() {
      followed = null;
      exitModel(false);
      clearInterior();
      move(new THREE.Vector3(duckStops.campus.shore[0], 1.35, duckStops.campus.shore[1]), 4.0 * focusScale, true, offset.clone());
    },
    get zoomLevel() { return Math.round(camera.zoom * 100); },
    setPromotion(item, options) { screen.show(item, options); },
    setPlazaPosts(entries) { plazaBoard.show(entries); },
    get venueTime() { return photo ? exposureTime : sceneTime; },
    get simulationNow() { return sceneTime == null ? null : sceneTime + (residentClock?.skew ?? 0); },
    get westBus() {
      return { ...transit.bay.state, paused: paused || isReduced || memorial };
    },
    focusWestBay(open) {
      followed = null;
      exitModel(false);
      setMemorial(false);
      clearInterior(true);
      westView = true;
      onInterior?.(true);
      transit.bay.setOpen(open);
      primeLife = shadowDirty = labelsDirty = true;
      controls.maxZoom = 12 * focusScale;
      measureOverview();
      const view = overviewViewport ?? { width: root.clientWidth, height: root.clientHeight, top: 0, bottom: 0 };
      const direction = open ? new THREE.Vector3(9, 98, 48) : new THREE.Vector3(18, 47, 77);
      const center = new THREE.Vector3(-72.05, open ? 2.3 : 3.5, 28.85);
      const zoom = THREE.MathUtils.clamp(interiorZoom([18, 15], direction, view, baseSize), 1.65 * focusScale, controls.maxZoom);
      move(readingTarget(center, zoom, view, direction), zoom, true, direction);
      invalidateView();
    },
    async exhibit(id,focus=true) {
      const mounted=exhibition??await prepareGallery();
      if(!mounted)return false;
      mounted.select(id,isReduced||paused);
      if(!focus||photo)return true;
      followed=null;
      exitModel(false);
      clearInterior();
      setMemorial(false);
      measureOverview();
      const direction=new THREE.Vector3(17,29,35);
      const view=overviewViewport??{width:root.clientWidth,height:root.clientHeight,top:0,bottom:0};
      const zoom=THREE.MathUtils.clamp(interiorZoom([22,18],direction,view,baseSize),1.8*focusScale,controls.maxZoom);
      const center=new THREE.Vector3(observatory.x,4,observatory.z);
      move(readingTarget(center,zoom,view,direction),zoom,true,direction);
      selectedCoast = observatory;
      walkEntry = observatory.id;
      return true;
    },
    focusPromo() {
      followed = null;
      exitModel(false);
      clearInterior();
      measureOverview();
      const direction = new THREE.Vector3(15, 33, 94);
      const zoom = 3.8 * focusScale;
      const center = new THREE.Vector3(promoIsland.x, promoDisplay.y - 1.10, promoIsland.z);
      move(readingTarget(center, zoom, overviewViewport, direction), zoom, true, direction);
    },
    social(id) { return walkers.social(id); },
    parking:walkers.parking,
    transferring: walkers.transferring,
    residentTrip(id) { return walkers.residentTrip(id); },
    residentMode(id) { return walkers.mode(id); },
    previewOutfit(id, outfit) { walkers.previewOutfit(id, outfit); primeLife = true; invalidate(); },
    get rail() { return { ...transit.rail, passengers: walkers.passengers }; },
    setCollection(id, souvenirs) {
      lifeStates.set(id, { ...lifeStates.get(id), souvenirs });
      refreshHomeDisplay();
    },
    setLife(data) {
      lifeStates = new Map(data.states.map(state => [state.id, state]));
      const skew = data.now - Date.now();
      if (residentClock && (paused || isReduced)) pendingLife = { data, skew };
      else {
        pendingLife = undefined;
        if (!residentClock) sceneTime = Date.now();
        useLife(data, skew);
      }
      primeLife ||= activitySeconds === 0 || !!interior?.userData.occupant;
      refreshHomeDisplay();
      invalidate();
    },
    setProfiles(records) {
      walkers.setProfiles(records);
      const mine=records.find(profile=>profile.mine);
      if(mine?.id!==walkProfile?.id || mine?.outfit!==walkProfile?.outfit || JSON.stringify(mine?.style)!==JSON.stringify(walkProfile?.style)){
        walkProfile=mine;
        refreshWalkAvatar();
      }
      primeLife = true;
      invalidate();
    },
    setCompanions(records) { walkers.setCompanions(records); refreshHomeDisplay(); primeLife = true; invalidate(); },
    get scenicPhotos(){return !interior && !model && !westView && !memorial;},
    beginPhoto(onMagnification) {
      if (memorial || photo) return false;
      photo = {onMagnification,session:photoSession(scene,transit,mountainRides),controlsEnabled:controls.enabled,forecast:weatherNow, synced:followsClock, night:nightActive, time:'auto', sky:'auto', season:'auto', depth:0,
        center:controls.target.clone(), zoom:camera.zoom, direction:camera.position.clone().sub(controls.target),
        followed, selectedCoast, walkEntry, rotating:controls.autoRotate};
      followed = animation = null;
      controls.autoRotate = false;
      invalidateView();
      return true;
    },
    startShowcase(onCut,onState,onFade) {
      if(!photo || !this.scenicPhotos)return;
      const player=createShowcase(showcaseScenes,isReduced || paused,(scene,index)=>{
        this.composePhoto(scene.time,'clear',0,'showcase');
        onCut(scene,index,showcaseScenes.length);
      },onState,onFade);
      photo.session.showcase=player;
      return player;
    },
    composePhoto(time, sky, depth, shot='free', yaw=0, pitch=0, rideView='driver', season='auto') {
      if (!photo) return;
      // Tray resizing already triggers the HUD observer. Avoid a forced
      // browser layout between changing the exposure and the next paint.
      if (photo.shot !== shot) measureOverview();
      photo.shot = shot;
      if(shot==='flight' && this.scenicPhotos){
        photo.session.flight ??= createFlight({map,scene,english,solids:[islandGroup,terrain,streetLights.group],focus:photo.center,direction:photo.direction,invalidate,reduced:isReduced});
      }else if(photo.session.flight){
        photo.session.flight.dispose();
        photo.session.flight=null;
      }
      photo.session.set(this.scenicPhotos ? shot : 'free',yaw,activitySeconds,pitch,rideView);
      if(photo.session.street){
        if(!photo.session.walking)transit.bay.setWalkViewer(null);
        walkers.setStreetVisitor(photo.session.walking || photo.session.street.onBoard ? photo.session.street.avatar.id : null);
        if(!photo.session.walking)photo.session.street.avatar.group.visible=false;
      }
      controls.enabled=photo.controlsEnabled && !photo.session.active;
      const weatherChanged=photo.sky!==sky;
      const lightingChanged=photo.time!==time || weatherChanged || photo.season!==season;
      Object.assign(photo, {time, sky, depth, season});
      primeLife=shadowDirty=true;
      invalidateView();
      if (depth > 0) photo.lens ??= photoLens(renderer);
      if(lightingChanged)refreshExposure(weatherChanged);
    },
    lookAround(yaw,pitch,rideView) {
      if (!photo?.session.active || photo.session.walking) return;
      photo.session.turn(yaw,pitch,rideView);
      invalidate();
    },
    resetFlight(){ photo?.session.flight?.reset();invalidate(); },
    resetLens() {
      if (photo && !photo.session.active) move(photo.center,photo.zoom,false,photo.direction);
    },
    refillBowl(){garden.refill();},
    get playWorld(){return {scene,transit,alishan,ensurePark,weather:playWeather,profile:walkProfile};},
    bindActivity(direct){
      if(!photo)return;
      photo.direct=direct;
      controls.enabled=false;
      walkers.setStreetVisitor(direct.avatar?.id??null);
      primeLife=true;
      invalidate();
    },
    get walkLandmarks(){return landmarks;},
    get walkResidents(){return walkers.targets;},
    get walkPassengers(){return commuters?.contacts;},
    get walkStaff(){return extras?.neighbours;},
    get walkSolids(){return [islandGroup,terrain,streetLights.group];},
    get walkReduced(){return isReduced;},
    get walkEntry(){
      if (followed || memorial || model || interior || westView) return;
      if (walkEntry && (!selectedCoast || animation ||
          Math.hypot(selectedCoast.x-controls.target.x,selectedCoast.z-controls.target.z)<selectedCoast.radius+14)) return walkEntry;
      if (camera.zoom/focusScale<1.6) return;
      // A pan can also frame an island without selecting a nameplate.
      for (const island of mainMapIslands) {
        if (island.id !== memorialId && Math.hypot(controls.target.x-island.x,controls.target.z-island.z)<island.radius)
          return island.id;
      }
    },
    setStreet(controller,createAvatar) {
      if(!photo)return;
      photo.session.street=controller;
      photo.session.createAvatar=createAvatar;
      refreshWalkAvatar();
    },
    redrawStreet(){ if(photo?.direct||photo?.session.walking)invalidate(); },
    streetOverview(finish) {
      // Lift off over the actual exit rather than the original entry point.
      // Escape still returns to the saved map without moving its camera.
      const walker = photo?.session.walking;
      const feet = walker?.feet.clone();
      finish();
      if (feet && !isReduced && !paused) {
        move(feet, 4.1*focusScale, false, offset);
      }
      onReset?.();
    },
    streetGlobe(x,y){
      if(!photo?.session.walking)return false;
      const rect=canvas.getBoundingClientRect();
      pointer.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
      raycaster.setFromCamera(pointer,photo.session.view);
      const sphere=gallery.getObjectByName('observatory-globe');
      return Boolean(sphere&&raycaster.intersectObject(sphere,false).length);
    },
    enableSuites(build){suiteBuilder=build;},
    visitSuite(id){return onVisitSuite?.(id);},
    streetPlace(id){ onPlace?.(id); },
    streetIsland(id){ onSelect(id); },
    setRoomLighting(mode){
      if(!interior?.userData.cutaway)return;
      interior.userData.lighting=mode;
      if(interior.userData.setNight){
        interior.userData.setCurtain(mode==='open'||(mode==='auto'&&!nightActive));
        interior.userData.setNight(mode==='read'?1:mode==='rest'?.65:mode==='open'?0:+!!nightActive);
      }else if(mode==='auto')setNightLights(interior,Boolean(interior.userData.lit??nightActive));
      invalidate();
    },
    get walkNight(){return nightActive;},
    get walkStill(){return paused || isReduced;},
    setPhotoZoom(value) {
      if(!photo)return 1;
      if(photo.session.active){
        const eye=photo.session.view;
        eye.zoom=value;
        eye.updateProjectionMatrix();
      }else{
        photo.lastZoom=undefined;
        camera.zoom=THREE.MathUtils.clamp(photo.zoom*value,controls.minZoom,controls.maxZoom);
        camera.updateProjectionMatrix();
        value=camera.zoom/photo.zoom;
      }
      invalidateView();
      return value;
    },
    takePhoto(format='full', quality='hd', caption='') {
      return new Promise(resolve => {
        if (!photo || photo.save) return resolve(null);
        photo.print = {format,quality,caption};
        photo.save = resolve;
        invalidate();
      });
    },
    endPhoto() {
      if (!photo) return;
      const previous = photo;
      photo = null;
      measureOverview();
      previous.save?.(null);
      controls.enabled=previous.controlsEnabled;
      if(previous.session.street||previous.direct){
        transit.bay.setWalkViewer(null);
        previous.session.street?.avatar?.dispose();
        walkers.setStreetVisitor(null);
        primeLife=shadowDirty=true;
      }
      previous.session.dispose();
      previous.lens?.dispose();
      followed = previous.followed;
      controls.autoRotate = previous.rotating && !isReduced && !paused;
      followsClock = previous.synced;
      if (!followsClock) applyNight(previous.night);
      configureWeather(previous.forecast);
      onDaylight?.(nightActive);
      move(previous.center, previous.zoom, false, previous.direction);
      selectedCoast = previous.selectedCoast;
      walkEntry = previous.walkEntry;
      invalidateView();
    },
    setWeather(data, synced = true) {
      if (photo) {
        photo.forecast = data;
        photo.synced = synced;
        refreshExposure();
      } else {
        followsClock = synced;
        configureWeather(data);
      }
    },
    follow(id) {
      exitModel(false);
      clearInterior();
      const position = trackingPoint(id);
      if (!position) return;
      followed = id;
      const animal = id.startsWith('pet-');
      const framing = animal ? animalFraming(position,id) : offset.clone();
      const character = Boolean(walkers.lookup(id));
      const zoom = (id===gardenCat ? 19 : animal ? 8.6 : character ? 7.7 : id === 'west-bus' ? 4.8 : 3.8) * focusScale;
      if (character) controls.maxZoom = followLimit(id) * focusScale;
      move(position.clone(), zoom, true, framing);
    },
    tunnel() {
      followed = null;
      move(transit.tunnel.clone(), 3.2 * focusScale, true, offset.clone());
    },
    zoom: zoomBy,
    night(on) {
      followsClock = false;
      applyNight(on);
      updateSky(Date.now());
    },
    pause(on) {
      if (paused === on) return;
      paused = on;
      if (on) controls.autoRotate = false;
      primeLife = true;
      invalidate();
    },
    northUp() {
      const direction=camera.position.clone().sub(controls.target);
      direction.z=Math.hypot(direction.x,direction.z);
      direction.x=0;
      move(controls.target.clone(),camera.zoom,false,direction);
    },
    orbit(on) {
      const next = on && !isReduced && !paused;
      if (controls.autoRotate === next) return;
      controls.autoRotate = next;
      scheduleLabelLayout();
    },
    reduce(on) {
      if (isReduced === on) return;
      isReduced = on;
      if(on)photo?.session.showcase?.pause(true);
      offshore.update(activitySeconds, on);
      marine.update(activitySeconds, on);
      primeLife = true;
      controls.enableDamping = !on;
      if (on) {
        controls.autoRotate = false;
        bloomStart = null;
        if (satellites) for (const item of satellites.children) item.scale.setScalar(1);
        if (animation) move(animation.targetTo, animation.zoomTo, false, animation.to.clone().sub(animation.targetTo));
      }
      scheduleLabelLayout();
    },
    labels(on) {
      labelVisible = on;
      if (!on && labelRenderer.domElement.contains(document.activeElement)) renderer.domElement.focus({ preventScroll: true });
      labelRenderer.domElement.hidden = !labelVisible;
      invalidateView();
    },
    refreshLabelLayout: scheduleLabelLayout,
    pinKeyboard(on) {
      pinTabs = on;
      for (const button of visiblePins) button.tabIndex = on ? 0 : -1;
    },
    get active() { return active; }
  };
}

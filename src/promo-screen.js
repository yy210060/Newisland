import { planScale } from './islands.js';
import { t } from './language.js';
import * as THREE from 'three';
import { nightBatch } from './night-lighting.js';
import { createYouTubeBillboard } from './youtube-billboard.js';

export const promoIsland = { id: 'promo-island', x: -20*planScale, z: -44*planScale, radius: 8.6, along: .80, seed: 27, biome: 'plaza' };
export const promoDisplay = { width: 14.60, height: 7.76, y: 6.83, frameWidth: 15.48, top: 11.19 };

export function createPromoScreen(invalidate, onVideo, viewport) {
  const group = new THREE.Group();
  group.position.set(promoIsland.x, 0, promoIsland.z);
  group.userData.place = 'promo';
  const box = (x, y, z, w, h, d, color) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .84 }));
    mesh.position.set(x,y,z);
    group.add(mesh);
  };
  box(0, 1.68, .25, 14.2, .26, 7.25, '#3e5077');
  for (let row = 0; row < 4; row++) box(0, 1.48 + row * .085, 3.91, 12.8, .043, .12, '#597387');
  group.add(nightBatch([{ x: 0, y: 1.835, z: 3.78, w: 12.2, h: .033, d: .07, paint: '#80d8df' }]));
  box(0, promoDisplay.y, 0, promoDisplay.frameWidth, 8.72, .46, '#374e46');
  box(0, promoDisplay.y, .26, 14.84, 7.94, .07, '#122b31');
  for (const x of [-5.93, 5.93]) {
    box(x, 2.38, -.1, .52, 2.72, .56, '#9d8b67');
    box(x, promoDisplay.top + .19, .13, .65, .22, .44, '#e5c588');
    box(x, 1.99, 2.5, 1.57, .40, .58, '#9d8b67');
  }

  function signTexture(title, subtitle, height = 416) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#174a4c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#88a9a1'; ctx.strokeRect(28, 28, 712, height - 56);
    ctx.fillStyle = '#e9d7a9'; ctx.textAlign = 'center'; ctx.font = 'bold 56px sans-serif';
    ctx.fillText(title, 384, 188, 640);
    ctx.fillStyle = '#e8ede2'; ctx.font = '32px sans-serif';
    ctx.fillText(t(subtitle), 384, 257, 640);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  const placeholder = signTexture(t('東吳人權島'), '宣傳看板');
  const material = new THREE.MeshBasicMaterial({ map: placeholder, color: '#fff', toneMapped: false });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  display.position.set(0, promoDisplay.y, .317);
  group.add(display);
  const youtube = createYouTubeBillboard(viewport);

  let revision = 0, video, player, listeners, texture, onFrame, current, options = {};
  let watchdog;
  function fit(map, aspect) {
    const h = Math.min(promoDisplay.height, promoDisplay.width / aspect);
    display.scale.set(h * aspect, h, 1);
    material.map = map;
    material.needsUpdate = true;
    invalidate();
  }
  function clearWatchdog() { clearTimeout(watchdog); }
  function exitVideo() {
    clearWatchdog();
    if (video) {
      listeners.abort();
      if (onFrame !== undefined) video.cancelVideoFrameCallback?.(onFrame);
      video.pause();
      video.removeAttribute('src');
      video.load();
      video = undefined;
    }
    onFrame = undefined;
    texture?.dispose();
    texture = undefined;
  }
  function syncVideo(active) {
    if (!video) return;
    video.loop = options.loop;
    if (options.playing) {
      const media = video;
      if (media.paused && !media.ended) media.play().catch(error => {
        if (active !== revision || !options.playing || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') {
          media.muted = true;
          void media.play().catch(() => {});
        } else options.onError?.();
      });
    } else {
      clearWatchdog();
      video.pause();
    }
  }
  function show(item, playback) {
    options = playback ?? {};
    youtube.show(item?.youtubeId ? item : null, options);
    const key = item ? item.id + ':' + item.version : 'placeholder';
    if (key === current) {
      syncVideo(revision);
      return;
    }
    current = key;
    const active = ++revision;
    exitVideo();
    if (item?.youtubeId) {
      texture = signTexture(item.title, 'YouTube 影片', 432);
      fit(texture, 16 / 9);
      return;
    }
    fit(placeholder, 768 / 416);
    if (!item) return;

    const failed = () => {
      if (revision !== active) return;
      exitVideo();
      fit(placeholder, 768 / 416);
      options.onError?.();
    };
    const waitForData = () => {
      clearWatchdog();
      watchdog = setTimeout(failed, 18_000);
    };

    if (item.kind !== 'video') {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        if (revision !== active) return;
        clearWatchdog();
        texture = new THREE.Texture(image);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        fit(texture, image.naturalWidth / image.naturalHeight);
      };
      image.onerror = failed;
      waitForData();
      image.src = item.poster ?? item.src;
      return;
    }

    if (!player) {
      player = document.createElement('video');
      player.crossOrigin = 'anonymous';
      player.playsInline = true;
      player.preload = 'auto';
      onVideo?.(player);
    }
    video = player;
    player.muted = true;
    listeners = new AbortController();
    const { signal } = listeners;
    player.addEventListener('loadeddata', () => {
      if (revision !== active || video !== player) return;
      clearWatchdog();
      texture = new THREE.VideoTexture(player);
      texture.colorSpace = THREE.SRGBColorSpace;
      fit(texture, player.videoWidth / player.videoHeight);
      function redraw() {
        if (revision !== active || video !== player) return;
        invalidate();
        onFrame = player.requestVideoFrameCallback?.(redraw);
      }
      redraw();
    }, { once: true, signal });
    player.addEventListener('playing', clearWatchdog, { signal });
    player.addEventListener('waiting', () => { if (revision === active && options.playing) waitForData(); }, { signal });
    player.addEventListener('pause', () => { if (revision === active) clearWatchdog(); }, { signal });
    player.addEventListener('ended', () => {
      if (revision === active && video === player) options.onEnd?.();
    }, { signal });
    player.addEventListener('error', failed, { once: true, signal });
    waitForData();
    player.src = item.src;
    syncVideo(active);
  }

  fit(placeholder, 768 / 416);
  return {
    group, show,
    project(camera, view, exterior, see) { youtube.project(camera, display.matrixWorld, view, exterior, see); },
    mute: youtube.mute,
    resume() { syncVideo(revision); },
    get playing() { return Boolean(video && !video.paused && typeof video.requestVideoFrameCallback !== 'function'); }
  };
}

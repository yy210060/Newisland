import { Vector3 } from 'three';

const playerWidth = 480;
const playerHeight = 270;
let apiPromise;

function youtubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) apiPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const previous = window.onYouTubeIframeAPIReady;
    const fail = () => {
      clearTimeout(timeout);
      window.onYouTubeIframeAPIReady = previous;
      script.remove();
      reject(new Error('YouTube 播放器載入失敗。'));
    };
    const timeout = setTimeout(fail, 15_000);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      window.onYouTubeIframeAPIReady = previous;
      resolve(window.YT);
      previous?.();
    };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = fail;
    document.head.append(script);
  }).catch(error => { apiPromise = undefined; throw error; });
  return apiPromise;
}

// The map uses an orthographic camera, so the billboard maps to an affine CSS plane.
function billboardProjection(camera, matrix, width, height, points) {
  const [topLeft, topRight, bottomLeft, center] = points;
  const px = point => (point.x + 1) * width / 2;
  const py = point => (1 - point.y) * height / 2;
  topLeft.set(-.5, .5, 0).applyMatrix4(matrix).project(camera);
  topRight.set(.5, .5, 0).applyMatrix4(matrix).project(camera);
  bottomLeft.set(-.5, -.5, 0).applyMatrix4(matrix).project(camera);
  center.set(0, 0, 0).applyMatrix4(matrix).project(camera);
  const left = px(topLeft), top = py(topLeft);
  const a = (px(topRight) - left) / playerWidth, b = (py(topRight) - top) / playerWidth;
  const c = (px(bottomLeft) - left) / playerHeight, d = (py(bottomLeft) - top) / playerHeight;
  return { x: px(center), y: py(center), depth: center.z,
    width: playerWidth * a, height: playerHeight * d, transform: `matrix(${a}, ${b}, ${c}, ${d}, ${left}, ${top})` };
}

export function createYouTubeBillboard(root) {
  const plane = document.createElement('div');
  plane.className = 'promo-youtube-plane';
  plane.hidden = true;
  root.querySelector('.map-labels').before(plane);
  const points = Array.from({ length: 4 }, () => new Vector3());
  const facing = new Vector3();
  let item, options, frame, player, timer, ready = false, wanted = false;
  let intersects = false, inView = false, generation = 0, failed = false;
  let nextSightCheck = 0, clearLine = false;

  function destroy() {
    generation++;
    clearTimeout(timer);
    player?.destroy();
    frame?.remove();
    frame = player = undefined;
    ready = wanted = false;
  }

  function fail() {
    failed = true;
    destroy();
    options.onError?.();
  }

  async function mount() {
    const active = ++generation;
    frame = document.createElement('iframe');
    frame.title = `看板上的 YouTube 影片：${item.title}`;
    // The map's small moving projection is duplicated by the full-size viewer.
    // Keep keyboard navigation in the map; the viewer exposes player controls.
    frame.tabIndex = -1;
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    const params = new URLSearchParams({ enablejsapi: '1', origin: location.origin, playsinline: '1', hl: document.documentElement.lang === 'en' ? 'en' : 'zh-TW' });
    frame.src = `https://www.youtube-nocookie.com/embed/${item.youtubeId}?${params}`;
    plane.append(frame);
    timer = setTimeout(() => { if (active === generation) fail(); }, 25_000);
    try {
      const YT = await youtubeApi();
      if (active !== generation) return;
      player = new YT.Player(frame, { events: {
        onReady({ target }) {
          if (active !== generation) return;
          player = target;
          ready = true;
          target.mute();
          if (wanted) target.playVideo();
          else clearTimeout(timer);
        },
        onStateChange({ data, target }) {
          if (active !== generation) return;
          if (data === YT.PlayerState.PLAYING) {
            clearTimeout(timer);
            if (!wanted) target.pauseVideo();
          } else if (data === YT.PlayerState.ENDED && wanted) {
            if (options.loop) { target.seekTo(0, true); target.playVideo(); }
            else options.onEnd?.();
          }
        },
        onError() { if (active === generation) fail(); }
      } });
    } catch {
      if (active === generation) fail();
    }
  }

  function sync() {
    const visible = Boolean(item && !plane.hidden && intersects);
    if (visible !== inView) {
      inView = visible;
      options?.onVisible?.(visible);
    }
    const play = visible && options.playing && !document.hidden && !failed;
    if (play === wanted) return;
    wanted = play;
    if (frame) frame.hidden = !play;
    if (play) {
      if (!frame) void mount();
      else if (ready) player.playVideo();
    } else {
      clearTimeout(timer);
      if (ready) player.pauseVideo();
      else if (frame) destroy();
    }
  }

  new IntersectionObserver(([entry]) => {
    intersects = entry.intersectionRatio >= .5;
    sync();
  }, { threshold: [0, .5] }).observe(plane);

  return {
    show(next, playback) {
      if (item?.id !== next?.id || item?.version !== next?.version) {
        destroy();
        failed = false;
        inView = false;
      }
      item = next;
      options = playback;
      if (!item) plane.hidden = true;
      sync();
    },
    project(camera, matrix, view, exterior, see) {
      if (!item) return;
      const width = root.clientWidth, height = root.clientHeight;
      const surface = billboardProjection(camera, matrix, width, height, points);
      const { x, y } = surface;
      let visible = exterior && camera.getWorldDirection(facing).z < -.28 && Math.abs(surface.depth) < 1 &&
        surface.width >= 96 && surface.height >= 46 &&
        x >= 0 && x <= width - (view?.right ?? 0) && y >= (view?.top ?? 0) && y <= height - (view?.bottom ?? 0);
      if (visible) {
        const now = performance.now();
        if (now >= nextSightCheck) {
          clearLine = see(x, y);
          nextSightCheck = now + 140;
        }
        visible = clearLine;
      } else {
        nextSightCheck = 0;
      }
      if (visible && plane.style.transform !== surface.transform) plane.style.transform = surface.transform;
      plane.hidden = !visible;
      sync();
    },
    mute() { if (ready) player.mute(); }
  };
}

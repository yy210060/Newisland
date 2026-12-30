import { Vector3 } from 'three';
import { promoIsland } from './promo-screen.js';

function fade(distance, near, far) {
  const t = Math.min(1, Math.max(0, (distance - near) / (far - near)));
  return 1 - t * t * (3 - 2 * t);
}

export function makeMapAudio(onFailure) {
  const target = new Vector3();
  let context, master, videoGain, player, source, muted = false, visible = false, zoom = 1, outdoor = true;
  let followingTrain = false, mode = 'screen', nature, loading;
  let surroundings, active=false;
  const listener = {};
  function silenceOutdoors() {
    if (!active) return;
    nature(null,true);
    active=false;
  }

  function ambience(audible, screen) {
    if (!audible || mode==='screen' || !surroundings || surroundings.quiet) {
      silenceOutdoors();
      return;
    }
    if(!nature){
      if(loading===undefined) loading=import('./soundscape.js').then(({natureBus})=>{
        nature=natureBus(context,master.node,onFailure);
        update();
      }).catch(()=>{ loading=false; onFailure?.(); });
      return;
    }
    Object.assign(listener,surroundings,{screen});
    active=true;
    nature(listener);
  }

  function level(gain, value, immediate = false) {
    if (gain.target === value && !immediate) return;
    const time = context.currentTime;
    gain.target = value;
    gain.node.gain.cancelScheduledValues(time);
    if (immediate) gain.node.gain.setValueAtTime(value, time);
    else gain.node.gain.setTargetAtTime(value, time, .18);
  }

  function gain(destination) {
    const node = context.createGain();
    node.gain.value = 0;
    node.connect(destination);
    return { node, target: 0 };
  }

  function connectVideo() {
    if (!context || !player || source) return;
    try {
      source = context.createMediaElementSource(player);
      source.connect(videoGain.node);
    } catch {
      // The screen can keep playing muted if media routing is unavailable.
    }
  }

  function update() {
    if (context?.state !== 'running') return;
    const audible = visible && !muted && !document.hidden;
    const hasAudio = player?.audioTracks ? player.audioTracks.length > 0 :
      player?.mozHasAudio ?? (player?.webkitAudioDecodedByteCount !== 0);
    const playing = hasAudio && source && player.currentSrc && !player.paused && !player.ended;
    const distance = Math.hypot(target.x - promoIsland.x, target.z - promoIsland.z);
    const zoomGain = 1 - fade(zoom, 1.12, 1.65);
    const distanceGain = fade(distance, 16, 58);
    const followGain = followingTrain ? .45 : 0;
    const volume = mode!=='nature' && audible && outdoor && playing ? .62 * Math.max(followGain, zoomGain * distanceGain) : 0;
    level(videoGain, volume);
    ambience(audible,volume>.01);
    if (player) {
      const silent = volume === 0;
      if (player.muted !== silent) player.muted = silent;
    }
  }

  function refresh() {
    const quiet = muted || !visible || document.hidden;
    if (quiet) silenceOutdoors();
    if (quiet && player) player.muted = true;
    if (master) level(master, quiet ? 0 : 1, quiet);
    update();
  }

  function start() {
    if (muted || !visible || document.hidden) return;
    if (!context) {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      try {
        context = new Audio();
      } catch {
        return;
      }
      master = gain(context.destination);
      videoGain = gain(master.node);
      connectVideo();
    }
    if (context.state === 'running') refresh();
    else void context.resume().then(refresh, () => {});
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) refresh();
    else start();
  });
  return {
    start,
    setMode(value) {
      if (value!==mode && loading===false) loading=undefined;
      mode=value;
      refresh();
    },
    setMuted(value) {
      if (value && loading===false) loading=undefined;
      muted=value;
      refresh();
    },
    setVisible(value) { visible = value; refresh(); },
    attachVideo(element) {
      player = element;
      connectVideo();
    },
    update(position, scale, exterior, trainFollow, environment) {
      surroundings=environment;
      target.copy(position);
      zoom = scale;
      outdoor = exterior;
      followingTrain = trainFollow;
      update();
    }
  };
}

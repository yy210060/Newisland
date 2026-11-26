const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);

export function youtubeVideoId(source) {
  let url;
  try { url = new URL(source); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

  let id;
  if (url.hostname === 'youtu.be') {
    id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  } else if (youtubeHosts.has(url.hostname)) {
    id = url.pathname === '/watch' ? url.searchParams.get('v') :
      /^\/(?:shorts|live|embed)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  } else if (url.hostname === 'www.youtube-nocookie.com') {
    id = /^\/embed\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id ?? '') ? id : null;
}

export const youtubeWatchUrl = id => `https://www.youtube.com/watch?v=${id}`;

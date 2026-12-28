import { t, english } from './language.js';
import * as THREE from 'three';
import { mountSceneModel } from './close-models.js';
import { inset, islandById } from './islands.js';
import { plazaScreenPlot } from './streetscape-plan.js';

const modelScale = [4.25, 2.72, 1.65];
const font = 'system-ui, "Noto Sans TC Variable", "Noto Sans TC", sans-serif';
const messageFont = '700 95px ' + font;
const messageLeft = 60;
const messageWidth = 1320;
const segmenter = new Intl.Segmenter('zh-TW', { granularity: 'grapheme' });
const speed = 175;
const messageGap = 140;

function clip(text, count) {
  const clean = String(text ?? '').trim().replace(/\s+/gu, ' ');
  const characters = [...segmenter.segment(clean)].map(part => part.segment);
  return characters.length > count ? characters.slice(0, count - 1).join('') + '…' : clean;
}

function frameFallback() {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#273940', metalness: .26, roughness: .49 });
  const slab = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    root.add(mesh);
  };
  slab(10.7, 3.02, .22, 0, 4.16, -.05);
  for (const x of [-3.72, 3.72]) {
    slab(.22, 3.00, .24, x, 1.50, -.16);
    slab(.58, .15, 1.46, x, .08, -.12);
  }
  return root;
}

export function createPlazaBoard(invalidate) {
  const welcome = { message: t('歡迎留下你的想法'), byline: '' };
  const group = new THREE.Group();
  group.name = 'plaza-led-board';
  group.userData.area = group.userData.place = inset.id;
  group.position.set(inset.x + plazaScreenPlot.local[0], 1.65, inset.z + plazaScreenPlot.local[1]);
  const fallback = frameFallback();
  group.add(fallback);
  const ready = mountSceneModel('atlas-plaza-display', group, fallback, invalidate, model => {
    model.scale.set(...modelScale);
    model.traverse(part => { if (part.isMesh) part.castShadow = true; });
  });

  const surface = document.createElement('canvas');
  surface.width = 1440;
  surface.height = 396;
  const pen = surface.getContext('2d');
  const background = document.createElement('canvas');
  background.width = surface.width;
  background.height = surface.height;
  const frame = background.getContext('2d');
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.478 * modelScale[0], 1.065 * modelScale[1]),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  face.name = 'plaza-led-messages';
  face.position.set(0, 1.5295 * modelScale[1], .074);
  group.add(face);

  frame.fillStyle = '#0d2128';
  frame.fillRect(0, 0, 1440, 396);
  frame.fillStyle = '#163139';
  frame.fillRect(0, 0, 1440, 126);
  frame.fillStyle = '#6c5e37';
  frame.fillRect(52, 144, 1336, 2);
  frame.fillRect(52, 314, 1336, 2);
  frame.fillStyle = '#ffd381';
  frame.font = '800 83px ' + font;
  frame.fillText(t('想法廣場'), 53, 101, english ? 515 : 360);
  frame.font = '650 37px ' + font;
  frame.fillText(t('島民留言'), english ? 612 : 435, 96, 652);
  frame.fillStyle = '#aaccc5';
  frame.font = '570 36px ' + font;
  frame.fillText(t('點選看板閱讀與回應'), 53, 365, english ? 630 : 470);
  frame.fillStyle = '#f0b255';
  for (let i = 0; i < 3; i++) {
    frame.beginPath();
    frame.arc(1310 + i * 28, 76, 7, 0, Math.PI * 2);
    frame.fill();
  }

  let sequence=0;
  let posts = [], loop, index = 0, offset = 0, sincePaint = 0, lastStill;
  function update(delta, still) {
    const changed = !loop || still !== lastStill;
    if (!loop) {
      pen.font = messageFont;
      loop = (posts.length ? posts : [welcome]).map(post => ({ ...post, width: pen.measureText(post.message).width }));
    }
    lastStill = still;
    if (!still) {
      offset += delta * speed;
      while (offset >= loop[index].width + messageGap) {
        offset -= loop[index].width + messageGap;
        index = (index + 1) % loop.length;
        sequence++;
      }
      sincePaint += delta;
    }
    if (!changed && (still || sincePaint < .033)) return;
    sincePaint = 0;

    const post = loop[index];
    const byline = !still && offset >= post.width ? loop[(index + 1) % loop.length].byline : post.byline;
    pen.drawImage(background, 0, 0);
    pen.fillStyle = '#f7deb1';
    pen.font = '650 37px ' + font;
    if (byline) {
      pen.textAlign = 'right';
      pen.fillText(byline, 1387, 363, english ? 660 : 835);
      pen.textAlign = 'left';
    }
    pen.save();
    pen.beginPath();
    pen.rect(messageLeft, 151, messageWidth, 150);
    pen.clip();
    pen.fillStyle = '#ffcf7c';
    pen.font = messageFont;
    if (still) {
      let line = post.message;
      if (post.width > messageWidth) {
        const glyphs = [...segmenter.segment(line)].map(part => part.segment);
        while (pen.measureText(glyphs.join('') + '…').width > messageWidth) glyphs.pop();
        line = glyphs.join('') + '…';
      }
      pen.fillText(line, messageLeft, 266);
    } else {
      let slot = index;
      for (let x = messageLeft - offset; x < messageLeft + messageWidth;) {
        const item = loop[slot];
        if (x + item.width > messageLeft) pen.fillText(item.message, x, 266);
        x += item.width + messageGap;
        slot = (slot + 1) % loop.length;
      }
    }
    pen.restore();
    texture.needsUpdate = true;
    invalidate();
  }

  update(0, true);
  return {
    group, ready, update,
    get sequence(){return sequence;},
    show(entries) {
      const next = entries.filter(entry => typeof entry.message === 'string' && entry.message.trim()).map(entry => ({
        id: entry.id, message: clip(entry.message, 120),
        byline: [clip(entry.nickname, 18), t(islandById.get(entry.island)?.name ?? '')].filter(Boolean).join(' · ')
      }));
      if (next.length === posts.length && next.every((post, i) =>
        post.id === posts[i].id && post.message === posts[i].message && post.byline === posts[i].byline)) return;
      posts = next;
      sequence++;
      index = 0;
      offset = 0;
      loop = null;
      invalidate();
    }
  };
}

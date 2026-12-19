// ずかん画面（DESIGN.md 3章 8、6章）
// そだてきった巨大鳥を色ごとに表示する。まだの色はシルエット。
import { COLORS, LAST_STAGE, stageInfo, imagePath } from './data.js';

const $ = (id) => document.getElementById(id);

export function renderZukan(state, renderCreature) {
  const got = state.zukan;
  const growing = state.progress.color;
  const list = $('zukan-list');
  list.innerHTML = '';

  for (const c of COLORS) {
    const done = got.includes(c.id);
    const card = document.createElement('div');
    card.className = `zukan-card${done ? ' done' : ''}`;
    card.innerHTML = `
      <div class="zukan-img"></div>
      <div class="zukan-color">${c.name}</div>
      <div class="zukan-name"></div>`;
    const img = card.querySelector('.zukan-img');
    const name = card.querySelector('.zukan-name');
    if (done) {
      renderCreature(img, LAST_STAGE, c.id);
      name.textContent = stageInfo(LAST_STAGE).name;
    } else {
      renderSilhouette(img, c.id);
      name.textContent = (c.id === growing) ? 'いま そだてているよ' : '？？？';
      if (c.id === growing) card.classList.add('growing');
    }
    list.appendChild(card);
  }

  $('zukan-count').textContent = `${got.length} / ${COLORS.length}`;
  $('zukan-complete').hidden = got.length < COLORS.length;
}

// シルエット：絵のファイルはそのままで、画面の上でだけ形をぬりつぶして見せる。
// 絵の背景は白なので、ふちからつながっている白いところを「背景」とみなし、
// それ以外を1色でぬる。うまくいかないときは「？」の丸を出す。
const silhouetteCache = new Map();

function renderSilhouette(container, colorId) {
  container.innerHTML = '';
  const cached = silhouetteCache.get(colorId);
  if (cached) { container.appendChild(cloneCanvas(cached)); return; }

  const img = new Image();
  img.onload = () => {
    try {
      const cv = makeSilhouette(img);
      silhouetteCache.set(colorId, cv);
      container.innerHTML = '';
      container.appendChild(cloneCanvas(cv));
    } catch {
      showQuestionMark(container);
    }
  };
  img.onerror = () => showQuestionMark(container);
  img.src = imagePath(LAST_STAGE, colorId);
}

function showQuestionMark(container) {
  container.innerHTML = '<div class="zukan-unknown">？</div>';
}

function cloneCanvas(src) {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  cv.getContext('2d').drawImage(src, 0, 0);
  cv.className = 'silhouette';
  return cv;
}

function makeSilhouette(img) {
  const MAX = 400; // 大きい絵は小さくしてから計算する（表示用だけ）
  const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  const isBg = (i) => px[i + 3] < 40 || (px[i] > 230 && px[i + 1] > 230 && px[i + 2] > 230);
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const k = y * w + x;
    if (!bg[k] && isBg(k * 4)) { bg[k] = 1; stack.push(k); }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const k = stack.pop();
    const x = k % w, y = (k - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // シルエットの色（やさしいむらさきがかった灰色）
  const R = 0xb7, G = 0xae, B = 0xd2;
  for (let k = 0; k < w * h; k++) {
    const i = k * 4;
    if (bg[k]) { px[i + 3] = 0; } else { px[i] = R; px[i + 1] = G; px[i + 2] = B; px[i + 3] = 255; }
  }
  ctx.putImageData(data, 0, 0);
  return cv;
}

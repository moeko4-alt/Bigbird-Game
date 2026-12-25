import { COLORS, LAST_STAGE, DEFAULT_SETTINGS, stageInfo, imagePath } from './data.js';
import { TEMP_WORDS } from './temp-words.js';
import { load, save } from './storage.js';
import { playPaku, playKirakira, setSoundEnabled, unlockAudio } from './sound.js';
import { buildSet } from './quiz.js';

const $ = (id) => document.getElementById(id);

// ---- 保存するデータ ----
let state = null;

function newState() {
  return {
    version: 1,
    settings: structuredClone(DEFAULT_SETTINGS),
    progress: {
      color: null,       // そだてている色（null＝まだえらんでいない）
      stage: 1,          // いまのすがた（1〜12）
      fed: 0,            // いまのすがたで あげた花の数
      flowers: 0,        // もっている花
      correctTotal: 0,   // せいかい数モードの累計（つぎの花までの数）
    },
    mistakes: {},        // 単語ごとの まちがえた回数
  };
}

async function loadState() {
  const saved = await load('state');
  const s = newState();
  if (saved && typeof saved === 'object') {
    Object.assign(s.settings, saved.settings || {});
    Object.assign(s.progress, saved.progress || {});
    s.mistakes = saved.mistakes || {};
  }
  return s;
}

function persist() { return save('state', state); }

// ---- 雪の結晶の花（餌）の絵 ----
const FLOWER_SVG = `
<svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg">
  <g fill="#d6f1ff" stroke="#7cc8ee" stroke-width="2">
    ${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse rx="13" ry="24" cy="-24" transform="rotate(${a})"/>`).join('')}
  </g>
  <g stroke="#ffffff" stroke-width="3" stroke-linecap="round">
    ${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})"><line y1="0" y2="-38"/><line x1="0" y1="-24" x2="-8" y2="-32"/><line x1="0" y1="-24" x2="8" y2="-32"/></g>`).join('')}
  </g>
  <circle r="11" fill="#fff6b0" stroke="#f2c94c" stroke-width="2"/>
</svg>`;

// ---- 画面のきりかえ ----
const SCREENS = ['start', 'egg', 'field', 'quiz', 'result'];
function show(name) {
  for (const s of SCREENS) $(`screen-${s}`).hidden = s !== name;
}

// 生き物の絵。画像がないときは名前を書いた丸を出す。
function renderCreature(container, stageNo, colorId) {
  container.innerHTML = '';
  const img = new Image();
  img.alt = stageInfo(stageNo).name;
  img.draggable = false;
  img.onerror = () => {
    const ph = document.createElement('div');
    ph.className = `placeholder c-${colorId}`;
    ph.textContent = stageInfo(stageNo).name;
    img.replaceWith(ph);
  };
  img.src = imagePath(stageNo, colorId);
  container.appendChild(img);
}

function restartAnim(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// ---- スタート ----
function initStart() {
  const box = $('start-eggs');
  for (const c of COLORS) {
    const d = document.createElement('div');
    renderCreature(d, 1, c.id);
    box.appendChild(d);
  }
  $('btn-start').addEventListener('click', () => {
    unlockAudio();
    if (state.progress.color) showField(); else showEggSelect();
  });
}

// ---- たまごえらび ----
let chosenColor = null;
function showEggSelect() {
  chosenColor = null;
  $('btn-egg-ok').disabled = true;
  const list = $('egg-list');
  list.innerHTML = '';
  for (const c of COLORS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'egg-choice';
    b.innerHTML = `<div class="egg-img"></div><div class="egg-name">${c.name}</div>`;
    renderCreature(b.querySelector('.egg-img'), 1, c.id);
    b.addEventListener('click', () => {
      chosenColor = c.id;
      list.querySelectorAll('.egg-choice').forEach((x) => x.classList.toggle('selected', x === b));
      $('btn-egg-ok').disabled = false;
    });
    list.appendChild(b);
  }
  show('egg');
}

function initEggSelect() {
  $('btn-egg-ok').addEventListener('click', async () => {
    if (!chosenColor) return;
    Object.assign(state.progress, { color: chosenColor, stage: 1, fed: 0 });
    await persist();
    showField();
  });
}

// ---- 花畑 ----
function needForNext() {
  const p = state.progress;
  if (p.stage >= LAST_STAGE) return 0;
  return state.settings.evolveNeeds[p.stage - 1];
}

function updateField() {
  const p = state.progress;
  $('flower-num').textContent = p.flowers;
  $('creature-name').textContent = stageInfo(p.stage).name;
  $('btn-sound').textContent = state.settings.soundOn ? '🔊' : '🔇';
  const feed = $('btn-feed');
  if (p.stage >= LAST_STAGE) {
    $('gauge-text').textContent = 'ゴール！ さいごの すがたに なったよ！';
    $('gauge-fill').style.width = '100%';
    feed.hidden = true;
  } else {
    const need = needForNext();
    $('gauge-text').textContent = `つぎの しんかまで あと ${need - p.fed}こ`;
    $('gauge-fill').style.width = `${(p.fed / need) * 100}%`;
    feed.hidden = false;
    feed.classList.toggle('empty', p.flowers <= 0);
  }
}

function showField() {
  const p = state.progress;
  renderCreature($('creature'), p.stage, p.color);
  $('field-msg').textContent = '';
  updateField();
  show('field');
}

let feeding = false;
async function feedOne() {
  const p = state.progress;
  if (feeding || p.stage >= LAST_STAGE) return;
  if (p.flowers <= 0) {
    $('field-msg').textContent = 'もんだいに チャレンジして 花を もらおう！';
    return;
  }
  feeding = true;
  $('field-msg').textContent = '';
  p.flowers -= 1;
  p.fed += 1;
  const evolveNow = p.fed >= needForNext();
  if (evolveNow) { p.stage += 1; p.fed = 0; }
  await persist();

  await flyFlower($('btn-feed'), $('creature'));
  playPaku();
  restartAnim($('creature'), 'munch');
  if (evolveNow) {
    updateFieldCounts(p.stage - 1);
    await wait(600);
    await runEvolution(p.stage - 1, p.stage);
    showField();
  } else {
    updateField();
  }
  feeding = false;
}

// 進化の前は、ゲージをいっぱいにして見せる
function updateFieldCounts(prevStage) {
  $('flower-num').textContent = state.progress.flowers;
  $('gauge-text').textContent = 'しんかするよ…！';
  $('gauge-fill').style.width = '100%';
  $('creature-name').textContent = stageInfo(prevStage).name;
}

function flyFlower(fromEl, toEl) {
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'flying-flower';
  f.innerHTML = FLOWER_SVG;
  f.style.left = '0'; f.style.top = '0';
  document.body.appendChild(f);
  const size = f.getBoundingClientRect().width;
  const x0 = a.left + a.width / 2 - size / 2, y0 = a.top + a.height / 2 - size / 2;
  const x1 = b.left + b.width / 2 - size / 2, y1 = b.top + b.height * 0.45 - size / 2;
  const anim = f.animate([
    { transform: `translate(${x0}px, ${y0}px) scale(1) rotate(0)` },
    { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 80}px) scale(1.2) rotate(180deg)` },
    { transform: `translate(${x1}px, ${y1}px) scale(0.3) rotate(360deg)` },
  ], { duration: 650, easing: 'ease-in-out', fill: 'forwards' });
  return anim.finished.then(() => f.remove());
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- 進化の演出 ----
function runEvolution(fromStage, toStage) {
  const color = state.progress.color;
  const box = $('evolve');
  const cr = $('evolve-creature');
  const text = $('evolve-text');
  const ok = $('btn-evolve-ok');
  text.textContent = '';
  ok.hidden = true;
  renderCreature(cr, fromStage, color);
  box.hidden = false;

  const petals = $('petals');
  petals.innerHTML = '';
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('div');
    p.className = 'petal';
    p.innerHTML = FLOWER_SVG;
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${3 + Math.random() * 3}s`;
    p.style.animationDelay = `${Math.random() * 2.5}s`;
    const s = 4 + Math.random() * 5;
    p.style.width = p.style.height = `${s}vmin`;
    petals.appendChild(p);
  }

  return new Promise((resolve) => {
    restartAnim(cr, 'shine');
    setTimeout(() => {
      renderCreature(cr, toStage, color);
      playKirakira();
      text.textContent = `${stageInfo(toStage).name}に しんかした！`;
      setTimeout(() => restartAnim(cr, 'hop'), 150);
      setTimeout(() => { ok.hidden = false; }, 900);
    }, 700);
    ok.onclick = () => {
      box.hidden = true;
      petals.innerHTML = '';
      cr.classList.remove('shine', 'hop');
      resolve();
    };
  });
}

function initField() {
  $('creature').addEventListener('click', () => restartAnim($('creature'), 'hop'));
  $('btn-feed').addEventListener('click', () => { unlockAudio(); feedOne(); });
  $('btn-quiz').addEventListener('click', () => startQuizSet());
  $('btn-sound').addEventListener('click', async () => {
    state.settings.soundOn = !state.settings.soundOn;
    setSoundEnabled(state.settings.soundOn);
    updateField();
    await persist();
  });
}

// ---- もんだい ----
const quiz = { questions: [], index: 0, correct: 0, earned: 0, locked: false };

function words() { return TEMP_WORDS; }

// 文法の問題（data/grammar.json）。読みこめなかったときは単語の問題だけで遊べる
let grammarAll = [];
async function loadGrammar() {
  try {
    const res = await fetch('data/grammar.json');
    if (res.ok) grammarAll = await res.json();
  } catch (e) {
    grammarAll = [];
  }
}
function grammar() {
  const levels = state.settings.grammarLevels || [];
  return grammarAll.filter((g) => levels.includes(g.level));
}

function startQuizSet() {
  const s = state.settings;
  quiz.questions = buildSet({
    words: words(),
    grammar: grammar(),
    total: s.questionsPerSet,
    grammarCount: s.grammarPerSet,
    mistakes: state.mistakes,
  });
  const n = quiz.questions.length;
  quiz.index = 0;
  quiz.correct = 0;
  quiz.earned = 0;
  const per = state.settings.flowersPerReward;
  $('quiz-rule').textContent = state.settings.rewardMode === 'streak'
    ? `${n}もん れんぞくで ぜんぶ せいかいすると 花が ${per}こ もらえるよ`
    : `${n}もん せいかいするごとに 花が ${per}こ もらえるよ`;
  show('quiz');
  showQuestion();
}

function showQuestion() {
  const q = quiz.questions[quiz.index];
  quiz.locked = false;
  $('quiz-progress').textContent = `${quiz.index + 1}もんめ / ${quiz.questions.length}もん`;
  const isGrammar = q.kind === 'grammar';
  $('quiz-ask').textContent = isGrammar
    ? `（　　）に 入る ことばは どれかな？（${q.level}きゅう）`
    : 'この ことばの いみは どれかな？';
  $('quiz-word').textContent = q.prompt;
  $('quiz-word').classList.toggle('sentence', isGrammar);
  $('quiz-hint').textContent = isGrammar ? q.hint : '';
  $('quiz-hint').hidden = !isGrammar;
  $('quiz-feedback').textContent = '';
  $('quiz-feedback').className = 'quiz-feedback';
  $('btn-quiz-next').hidden = true;
  const box = $('quiz-choices');
  box.innerHTML = '';
  for (const c of q.choices) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    if (isGrammar) b.lang = 'en';
    b.textContent = c;
    b.addEventListener('click', () => answer(b, c));
    box.appendChild(b);
  }
}

async function answer(btn, choice) {
  if (quiz.locked) return;
  quiz.locked = true;
  const q = quiz.questions[quiz.index];
  const buttons = [...$('quiz-choices').children];
  buttons.forEach((b) => { b.disabled = true; if (b.textContent === q.answer) b.classList.add('correct'); });
  const fb = $('quiz-feedback');
  const s = state.settings;
  const p = state.progress;

  if (choice === q.answer) {
    btn.classList.add('correct');
    fb.textContent = 'せいかい！';
    fb.className = 'quiz-feedback ok';
    quiz.correct += 1;
    if (s.rewardMode === 'count') {
      p.correctTotal += 1;
      if (p.correctTotal >= s.questionsPerSet) {
        p.correctTotal = 0;
        p.flowers += s.flowersPerReward;
        quiz.earned += s.flowersPerReward;
      }
      await persist();
    }
    setTimeout(nextQuestion, 1100);
  } else {
    btn.classList.add('wrong');
    fb.textContent = `ざんねん！ こたえは「${q.answer}」`;
    fb.className = 'quiz-feedback ng';
    // 文法の問題は、正しい ことばを入れた文を見せる
    if (q.kind === 'grammar') $('quiz-word').textContent = q.prompt.replace('（　　）', `[${q.answer}]`);
    state.mistakes[q.key] = (state.mistakes[q.key] || 0) + 1;
    await persist();
    const next = $('btn-quiz-next');
    if (s.rewardMode === 'streak') {
      next.textContent = 'さいしょから もういちど';
      next.onclick = () => startQuizSet();
    } else {
      next.textContent = 'つぎへ';
      next.onclick = () => nextQuestion();
    }
    next.hidden = false;
  }
}

async function nextQuestion() {
  quiz.index += 1;
  if (quiz.index < quiz.questions.length) { showQuestion(); return; }
  // セットおわり
  const s = state.settings;
  if (s.rewardMode === 'streak') {
    state.progress.flowers += s.flowersPerReward;
    quiz.earned = s.flowersPerReward;
    await persist();
  }
  showResult();
}

function showResult() {
  const n = quiz.questions.length;
  const s = state.settings;
  const box = $('result-flowers');
  box.innerHTML = '';
  for (let i = 0; i < quiz.earned; i++) {
    const f = document.createElement('span');
    f.innerHTML = FLOWER_SVG;
    f.style.animationDelay = `${i * 0.25}s`;
    box.appendChild(f);
  }
  if (s.rewardMode === 'streak') {
    $('result-title').textContent = `${n}もん ぜんぶ せいかい！`;
  } else {
    $('result-title').textContent = `${n}もんのうち ${quiz.correct}もん せいかい！`;
  }
  if (quiz.earned > 0) {
    $('result-text').textContent = `花を ${quiz.earned}こ もらったよ！`;
  } else {
    const rest = s.questionsPerSet - state.progress.correctTotal;
    $('result-text').textContent = `あと ${rest}もん せいかいすると 花が もらえるよ`;
  }
  show('result');
}

function initQuiz() {
  $('btn-quiz-quit').addEventListener('click', () => showField());
  $('btn-result-ok').addEventListener('click', () => showField());
}

// ---- はじまり ----
async function main() {
  state = await loadState();
  await loadGrammar();
  document.querySelectorAll('.flower-icon').forEach((el) => { el.innerHTML = FLOWER_SVG; });
  setSoundEnabled(state.settings.soundOn);
  initStart();
  initEggSelect();
  initField();
  initQuiz();
  show('start');
}

main();

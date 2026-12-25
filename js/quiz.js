// クイズの問題づくり（形式1：英語を見て、日本語の意味を4択／文法：文の（　　）に入る ことばを4択）

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// よく間違える単語（問題）は少し出やすくする。同じセットの中では同じものをくり返さない。
// key は「まちがえた回数」を数えるときの名前（単語は英単語、文法は問題の id）
export function pickWords(words, count, mistakes, key = (w) => w.en) {
  const pool = words.map((w) => ({ w, weight: 1 + Math.min(mistakes[key(w)] || 0, 3) * 0.5 }));
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((s, p) => s + p.weight, 0);
    let r = Math.random() * total;
    let idx = 0;
    while (idx < pool.length - 1 && r >= pool[idx].weight) { r -= pool[idx].weight; idx++; }
    picked.push(pool[idx].w);
    pool.splice(idx, 1);
  }
  return picked;
}

// 誤答は、なるべく同じカテゴリの単語から選ぶ
export function makeQuestion(word, words) {
  const others = words.filter((w) => w.en !== word.en && w.ja !== word.ja);
  const same = shuffle(others.filter((w) => w.category === word.category));
  const diff = shuffle(others.filter((w) => w.category !== word.category));
  const wrong = [];
  for (const w of [...same, ...diff]) {
    if (wrong.length >= 3) break;
    if (!wrong.some((x) => x.ja === w.ja)) wrong.push(w);
  }
  const choices = shuffle([word, ...wrong]).map((w) => w.ja);
  return { kind: 'word', key: word.en, word, prompt: word.en, choices, answer: word.ja };
}

// 文法の問題（data/grammar.json の1問）を、画面に出す形にする
export function makeGrammarQuestion(g) {
  return {
    kind: 'grammar',
    key: g.id,
    level: g.level,
    prompt: g.q,
    hint: g.ja,
    choices: shuffle([g.answer, ...g.wrong]),
    answer: g.answer,
  };
}

// 1セットの問題をつくる。単語の問題の中に、文法の問題を grammarCount 問まぜる（場所はばらばら）
export function buildSet({ words, grammar, total, grammarCount, mistakes }) {
  const gCount = Math.min(grammarCount, grammar.length, total);
  const wCount = Math.min(total - gCount, words.length);
  const g = pickWords(grammar, gCount, mistakes, (x) => x.id).map(makeGrammarQuestion);
  const w = pickWords(words, wCount, mistakes).map((x) => makeQuestion(x, words));
  return shuffle([...w, ...g]);
}

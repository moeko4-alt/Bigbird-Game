// クイズの問題づくり（1段階めは形式1：英語を見て、日本語の意味を4択）

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// よく間違える単語は少し出やすくする。同じセットの中では同じ単語をくり返さない。
export function pickWords(words, count, mistakes) {
  const pool = words.map((w) => ({ w, weight: 1 + Math.min(mistakes[w.en] || 0, 3) * 0.5 }));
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
  return { word, prompt: word.en, choices, answer: word.ja };
}

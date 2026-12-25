// すがた・色・初期設定など、ゲームの決まりごと（DESIGN.md 1-1, 4-1, 4-2）

export const COLORS = [
  { id: 'white', name: 'しろ' },
  { id: 'orange', name: 'オレンジ' },
  { id: 'green', name: 'みどり' },
  { id: 'turquoise', name: 'ターコイズ' },
];

// No. と画像ファイル名の「すがた」部分、画面に出す名前
export const STAGES = [
  { no: 1, key: 'egg', name: 'たまご' },
  { no: 2, key: 'lizard_baby', name: 'とかげのあかちゃん' },
  { no: 3, key: 'snake_child', name: 'へびの子ども' },
  { no: 4, key: 'snake_adult', name: 'へびの大人' },
  { no: 5, key: 'gecko_child', name: 'ヤモリの子ども' },
  { no: 6, key: 'gecko_adult', name: 'ヤモリの大人' },
  { no: 7, key: 'gecko_horn', name: 'ユニコーンの角をもったヤモリの大人' },
  { no: 8, key: 'gecko_horn_tail', name: 'ユニコーンの角としっぽをもったヤモリの大人' },
  { no: 9, key: 'unicorn_child', name: 'ユニコーンの子ども' },
  { no: 10, key: 'unicorn_adult', name: 'ユニコーンの大人' },
  { no: 11, key: 'bird_child', name: '巨大鳥の子ども' },
  { no: 12, key: 'bird_adult', name: '巨大鳥の大人' },
];

export const LAST_STAGE = STAGES.length;

export function stageInfo(no) {
  return STAGES[no - 1];
}

export function imagePath(stageNo, colorId) {
  const s = stageInfo(stageNo);
  const num = String(stageNo).padStart(2, '0');
  return `images/characters/stage${num}_${s.key}_${colorId}.png`;
}

// 初期設定（3段階めの管理画面で変えられるようにする）
export const DEFAULT_SETTINGS = {
  questionsPerSet: 10,       // 1セットの問題数
  flowersPerReward: 2,       // 1回にもらえる花の数
  rewardMode: 'streak',      // 'streak'＝れんぞくモード / 'count'＝せいかい数モード
  // evolveNeeds[i] ＝ stage(i+1) から stage(i+2) へ進化するのに必要な花の数
  evolveNeeds: [4, 6, 8, 8, 10, 10, 12, 12, 14, 14, 14],
  soundOn: true,
  grammarPerSet: 3,          // 1セットの中の 文法の問題の数（のこりは単語の問題）
  grammarLevels: [5, 4],     // 出す文法の問題の級（英検5級・4級）
};

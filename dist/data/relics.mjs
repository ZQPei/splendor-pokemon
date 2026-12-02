// 单人 AI 难度阵容、克制型桌游小馆积分奖励与纯公平关都挑战成就（无任何局内属性外挂）

export const AI_DIFFICULTIES = {
  easy: {
    id: 'easy',
    shortName: '新手',
    name: '新手 · 短裤小子',
    rivalName: '短裤小子',
    avatarId: 16, // Pidgey
    ptsReward: 5,
    desc: '轻松练手，偶尔会错过最佳落子与进化。',
    rivals: [
      { name: '短裤小子', avatarId: 16 },
      { name: '捕虫少年', avatarId: 10 },
      { name: '迷你裙少女', avatarId: 29 },
    ],
  },
  normal: {
    id: 'normal',
    shortName: '标准',
    name: '标准 · 劲敌小茂',
    rivalName: '小茂',
    avatarId: 133, // Eevee
    ptsReward: 12,
    desc: '经典启发式策略，稳健发育。',
    rivals: [
      { name: '劲敌小茂', avatarId: 133 },
      { name: '道馆主小霞', avatarId: 131 },
      { name: '道馆主小刚', avatarId: 76 },
    ],
  },
  hard: {
    id: 'hard',
    shortName: '精英',
    name: '精英 · 四天王渡',
    rivalName: '四天王渡',
    avatarId: 149, // Dragonite
    ptsReward: 24,
    desc: '精准规划进化链、定向攒球并主动保留卡死你的高分目标。',
    rivals: [
      { name: '四天王渡', avatarId: 149 },
      { name: '四天王菊子', avatarId: 94 },
      { name: '四天王科拿', avatarId: 144 },
    ],
  },
  master: {
    id: 'master',
    shortName: '大师',
    name: '大师 · 冠军赤红',
    rivalName: '冠军赤红',
    avatarId: 6, // Charizard
    ptsReward: 42,
    desc: '多步博弈前瞻 + 强力卡位阻截，极致高压对决！',
    rivals: [
      { name: '冠军赤红', avatarId: 6 },
      { name: '冠军青绿', avatarId: 9 },
      { name: '神秘大师', avatarId: 150 },
    ],
  },
};

export const AI_DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'master'];
export const MULTI_AI_PTS_MULT = { 2: 1, 3: 1.25, 4: 1.5 };

export function pickRivalProfile(difficulty, usedNames = new Set()) {
  const spec = AI_DIFFICULTIES[difficulty] ?? AI_DIFFICULTIES.normal;
  for (const r of spec.rivals) {
    if (!usedNames.has(r.name)) {
      usedNames.add(r.name);
      return { name: r.name, avatarId: r.avatarId };
    }
  }
  const fallback = spec.rivals[0];
  let idx = 2;
  while (usedNames.has(`${fallback.name} ${idx}`)) idx += 1;
  const name = `${fallback.name} ${idx}`;
  usedNames.add(name);
  return { name, avatarId: fallback.avatarId };
}

export function calcSoloPointsReward(aiDiffList = []) {
  const list = aiDiffList.length ? aiDiffList : ['normal'];
  const totalPlayers = Math.min(4, Math.max(2, list.length + 1));
  const avg = list.reduce((sum, key) => sum + (AI_DIFFICULTIES[key]?.ptsReward ?? 12), 0) / list.length;
  const mult = MULTI_AI_PTS_MULT[totalPlayers] ?? 1;
  return Math.max(1, Math.round(avg * mult));
}

// 12 枚纯公平关都挑战成就（无任何开局免费宝石或数值外挂，达成后一次性奖励桌游小馆积分）
export const ACHIEVEMENTS = [
  { id: 'first_win',     name: '初露锋芒',   rarity: 'common',   icon: '🌱', reward: 15, desc: '首次在公平单人挑战中战胜任意难度电脑。' },
  { id: 'beat_normal',   name: '劲敌克星',   rarity: 'common',   icon: '⚡', reward: 20, desc: '击败标准（劲敌小茂）或更高难度电脑。' },
  { id: 'beat_hard',     name: '天王挑战者', rarity: 'uncommon', icon: '🐉', reward: 35, desc: '击败精英（四天王）或大师难度电脑。' },
  { id: 'beat_master',   name: '关都冠军',   rarity: 'rare',     icon: '👑', reward: 60, desc: '在完全公平的对局中击败大师难度电脑！' },
  { id: 'win_3p',        name: '三强争霸',   rarity: 'uncommon', icon: '🥉', reward: 30, desc: '在 3 人电脑局（1v2）中夺冠。' },
  { id: 'win_4p',        name: '群雄逐鹿',   rarity: 'uncommon', icon: '🏆', reward: 45, desc: '在 4 人电脑局（1v3）中夺冠。' },
  { id: 'win_4p_master', name: '至高王座',   rarity: 'rare',     icon: '🌟', reward: 75, desc: '在含大师电脑的 4 人混战局中夺冠！' },
  { id: 'evo_master',    name: '进化大师',   rarity: 'uncommon', icon: '✨', reward: 35, desc: '单局完成至少 3 次宝可梦进化并获胜。' },
  { id: 'legend_tamer',  name: '传说驯服者', rarity: 'uncommon', icon: '🔮', reward: 35, desc: '单局捕捉至少 1 只传说宝可梦并获胜。' },
  { id: 'no_reserve',    name: '堂堂正正',   rarity: 'rare',     icon: '⚖️', reward: 40, desc: '全程不使用保留卡牌（0 保留）赢得单人电脑对局。' },
  { id: 'speed_run',     name: '闪电速通',   rarity: 'rare',     icon: '⏱️', reward: 45, desc: '14 轮以内赢得单人电脑对局。' },
  { id: 'streak_3',      name: '势如破竹',   rarity: 'rare',     icon: '🔥', reward: 50, desc: '在单人公平挑战中达成 3 连胜。' },
];

export const ACHIEVEMENT_MAP = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));

/** Evaluate newly unlocked fair-play achievements upon a solo human victory. */
export function evaluateNewAchievements(ctx = {}) {
  const {
    state,
    human,
    humanWon = false,
    streak = 0,
    roundNum = 99,
    aiDiffList = [],
    reservedInMatch = true,
    unlocked = [],
  } = ctx;
  if (!humanWon || !human) return [];
  const owned = new Set(unlocked);
  const playerCount = state?.players?.length ?? (aiDiffList.length + 1);
  const hasNormalOrAbove = aiDiffList.some(d => d === 'normal' || d === 'hard' || d === 'master');
  const hasHardOrAbove = aiDiffList.some(d => d === 'hard' || d === 'master');
  const hasMaster = aiDiffList.includes('master');
  const hasLegendary = (human.purchased || []).some(c => c.kind === 'legendary');

  const checks = {
    first_win: true,
    beat_normal: hasNormalOrAbove,
    beat_hard: hasHardOrAbove,
    beat_master: hasMaster,
    win_3p: playerCount === 3,
    win_4p: playerCount === 4,
    win_4p_master: playerCount === 4 && hasMaster,
    evo_master: (human.evolved?.length ?? 0) >= 3,
    legend_tamer: hasLegendary,
    no_reserve: !reservedInMatch,
    speed_run: roundNum <= 14,
    streak_3: streak >= 3,
  };

  const newly = [];
  for (const ach of ACHIEVEMENTS) {
    if (!owned.has(ach.id) && checks[ach.id]) newly.push(ach);
  }
  return newly;
}

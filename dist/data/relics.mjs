import { COLOR_ORDER, refreshPlayerDerived } from '../engine/index.mjs';

export const AI_DIFFICULTIES = {
  easy: {
    id: 'easy',
    shortName: '新手',
    name: '新手 · 短裤小子',
    rivalName: '短裤小子',
    avatarId: 16, // Pidgey
    bpReward: 20,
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
    bpReward: 40,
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
    bpReward: 75,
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
    bpReward: 120,
    desc: '多步博弈前瞻 + 强力卡位阻截，极致高压对决！',
    rivals: [
      { name: '冠军赤红', avatarId: 6 },
      { name: '冠军青绿', avatarId: 9 },
      { name: '神秘大师', avatarId: 150 },
    ],
  },
};

export const AI_DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'master'];
export const MULTI_AI_BP_MULT = { 2: 1, 3: 1.25, 4: 1.5 };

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

export function calcSoloBpReward(aiDiffList = []) {
  const list = aiDiffList.length ? aiDiffList : ['normal'];
  const totalPlayers = Math.min(4, Math.max(2, list.length + 1));
  const avg = list.reduce((sum, key) => sum + (AI_DIFFICULTIES[key]?.bpReward ?? 40), 0) / list.length;
  const mult = MULTI_AI_BP_MULT[totalPlayers] ?? 1;
  return Math.round(avg * mult);
}

export const MAX_EQUIPPED_RELICS = 3;
export const BLIND_BOX_COST = 50;

export const RELICS = [
  { id: 'quick_ball',   name: '先机球',   rarity: 'common',   icon: '⚡', desc: '开局从公共池随机获得 2 颗普通精灵球，抢占前期节奏。' },
  { id: 'badge_red',    name: '红莲徽章', rarity: 'common',   icon: '🔴', bonusColor: 'red',    desc: '自带 +1 红球永久加成（抵扣费用并计入进化条件）。' },
  { id: 'badge_black',  name: '常磐徽章', rarity: 'common',   icon: '⚫', bonusColor: 'black',  desc: '自带 +1 黑球永久加成（抵扣费用并计入进化条件）。' },
  { id: 'badge_yellow', name: '枯叶徽章', rarity: 'common',   icon: '🟡', bonusColor: 'yellow', desc: '自带 +1 黄球永久加成（抵扣费用并计入进化条件）。' },
  { id: 'badge_pink',   name: '彩虹徽章', rarity: 'common',   icon: '🩷', bonusColor: 'pink',   desc: '自带 +1 粉球永久加成（抵扣费用并计入进化条件）。' },
  { id: 'badge_blue',   name: '华蓝徽章', rarity: 'common',   icon: '🔵', bonusColor: 'blue',   desc: '自带 +1 蓝球永久加成（抵扣费用并计入进化条件）。' },
  { id: 'exp_share',    name: '学习装置', rarity: 'uncommon', icon: '📟', desc: '每捕捉 3 只宝可梦，额外获得 +1 胜利点数。' },
  { id: 'amulet_coin',  name: '护符金币', rarity: 'uncommon', icon: '🪙', desc: '开局直接获得 +2 初始胜利点数，抢先逼近 18 分终局线。' },
  { id: 'master_box',   name: '大师礼盒', rarity: 'uncommon', icon: '🟣', desc: '开局直接携带 1 颗大师球，随时补齐费用或直奔稀有/传说。' },
  { id: 'oaks_starter', name: '博士赠礼', rarity: 'rare',     icon: '🎁', desc: '开局免费获得 1 只随机一阶宝可梦入队（直接带永久加成与进化跳板）。' },
  { id: 'lucky_egg',    name: '幸运蛋',   rarity: 'rare',     icon: '🥚', desc: '每捕捉 1 只三阶、稀有或传说宝可梦，额外获得 +1 胜利点数。' },
  { id: 'eviolite',     name: '进化奇石', rarity: 'rare',     icon: '💎', desc: '每成功进化 1 次宝可梦，额外获得 +2 胜利点数！进化流神装。' },
];

export const RELIC_MAP = Object.fromEntries(RELICS.map(r => [r.id, r]));

/** Apply equipped roguelike relics to the human player (index 0) at solo match start. */
export function applyOpeningRelics(game, relicIds = []) {
  const valid = [...new Set(relicIds)].filter(id => RELIC_MAP[id]).slice(0, MAX_EQUIPPED_RELICS);
  if (!valid.length) return game;

  const human = game.players[0];
  human.relics = valid;

  // Quick Ball: take 2 random normal balls from supply
  if (valid.includes('quick_ball')) {
    const avail = COLOR_ORDER.filter(c => game.tokenPool[c] > 0);
    for (let i = 0; i < 2 && avail.length > 0; i++) {
      const idx = Math.floor(Math.random() * avail.length);
      const color = avail[idx];
      game.tokenPool[color] -= 1;
      human.tokens[color] += 1;
      if (game.tokenPool[color] <= 0) avail.splice(idx, 1);
    }
    game.log.push('遗物「先机球」生效：开局获得 2 颗随机精灵球。');
  }

  // Master Box: take 1 master ball from supply
  if (valid.includes('master_box') && game.tokenPool.master > 0) {
    game.tokenPool.master -= 1;
    human.tokens.master += 1;
    game.log.push('遗物「大师礼盒」生效：开局获得 1 颗大师球。');
  }

  // Oak's Starter: draw 1 Stage-1 Pokémon directly into purchased team
  if (valid.includes('oaks_starter') && game.decks[1]?.drawPile?.length > 0) {
    const starter = game.decks[1].drawPile.pop();
    if (starter) {
      human.purchased.push(starter);
      game.log.push(`遗物「博士赠礼」生效：${starter.nameZh} 直接加入你的队伍！`);
    }
  }

  refreshPlayerDerived(human);
  return game;
}

/** Pick 3 reward choices after a solo victory (prefer locked relics, fallback to random BP bonus). */
export function rollVictoryChoices(unlockedIds = []) {
  const unlocked = new Set(unlockedIds);
  const locked = RELICS.filter(r => !unlocked.has(r.id));
  const pool = [...locked];
  const choices = [];
  while (choices.length < 3 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const relic = pool.splice(idx, 1)[0];
    choices.push({ kind: 'relic', relic });
  }
  // If fewer than 3 locked relics remain, offer BP bounty choices
  const extraBounties = [
    { kind: 'bp', id: 'bp-35', icon: '✨', name: '冠军星尘 +35 BP', desc: '全部遗物已近集齐，领取额外对战点数！', amount: 35 },
    { kind: 'bp', id: 'bp-50', icon: '🏆', name: '大师宝箱 +50 BP', desc: '高额对战点数奖励。', amount: 50 },
    { kind: 'bp', id: 'bp-65', icon: '🌟', name: '传说荣耀 +65 BP', desc: '传说级训练家专属赏金。', amount: 65 },
  ];
  while (choices.length < 3) {
    choices.push(extraBounties[choices.length]);
  }
  return choices;
}

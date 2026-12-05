// Bilingual i18n (Chinese / English) for Splendor Pokémon, synced with Board & Brew hub ("play-hub-lang")

const LANG_KEY = 'play-hub-lang';

function detectInitialLang() {
  try {
    const urlLang = new URLSearchParams(window.location.search).get('lang');
    if (urlLang === 'en' || urlLang === 'zh') return urlLang;
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // ignore
  }
  return 'zh';
}

let currentLang = detectInitialLang();

export function getLang() {
  return currentLang;
}

export function isEn() {
  return currentLang === 'en';
}

export function setLang(next) {
  currentLang = next === 'en' ? 'en' : 'zh';
  document.documentElement.lang = currentLang === 'en' ? 'en' : 'zh-CN';
  document.documentElement.dataset.lang = currentLang;
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch {
    // ignore
  }
  return currentLang;
}

export function toggleLang() {
  return setLang(currentLang === 'en' ? 'zh' : 'en');
}

const COLORS_ZH = { red: '红球', blue: '蓝球', black: '黑球', pink: '粉球', yellow: '黄球', master: '大师球' };
const COLORS_EN = { red: 'Red Ball', blue: 'Blue Ball', black: 'Black Ball', pink: 'Pink Ball', yellow: 'Yellow Ball', master: 'Master Ball' };

const STAGES_ZH = { 1: '一阶', 2: '二阶', 3: '三阶', rare: '稀有', legendary: '传说' };
const STAGES_EN = { 1: 'Stage 1', 2: 'Stage 2', 3: 'Stage 3', rare: 'Rare', legendary: 'Legendary' };

export function colorName(color) {
  return isEn() ? COLORS_EN[color] || color : COLORS_ZH[color] || color;
}

export function stageName(stage) {
  return isEn() ? STAGES_EN[stage] || String(stage) : STAGES_ZH[stage] || String(stage);
}

export function cardName(card) {
  if (!card) return '';
  return isEn() ? card.name || card.nameZh : card.nameZh || card.name;
}

const DIFF_EN = {
  easy: {
    shortName: 'Novice',
    name: 'Novice · Youngster',
    desc: 'Relaxed practice; occasionally misses optimal plays & evolutions.',
  },
  normal: {
    shortName: 'Standard',
    name: 'Standard · Rival Blue',
    desc: 'Balanced heuristic AI that builds steadily.',
  },
  hard: {
    shortName: 'Elite',
    name: 'Elite · Lance',
    desc: 'Plans evolution chains, focuses balls, and blocks your targets.',
  },
  master: {
    shortName: 'Master',
    name: 'Master · Champion Red',
    desc: 'Multi-step lookahead & sharp blocking—maximum pressure!',
  },
};

const RIVAL_NAME_EN = {
  '短裤小子': 'Youngster',
  '捕虫少年': 'Bug Catcher',
  '迷你裙少女': 'Lass',
  '劲敌小茂': 'Rival Blue',
  '小茂': 'Blue',
  '道馆主小霞': 'Leader Misty',
  '道馆主小刚': 'Leader Brock',
  '四天王渡': 'Elite Lance',
  '四天王菊子': 'Elite Agatha',
  '四天王科拿': 'Elite Lorelei',
  '冠军赤红': 'Champion Red',
  '冠军青绿': 'Champion Green',
  '神秘大师': 'Mystery Master',
  '你': 'You',
};

export function diffShort(spec) {
  if (!spec) return '';
  return isEn() ? DIFF_EN[spec.id]?.shortName || spec.shortName : spec.shortName;
}

export function diffFull(spec) {
  if (!spec) return '';
  return isEn() ? DIFF_EN[spec.id]?.name || spec.name : spec.name;
}

export function diffDesc(spec) {
  if (!spec) return '';
  return isEn() ? DIFF_EN[spec.id]?.desc || spec.desc : spec.desc;
}

export function displayTrainerName(name) {
  if (!isEn() || !name) return name;
  if (RIVAL_NAME_EN[name]) return RIVAL_NAME_EN[name];
  const m = /^训练家\s*(\d+)$/.exec(name);
  if (m) return `Trainer ${m[1]}`;
  for (const [zh, en] of Object.entries(RIVAL_NAME_EN)) {
    if (name.startsWith(zh + ' ')) return en + name.slice(zh.length);
  }
  return name;
}

const ACH_EN = {
  first_win: { name: 'First Spark', desc: 'Win your first fair solo match against any AI.' },
  beat_normal: { name: 'Rival Crusher', desc: 'Defeat Standard (Rival Blue) or higher AI.' },
  beat_hard: { name: 'Elite Challenger', desc: 'Defeat Elite or Master AI.' },
  beat_master: { name: 'Kanto Champion', desc: 'Defeat Master AI in a 100% fair match!' },
  win_3p: { name: 'Triple Threat', desc: 'Win a 3-player solo match (1v2).' },
  win_4p: { name: 'Grand Melee', desc: 'Win a 4-player solo match (1v3).' },
  win_4p_master: { name: 'Supreme Throne', desc: 'Win a 4-player match with a Master AI!' },
  evo_master: { name: 'Evolution Master', desc: 'Complete 3+ evolutions and win in one match.' },
  legend_tamer: { name: 'Legend Tamer', desc: 'Capture at least 1 Legendary Pokémon and win.' },
  no_reserve: { name: 'Pure Victory', desc: 'Win a solo match without reserving any card.' },
  speed_run: { name: 'Lightning Run', desc: 'Win a solo match within 14 rounds.' },
  streak_3: { name: 'Unstoppable', desc: 'Reach a 3-win streak in fair solo mode.' },
};

export function achName(ach) {
  return isEn() ? ACH_EN[ach.id]?.name || ach.name : ach.name;
}

export function achDesc(ach) {
  return isEn() ? ACH_EN[ach.id]?.desc || ach.desc : ach.desc;
}

export function rarityLabel(rarity) {
  if (isEn()) return rarity === 'rare' ? 'Rare' : rarity === 'uncommon' ? 'Uncommon' : 'Common';
  return rarity === 'rare' ? '稀有' : rarity === 'uncommon' ? '罕见' : '普通';
}

const TRACK_EN = {
  pallet: {
    name: 'Pallet Morning Breeze',
    shortName: 'Pallet',
    desc: 'Warm G-major music box & electric piano for relaxed deck building.',
  },
  viridian: {
    name: 'Viridian Trail',
    shortName: 'Viridian',
    desc: 'Upbeat Kanto adventure melody with brisk rhythm.',
  },
  champion: {
    name: 'Champion Showdown',
    shortName: 'Champion',
    desc: 'Bold D-minor tactical battle theme for high-stakes turns.',
  },
};

export function trackName(track) {
  return isEn() ? TRACK_EN[track.id]?.name || track.name : track.name;
}

export function trackShort(track) {
  return isEn() ? TRACK_EN[track.id]?.shortName || track.shortName : track.shortName;
}

export function trackDesc(track) {
  return isEn() ? TRACK_EN[track.id]?.desc || '' : ({
    pallet: '温暖治愈的 G 大调八音盒与电钢，适合轻松构筑',
    viridian: '轻快跳跃的关都冒险旋律，节奏明快有活力',
    champion: '沉稳昂扬的 D 小调策略对决风，激战氛围拉满',
  }[track.id] || '');
}

const DICT = {
  zh: {
    pageTitle: '璀璨宝石 · 宝可梦',
    brandHtml: '璀璨宝石 <span>· 宝可梦</span>',
    navHome: '主菜单',
    navInvite: '邀请链接',
    navRules: '规则',
    navNewGame: '新对局',
    guest: '游客',
    muted: '静音',
    homeTitleHtml: '璀璨宝石<span>宝可梦</span>',
    homeIntro: '收集精灵球，捕捉宝可梦，组建你的关都队伍。',
    homeContinue: '继续对局',
    homeReview: '查看上局',
    homeStart: '开始新局',
    homeOnline: '联机对战',
    homeCatalog: '卡牌列表',
    homeAch: '🏆 挑战成就',
    homeShop: '✨ 积分商城',
    homeRules: '游戏规则',
    homeDex: '收集图鉴',
    backHome: '← 返回主菜单',
    backGame: '← 返回对局',
    onlineTitle: '联机对战',
    catalogTitle: '卡牌列表',
    catalogSearchLabel: '搜索宝可梦',
    catalogSearchPh: '输入名字或图鉴编号',
    filterAll: '全部',
    filterNormal: '进化链',
    filterRare: '稀有',
    filterLegendary: '传说',
    secNormal: '进化链',
    secRare: '稀有宝可梦',
    secLegendary: '传说宝可梦',
    tableTitle: '关都对战桌',
    modeSolo: '单人对战',
    mode2: '双人对战',
    mode3: '三人对战',
    mode4: '四人对战',
    free: '免费',
    none: '无',
    pts: '分',
    captureLabel: '捕捉',
    evolveLabel: '进化',
    soldOut: '已取完',
    specialHeading: '稀有与传说宝可梦',
    specialCounts: '稀有余 {rare} 张 · 传说余 {leg} 张',
    tierHeading: '{stage}宝可梦',
    deckLeft: '牌堆余 {n} 张',
    deckHint: ' · 点左侧牌堆盲留',
    deckHover: '盲抽保留',
    deckEmpty: '{stage}<br>牌堆已空',
    trainersHead: '训练家',
    winThreshold: '终局门槛 {n} 分',
    ballsShort: '球',
    reservedShort: '保留',
    evolvedShort: '进化',
    you: '你',
    supplyDiscard: '归还精灵球',
    supplyEvolve: '回合末进化',
    supplyNormal: '公共精灵球',
    supplySubDiscard: '当前 {have} / {limit}',
    supplySubEvolve: '可选动作',
    supplySubNormal: '大师球来自保留',
    discardGuide: '最多持有 {limit} 个球。点选要归还的球，已选 {picked} / {need}。',
    btnConfirmDiscard: '确认归还',
    evolveGuide: '可选择一次免费进化，或直接结束回合。',
    btnSkipEvolve: '跳过进化',
    noMoves: '当前没有可执行的动作。',
    btnEndTurn: '结束回合',
    takeGuide: '选 {req} 个不同色，或在库存至少 4 个时连点同色取 2 个。',
    takeEmpty: '普通球已取完。请选择一张卡进行捕捉或保留。',
    btnConfirmTake: '确认拿取',
    btnResults: '查看结算',
    wild: '百搭',
    tableauLegend: '上方为球数/永久加成，下方按色与捕捉顺序叠放已捕捉宝可梦（共 {n} 张）',
    reservedHead: '已保留',
    reservedEmpty: '暂无保留卡牌',
    myTeam: '我的队伍',
    otherTeam: '{name}的队伍',
    ballsCap: '{n} / {limit} 球',
    feedHead: '行动动态',
    feedCount: '共 {n} 条记录',
    feedEmpty: '对局已开始，等待行动…',
    tagEvolve: '进化',
    tagBuy: '捕捉',
    tagReserve: '保留',
    tagTake: '拿球',
    tagDiscard: '归还',
    tagMilestone: '战况',
    tagInfo: '动态',
    roundN: '第 {n} 轮',
    cloudSynced: ' · ☁️ 已云同步',
    autoSaved: ' · 自动保存',
    saveOff: ' · 存档不可用',
    turnOver: '对局结束',
    turnAiActed: '{name}刚刚完成行动',
    turnFinal: '最后一轮 · ',
    turnAiThink: '{name}思考中…',
    turnYours: '轮到你了',
    turnOther: '轮到{name}',
    menuTitle: '游戏菜单',
    menuHome: '🏠 返回主菜单',
    menuNew: '＋ 开始新对局',
    menuInvite: '🔗 联机邀请链接',
    menuCatalog: '🃏 卡牌列表',
    menuAch: '🏆 挑战成就',
    menuDex: '📖 宝可梦图鉴',
    menuRules: '❓ 游戏规则',
    menuAudioOff: '🔇 音乐与音效',
    menuMember: '👤 个人中心',
    menuLang: '🌐 语言：中文 → English',
    menuBackHub: '← 返回桌游小馆',
    close: '关闭',
    cancel: '取消',
    done: '完成',
    confirmBlind: '确认盲抽',
    audioTitle: '背景音乐与音效',
    bgmOn: '🎵 背景音乐：开启',
    bgmOff: '🔇 背景音乐：关闭',
    sfxOn: '🔔 互动音效：开启',
    sfxOff: '🔕 互动音效：关闭',
    masterVol: '主音量',
    kantoOst: '关都原创配乐',
  },
  en: {
    pageTitle: 'Splendor · Pokémon',
    brandHtml: 'Splendor <span>· Pokémon</span>',
    navHome: 'Menu',
    navInvite: 'Invite',
    navRules: 'Rules',
    navNewGame: 'New Game',
    guest: 'Guest',
    muted: 'Muted',
    homeTitleHtml: 'Splendor<span>Pokémon</span>',
    homeIntro: 'Collect Poké Balls, capture Kanto Pokémon, and evolve your winning team.',
    homeContinue: 'Continue Match',
    homeReview: 'Review Last Match',
    homeStart: 'New Match',
    homeOnline: 'Online Multiplayer',
    homeCatalog: 'Card List',
    homeAch: '🏆 Achievements',
    homeShop: '✨ Points Shop',
    homeRules: 'Rules',
    homeDex: 'Pokédex',
    backHome: '← Main Menu',
    backGame: '← Back to Table',
    onlineTitle: 'Online Multiplayer',
    catalogTitle: 'Card List',
    catalogSearchLabel: 'Search Pokémon',
    catalogSearchPh: 'Name or Pokédex #',
    filterAll: 'All',
    filterNormal: 'Evolution Lines',
    filterRare: 'Rare',
    filterLegendary: 'Legendary',
    secNormal: 'Evolution Lines',
    secRare: 'Rare Pokémon',
    secLegendary: 'Legendary Pokémon',
    tableTitle: 'Kanto Battle Table',
    modeSolo: 'Solo vs AI',
    mode2: '2P Local',
    mode3: '3P Local',
    mode4: '4P Local',
    free: 'Free',
    none: 'None',
    pts: 'pts',
    captureLabel: 'Cost',
    evolveLabel: 'Evolve',
    soldOut: 'Sold Out',
    specialHeading: 'Rare & Legendary Pokémon',
    specialCounts: 'Rare {rare} left · Legendary {leg} left',
    tierHeading: '{stage} Pokémon',
    deckLeft: '{n} in deck',
    deckHint: ' · Click deck to blind-reserve',
    deckHover: 'Blind Reserve',
    deckEmpty: '{stage}<br>Empty',
    trainersHead: 'Trainers',
    winThreshold: 'Goal {n} pts',
    ballsShort: 'Balls',
    reservedShort: 'Res',
    evolvedShort: 'Evo',
    you: 'You',
    supplyDiscard: 'Return Balls',
    supplyEvolve: 'End-of-Turn Evolution',
    supplyNormal: 'Poké Ball Supply',
    supplySubDiscard: 'Held {have} / {limit}',
    supplySubEvolve: 'Optional',
    supplySubNormal: 'Master Ball via Reserve',
    discardGuide: 'Max {limit} balls held. Select balls to return: {picked} / {need}.',
    btnConfirmDiscard: 'Confirm Return',
    evolveGuide: 'Choose one free evolution, or skip to end your turn.',
    btnSkipEvolve: 'Skip Evolution',
    noMoves: 'No legal actions available.',
    btnEndTurn: 'End Turn',
    takeGuide: 'Pick {req} different colors, or click same color twice for ×2 (requires ≥ 4).',
    takeEmpty: 'Standard balls empty. Capture or reserve a Pokémon card.',
    btnConfirmTake: 'Confirm Take',
    btnResults: 'View Results',
    wild: 'Wild',
    tableauLegend: 'Top: balls / permanent bonuses · Bottom: captured Pokémon stacked by color ({n} total)',
    reservedHead: 'Reserved',
    reservedEmpty: 'No reserved cards yet',
    myTeam: 'My Team',
    otherTeam: "{name}'s Team",
    ballsCap: '{n} / {limit} balls',
    feedHead: 'Action Feed',
    feedCount: '{n} events',
    feedEmpty: 'Match started. Waiting for first action…',
    tagEvolve: 'Evolve',
    tagBuy: 'Capture',
    tagReserve: 'Reserve',
    tagTake: 'Take',
    tagDiscard: 'Return',
    tagMilestone: 'Notice',
    tagInfo: 'Info',
    roundN: 'Round {n}',
    cloudSynced: ' · ☁️ Synced',
    autoSaved: ' · Auto-saved',
    saveOff: ' · Save Off',
    turnOver: 'Game Over',
    turnAiActed: '{name} just acted',
    turnFinal: 'Final Round · ',
    turnAiThink: '{name} thinking…',
    turnYours: 'Your Turn',
    turnOther: "{name}'s Turn",
    menuTitle: 'Game Menu',
    menuHome: '🏠 Main Menu',
    menuNew: '＋ New Match',
    menuInvite: '🔗 Invite Link',
    menuCatalog: '🃏 Card List',
    menuAch: '🏆 Achievements',
    menuDex: '📖 Pokédex',
    menuRules: '❓ Rules',
    menuAudioOff: '🔇 Music & SFX',
    menuMember: '👤 Member Profile',
    menuLang: '🌐 Language: English → 中文',
    menuBackHub: '← Board & Brew Hub',
    close: 'Close',
    cancel: 'Cancel',
    done: 'Done',
    confirmBlind: 'Blind Reserve',
    audioTitle: 'Music & SFX',
    bgmOn: '🎵 Music: On',
    bgmOff: '🔇 Music: Off',
    sfxOn: '🔔 SFX: On',
    sfxOff: '🔕 SFX: Off',
    masterVol: 'Master Volume',
    kantoOst: 'Kanto Original BGM',
  },
};

export function t(key, vars = null) {
  const table = DICT[currentLang] || DICT.zh;
  let str = table[key] ?? DICT.zh[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll('{' + k + '}', String(v));
    }
  }
  return str;
}

/**
 * Translate Chinese engine/UI action feed lines to English on the fly.
 */
export function formatFeedLine(line, zhToEnPokemon = null) {
  if (!isEn() || !line) return line;
  let out = String(line);
  if (zhToEnPokemon) {
    for (const [zh, en] of zhToEnPokemon) {
      if (out.includes(zh)) out = out.replaceAll(zh, en);
    }
  }
  for (const [zh, en] of Object.entries(RIVAL_NAME_EN)) {
    if (out.includes(zh)) out = out.replaceAll(zh, en);
  }
  out = out.replace(/训练家\s*(\d+)/g, 'Trainer $1');
  out = out.replace(/^你\s/, 'You ');
  return out
    .replaceAll('先手开局', 'goes first')
    .replaceAll('跳过进化，结束回合', 'skipped evolution and ended turn')
    .replaceAll('（大师球 +1）', ' (+1 Master Ball)')
    .replaceAll('牌堆盲抽保留 1 张卡', ' deck: blind-reserved 1 card')
    .replaceAll('从', 'from ')
    .replaceAll('盲抽保留', 'blind-reserved')
    .replaceAll('触发最终回合！', 'triggered the Final Round!')
    .replaceAll('最终回合', 'Final Round')
    .replaceAll('进化为', 'evolved into ')
    .replaceAll('进化了', 'evolved ')
    .replaceAll('进化', 'evolved ')
    .replaceAll('捕捉了', 'captured ')
    .replaceAll('捕捉', 'captured ')
    .replaceAll('保留了', 'reserved ')
    .replaceAll('保留', 'reserved ')
    .replaceAll('拿取 2 个', 'took 2× ')
    .replaceAll('拿取 ', 'took ')
    .replaceAll('拿取', 'took ')
    .replaceAll('归还 ', 'returned ')
    .replaceAll('归还', 'returned ')
    .replaceAll('获得', 'gained ')
    .replaceAll('获胜', 'wins!')
    .replaceAll('平局', 'Draw')
    .replaceAll('一阶', 'Stage 1')
    .replaceAll('二阶', 'Stage 2')
    .replaceAll('三阶', 'Stage 3')
    .replaceAll('稀有', 'Rare')
    .replaceAll('传说', 'Legendary')
    .replaceAll('红球', 'Red Ball')
    .replaceAll('蓝球', 'Blue Ball')
    .replaceAll('黑球', 'Black Ball')
    .replaceAll('粉球', 'Pink Ball')
    .replaceAll('黄球', 'Yellow Ball')
    .replaceAll('大师球', 'Master Ball')
    .replaceAll('个球', ' balls')
    .replaceAll('分', ' pts')
    .replaceAll('、', ', ');
}

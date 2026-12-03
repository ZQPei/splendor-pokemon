import { CARDS } from './data/cards.mjs';
import { audio, BGM_TRACKS } from './audio.mjs?v=8';
import {
  ACHIEVEMENTS, ACHIEVEMENT_MAP, AI_DIFFICULTIES, AI_DIFFICULTY_ORDER, MULTI_AI_PTS_MULT,
  calcSoloPointsReward, evaluateNewAchievements, pickRivalProfile,
} from './data/relics.mjs?v=9';
import { createAiPolicy } from './ai/heuristic.mjs';
import { attachOnline, dismissRoomUrl, inviteFields, openOnline, sendRoomAction } from './online.mjs';
import {
  COLOR_ORDER, PAYABLE_ORDER, HAND_LIMIT, MAX_RESERVED, WIN_THRESHOLD, TAKE_TWO_MIN_PILE,
  applyAction, computePayment, createGame, emptyPool, gameWinners,
  legalEvolutions, legalMoves, makeRng, passTurn, refreshPlayerDerived, totalTokens,
} from './engine/index.mjs';

const colors = { red: '红球', blue: '蓝球', black: '黑球', pink: '粉球', yellow: '黄球', master: '大师球' };
const stages = { 1: '一阶', 2: '二阶', 3: '三阶', rare: '稀有', legendary: '传说' };
const byId = new Map(CARDS.map(card => [card.id, card]));
const variantsBySpecies = new Map();
for (const card of CARDS) {
  if (!variantsBySpecies.has(card.speciesId)) variantsBySpecies.set(card.speciesId, []);
  variantsBySpecies.get(card.speciesId).push(card);
}
const bySpecies = new Map([...variantsBySpecies].map(([id, cards]) => [id, cards[0]]));
const catalogSections = { normal: '进化链', rare: '稀有宝可梦', legendary: '传说宝可梦' };
const evolutionTargets = new Set(CARDS.map(card => card.evolvesToSpeciesId).filter(Boolean));
const families = [...bySpecies.values()]
  .filter(card => !evolutionTargets.has(card.speciesId))
  .sort((first, second) => first.dexId - second.dexId)
  .map(root => {
    const family = [];
    for (let card = root; card; card = bySpecies.get(card.evolvesToSpeciesId)) family.push(card);
    return family;
  });
const modes = { solo: '单人对战', 2: '双人对战', 3: '三人对战', 4: '四人对战' };
const saveKey = 'splendor-pokemon.kanto.v1';
const metaKey = 'splendor-pokemon.roguelike.v1';
const screens = {
  home: document.querySelector('#home-screen'),
  catalog: document.querySelector('#catalog-screen'),
  game: document.querySelector('#game-screen'),
  online: document.querySelector('#online-screen'),
};
const search = document.querySelector('#card-search');
const modal = document.querySelector('#modal');
const market = document.querySelector('#market');
const trainers = document.querySelector('#trainers');
const supply = document.querySelector('#supply');
const team = document.querySelector('#team');
const status = document.querySelector('#announcement');
const avatarIds = [25, 133, 4, 7];

function restoreMeta() {
  const base = {
    wins: 0, streak: 0, bestStreak: 0,
    difficulty: 'hard', soloCount: 2, aiRoster: ['hard', 'hard', 'hard'],
    achievements: [], beaten: [],
  };
  try {
    const raw = JSON.parse(localStorage.getItem(metaKey) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    const diff = AI_DIFFICULTIES[raw.difficulty] ? raw.difficulty : 'hard';
    const sc = [2, 3, 4].includes(Number(raw.soloCount)) ? Number(raw.soloCount) : 2;
    const roster = Array.from({ length: 3 }, (_, i) =>
      AI_DIFFICULTIES[raw.aiRoster?.[i]] ? raw.aiRoster[i] : diff
    );
    return {
      wins: Math.max(0, Number(raw.wins) || 0),
      streak: Math.max(0, Number(raw.streak) || 0),
      bestStreak: Math.max(0, Number(raw.bestStreak) || 0),
      difficulty: diff,
      soloCount: sc,
      aiRoster: roster,
      achievements: Array.isArray(raw.achievements) ? raw.achievements.filter(id => ACHIEVEMENT_MAP[id]) : [],
      beaten: Array.isArray(raw.beaten) ? raw.beaten.filter(id => AI_DIFFICULTIES[id]) : [],
    };
  } catch {
    return base;
  }
}

let meta = restoreMeta();
const CLOUD_GAME_SLUG = 'splendor-pokemon';
let localSavedAt = 0;
let cloudSyncTimer = null;
let cloudSyncedUserId = '';
let cloudSyncBadge = ''; // '' | 'syncing' | 'synced'

function saveMeta(skipCloud = false) {
  try { localStorage.setItem(metaKey, JSON.stringify(meta)); } catch {}
  if (!skipCloud) scheduleCloudSync(false);
}

let mode = 'solo';
let aiDifficulty = meta.difficulty;
let soloCount = meta.soloCount;
let soloRoster = meta.aiRoster.slice();
const aiPolicies = Object.fromEntries(AI_DIFFICULTY_ORDER.map(key => [key, createAiPolicy(key)]));
let humanReservedInMatch = false;
let lastVictorySummary = null; // { basePts, streakBonus, achPts, totalPts, playerCount, newAchievements, syncStatus }
const discovered = new Set();
let state = restore();
let localState = state;
let networkGame = false;
let remoteRoom;
let screen = 'home';
let catalogOrigin = 'home';
let catalogFilter = 'all';
let selected = emptyPool();
let teamTab = 'inventory';
let aiTimer;
let saved = true;

function soloSummaryLabel() {
  if (!state) return '单人 · ' + AI_DIFFICULTIES[aiDifficulty].name;
  const aiPlayers = state.players.filter(p => p.isAI);
  const count = state.players.length;
  const diffs = aiPlayers.map(p => (AI_DIFFICULTIES[p.aiDifficulty] ? p.aiDifficulty : aiDifficulty));
  const unique = [...new Set(diffs)];
  if (count === 2) {
    return '单人 2 人 · ' + (AI_DIFFICULTIES[diffs[0] ?? aiDifficulty]?.name ?? '');
  }
  if (unique.length === 1) {
    return '单人 ' + count + ' 人 · 全员' + AI_DIFFICULTIES[unique[0]].shortName;
  }
  return '单人 ' + count + ' 人 · ' + diffs.map(k => AI_DIFFICULTIES[k].shortName).join('/');
}

function start(nextMode, opts = {}) {
  mode = nextMode;
  if (typeof opts === 'string') opts = { difficulty: opts };
  const nextCount = [2, 3, 4].includes(Number(opts.soloCount)) ? Number(opts.soloCount) : soloCount;
  if (mode === 'solo') {
    soloCount = nextCount;
    meta.soloCount = nextCount;
    const needed = nextCount - 1;
    const nextRoster = Array.from({ length: 3 }, (_, i) => {
      const candidate = opts.roster?.[i] ?? (opts.difficulty && i < needed ? opts.difficulty : soloRoster[i]);
      return AI_DIFFICULTIES[candidate] ? candidate : aiDifficulty;
    });
    soloRoster = nextRoster;
    aiDifficulty = nextRoster[0];
    meta.difficulty = aiDifficulty;
    meta.aiRoster = nextRoster.slice();
    saveMeta();
  }
  lastVictorySummary = null;
  humanReservedInMatch = false;
  const count = mode === 'solo' ? soloCount : Number(mode);
  const usedNames = new Set(['你']);
  const players = Array.from({ length: count }, (_, index) => {
    if (mode !== 'solo') {
      return { id: 'p' + index, name: '训练家 ' + (index + 1), isAI: false, avatarId: avatarIds[index] };
    }
    if (index === 0) {
      return { id: 'p0', name: '你', isAI: false, avatarId: 25 };
    }
    const diff = soloRoster[index - 1] || aiDifficulty;
    const profile = pickRivalProfile(diff, usedNames);
    return {
      id: 'p' + index,
      name: profile.name,
      isAI: true,
      aiDifficulty: diff,
      avatarId: profile.avatarId,
    };
  });
  return createGame({ players, cards: CARDS, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
}

function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (!data || !Object.hasOwn(modes, data.mode) || !Array.isArray(data.state?.players)) return null;
    for (const player of data.state.players) refreshPlayerDerived(player);
    mode = data.mode;
    if (AI_DIFFICULTIES[data.aiDifficulty]) {
      aiDifficulty = data.aiDifficulty;
    }
    if (mode === 'solo' && [2, 3, 4].includes(data.state.players.length)) {
      soloCount = data.state.players.length;
      const aiPlayers = data.state.players.filter(p => p.isAI);
      aiPlayers.forEach((p, idx) => {
        if (AI_DIFFICULTIES[p.aiDifficulty]) soloRoster[idx] = p.aiDifficulty;
      });
    }
    for (const species of data.discovered ?? []) if (bySpecies.has(species)) discovered.add(species);
    localSavedAt = Number(data.savedAt) || 0;
    return data.state;
  } catch {
    return null;
  }
}

function save(skipCloud = false) {
  localSavedAt = Date.now();
  try {
    localStorage.setItem(saveKey, JSON.stringify({
      mode, aiDifficulty, state, discovered: [...discovered], savedAt: localSavedAt,
    }));
    saved = true;
  } catch {
    saved = false;
  }
  if (!skipCloud) scheduleCloudSync(Boolean(state?.isGameOver));
}

function buildCloudPayload() {
  return {
    version: 1,
    savedAt: localSavedAt || Date.now(),
    meta: {
      wins: meta.wins,
      streak: meta.streak,
      bestStreak: meta.bestStreak,
      difficulty: meta.difficulty,
      soloCount: meta.soloCount,
      aiRoster: meta.aiRoster.slice(0, 3),
      achievements: meta.achievements.slice(),
      beaten: meta.beaten.slice(),
    },
    discovered: [...discovered],
    gameSave: localState && !networkGame ? { mode, aiDifficulty, state: localState } : null,
  };
}

function scheduleCloudSync(immediate = false) {
  if (!window.HubMember?.saveCloudSave) return;
  const snap = window.HubMember.getState();
  if (!snap?.isMember) return;
  clearTimeout(cloudSyncTimer);
  const run = async () => {
    cloudSyncBadge = 'syncing';
    const res = await window.HubMember.saveCloudSave(CLOUD_GAME_SLUG, buildCloudPayload());
    cloudSyncBadge = res?.ok ? 'synced' : '';
    if (screen === 'home') renderHome();
    else if (screen === 'game' && !networkGame) {
      const el = document.querySelector('#match-summary');
      if (el) {
        const modeLabel = mode === 'solo' ? soloSummaryLabel() : modes[mode];
        el.textContent = modeLabel + ' · 第 ' + roundNumber() + ' 轮' +
          (cloudSyncBadge === 'synced' ? ' · ☁️ 已云同步' : saved ? ' · 自动保存' : ' · 存档不可用');
      }
    }
  };
  if (immediate) void run();
  else cloudSyncTimer = setTimeout(() => { void run(); }, 900);
}

async function pullCloudSave(userId) {
  if (!window.HubMember?.loadCloudSave || !userId || cloudSyncedUserId === userId) return;
  cloudSyncedUserId = userId;
  const res = await window.HubMember.loadCloudSave(CLOUD_GAME_SLUG);
  const cloud = res?.save;
  if (!cloud || typeof cloud !== 'object') {
    // First time this member plays on cloud: seed cloud with local progress if any
    if (localState || meta.wins > 0 || meta.achievements.length > 0 || discovered.size > 0) {
      scheduleCloudSync(true);
    }
    return;
  }

  let needsPushBack = false;
  const cm = cloud.meta && typeof cloud.meta === 'object' ? cloud.meta : {};
  const cloudSavedAt = Number(cloud.savedAt) || Number(res.updatedAt) || 0;

  // Lossless union for achievements, beaten difficulties, and discovered Pokédex
  const prevAchLen = meta.achievements.length;
  const prevBeatenLen = meta.beaten.length;
  const prevDiscLen = discovered.size;
  const cloudAch = Array.isArray(cm.achievements) ? cm.achievements.filter(id => ACHIEVEMENT_MAP[id]) : [];
  const cloudBeaten = Array.isArray(cm.beaten) ? cm.beaten.filter(id => AI_DIFFICULTIES[id]) : [];
  const cloudDisc = Array.isArray(cloud.discovered) ? cloud.discovered.filter(id => bySpecies.has(id)) : [];

  meta.achievements = [...new Set([...meta.achievements, ...cloudAch])];
  meta.beaten = [...new Set([...meta.beaten, ...cloudBeaten])];
  for (const sp of cloudDisc) discovered.add(sp);
  meta.wins = Math.max(meta.wins, Number(cm.wins) || 0);
  meta.bestStreak = Math.max(meta.bestStreak, Number(cm.bestStreak) || 0);
  meta.streak = cloudSavedAt > localSavedAt
    ? (Number(cm.streak) || 0)
    : Math.max(meta.streak, Number(cm.streak) || 0);
  if (AI_DIFFICULTIES[cm.difficulty] && cloudSavedAt > localSavedAt) {
    meta.difficulty = cm.difficulty;
    aiDifficulty = cm.difficulty;
  }
  if ([2, 3, 4].includes(Number(cm.soloCount)) && cloudSavedAt > localSavedAt) {
    meta.soloCount = Number(cm.soloCount);
    soloCount = meta.soloCount;
  }
  if (Array.isArray(cm.aiRoster) && cloudSavedAt > localSavedAt) {
    meta.aiRoster = Array.from({ length: 3 }, (_, i) =>
      AI_DIFFICULTIES[cm.aiRoster[i]] ? cm.aiRoster[i] : meta.difficulty
    );
    soloRoster = meta.aiRoster.slice();
  }
  if (meta.achievements.length > cloudAch.length || meta.beaten.length > cloudBeaten.length ||
      discovered.size > cloudDisc.length || meta.wins > (Number(cm.wins) || 0)) {
    needsPushBack = true;
  }
  saveMeta(true);

  // Restore cloud match progress if newer than local (or no local match exists)
  const cg = cloud.gameSave;
  if (!networkGame && cg && Object.hasOwn(modes, cg.mode) && Array.isArray(cg.state?.players) &&
      (!localState || cloudSavedAt > localSavedAt)) {
    for (const p of cg.state.players) refreshPlayerDerived(p);
    mode = cg.mode;
    if (AI_DIFFICULTIES[cg.aiDifficulty]) aiDifficulty = cg.aiDifficulty;
    if (mode === 'solo' && [2, 3, 4].includes(cg.state.players.length)) {
      soloCount = cg.state.players.length;
      cg.state.players.filter(p => p.isAI).forEach((p, idx) => {
        if (AI_DIFFICULTIES[p.aiDifficulty]) soloRoster[idx] = p.aiDifficulty;
      });
    }
    state = cg.state;
    localState = state;
    localSavedAt = cloudSavedAt;
    try {
      localStorage.setItem(saveKey, JSON.stringify({
        mode, aiDifficulty, state, discovered: [...discovered], savedAt: localSavedAt,
      }));
    } catch {}
  } else if (localState && localSavedAt > cloudSavedAt) {
    needsPushBack = true;
  } else if (prevDiscLen !== discovered.size || prevAchLen !== meta.achievements.length || prevBeatenLen !== meta.beaten.length) {
    try {
      if (localState) {
        localStorage.setItem(saveKey, JSON.stringify({
          mode, aiDifficulty, state: localState, discovered: [...discovered], savedAt: localSavedAt || Date.now(),
        }));
      }
    } catch {}
  }

  cloudSyncBadge = 'synced';
  if (screen === 'home') renderHome();
  else if (screen === 'game' && !networkGame && state) render();
  if (needsPushBack) scheduleCloudSync(true);
}

const player = () => state.players[state.currentPlayerIndex];
const isHuman = () => screen === 'game' && !state.isGameOver &&
  (networkGame ? player().id === remoteRoom.you : !player().isAI);
const mainAction = () => isHuman() && !state.awaitingDiscard && !state.awaitingEvolve;
const disabled = condition => condition ? ' disabled' : '';
const esc = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const artwork = dexId => './assets/' + dexId + '.webp';
const ball = color => '<i class="ball" data-color="' + color + '" aria-hidden="true"></i>';

function orderedCostColors(values) {
  return PAYABLE_ORDER
    .filter(color => values[color] > 0)
    .sort((a, b) => values[b] - values[a] || PAYABLE_ORDER.indexOf(a) - PAYABLE_ORDER.indexOf(b));
}

function costs(values, emptyMessage = '免费') {
  const list = orderedCostColors(values);
  if (!list.length) return '<span class="free">' + emptyMessage + '</span>';
  return '<span class="costs">' + list.map(color =>
    '<span class="cost" title="' + colors[color] + '" aria-label="' + colors[color] + ' ' + values[color] + '">' +
      ball(color) + '<span>' + values[color] + '</span></span>'
  ).join('') + '</span>';
}

function points(card) {
  return '<span class="score-badge" title="' + card.points + ' 分"><i aria-hidden="true">★</i>' + card.points + '</span>';
}

function renderHome() {
  const continueButton = document.querySelector('#continue-game');
  const newGame = document.querySelector('#home-new-game');
  const summary = document.querySelector('#home-save');
  continueButton.hidden = !state;
  summary.hidden = !state;
  newGame.className = state ? 'home-secondary' : 'primary';
  if (!state) return;
  continueButton.textContent = state.isGameOver ? '查看上局' : '继续对局';
  const modeLabel = mode === 'solo' ? soloSummaryLabel() : modes[mode];
  const cloudTag = window.HubMember?.getState?.()?.isMember && cloudSyncBadge === 'synced' ? ' · ☁️ 已云同步' : '';
  summary.textContent = modeLabel + ' · ' + (state.isGameOver ? '已结算' : '第 ' + roundNumber() + ' 轮') +
    (meta.wins ? ' · 胜场 ' + meta.wins + ' / 连胜 ' + meta.streak : '') + cloudTag;
}

function showScreen(next, focus = true) {
  screen = next;
  clearTimeout(aiTimer);
  if (modal.open) modal.close();
  for (const [name, element] of Object.entries(screens)) element.hidden = name !== screen;
  document.querySelector('#game-tools').hidden = screen !== 'game';
  document.querySelector('[data-do="invite"]').hidden = !networkGame;
  document.querySelector('#game-tools [data-do="setup"]').hidden = networkGame;
  const networkStatus = document.querySelector('#network-status');
  networkStatus.dataset.active = String(networkGame);
  networkStatus.hidden = !networkGame || !networkStatus.textContent;
  if (screen === 'home') renderHome();
  if (screen === 'catalog') {
    document.querySelector('#catalog-back').textContent = catalogOrigin === 'game' ? '← 返回对局' : '← 返回主菜单';
    renderCatalog();
  }
  if (screen === 'game') render();
  window.scrollTo(0, 0);
  if (focus) screens[screen].querySelector('h1').focus({ preventScroll: true });
}

function receiveRoom(room) {
  remoteRoom = room;
  if (!room) {
    if (networkGame) {
      networkGame = false;
      state = localState;
      showScreen('online');
    }
    return;
  }
  if (!room.state || (!networkGame && screen !== 'online')) return;
  const finishedNow = room.state.isGameOver && !state?.isGameOver;
  const entered = !networkGame || screen === 'online';
  networkGame = true;
  state = room.state;
  selected = emptyPool();
  if (entered) {
    teamTab = 'inventory';
    showScreen('game');
  } else if (screen === 'game') {
    render();
  }
  if (finishedNow && screen === 'game' && !modal.open) showResults();
}

function catalogSpecies(card) {
  const variants = variantsBySpecies.get(card.speciesId);
  return '<div class="catalog-entry"><button type="button" class="catalog-species" data-do="catalog-card" data-id="' + card.speciesId +
    '" aria-label="查看' + card.nameZh + '，' + variants.length + ' 张卡"><span class="catalog-art" data-color="' +
    card.bonus + '"><img loading="lazy" src="' + artwork(card.dexId) + '" alt=""></span><strong>' +
    card.nameZh + '</strong></button><div class="catalog-inline-variants">' + variants.map((variant, index) =>
      '<section class="catalog-inline-variant" aria-label="' + card.nameZh + '卡牌 ' + (index + 1) + '">' +
      '<p class="catalog-variant-title">' + (variants.length > 1 ? '<span>卡 ' + (index + 1) + '</span>' : '') +
      '<strong>' + variant.points + ' 分</strong></p>' +
      '<p><span>捕捉</span>' + costs(variant.cost) + '</p><p><span>进化</span>' +
      (variant.evolveCost ? costs(variant.evolveCost) : '<span class="free">无</span>') + '</p></section>'
    ).join('') + '</div></div>';
}

function catalogFamily(cards) {
  return '<div class="catalog-family">' + cards.map(card =>
    catalogSpecies(card) + (card.evolvesToSpeciesId ? '<div class="catalog-step" aria-label="进化所需永久加成">' +
      '<span class="catalog-arrow" aria-hidden="true">→</span>' + costs(card.evolveCost) + '</div>' : '')
  ).join('') + '</div>';
}

function renderCatalog() {
  const query = search.value.trim().toLowerCase();
  const dexQuery = /^#?\d+$/.test(query) ? Number(query.replace('#', '')) : null;
  const filtered = families.filter(family =>
    (catalogFilter === 'all' || family[0].kind === catalogFilter) &&
    family.some(card => card.nameZh.includes(query) || card.name.toLowerCase().includes(query) || card.dexId === dexQuery)
  );
  for (const button of screens.catalog.querySelectorAll('[data-do="catalog-filter"]')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === catalogFilter));
  }
  document.querySelector('#catalog-result').textContent = query ?
    (filtered.length ? '找到 ' + filtered.length + ' 组相关卡牌' : '没有找到匹配的宝可梦。') : '';
  document.querySelector('#catalog-groups').innerHTML = Object.entries(catalogSections).map(([kind, title]) => {
    const group = filtered.filter(family => family[0].kind === kind);
    if (!group.length) return '';
    const className = kind === 'normal' ? 'catalog-chains' : 'catalog-singles';
    return '<section class="catalog-section" aria-label="' + title + '"><h2>' + title + '</h2><div class="' +
      className + '">' + group.map(family => kind === 'normal' ? catalogFamily(family) : catalogSpecies(family[0])).join('') +
      '</div></section>';
  }).join('');
}

function showCatalogCard(id) {
  const variants = variantsBySpecies.get(id);
  const card = variants[0];
  const type = stages[card.kind === 'normal' ? card.stage : card.kind];
  const next = bySpecies.get(card.evolvesToSpeciesId);
  const body = '<div class="catalog-detail-head"><img class="detail-art" alt="" data-color="' + card.bonus +
    '" src="' + artwork(card.dexId) + '"><div><p>' + type + '宝可梦 · ' + variants.length + ' 张卡</p>' +
    (next ? '<p>进化为 <strong>' + next.nameZh + '</strong></p><p>所需永久加成 ' + costs(card.evolveCost) + '</p>' : '') +
    '</div></div><div class="catalog-variants">' + variants.map((variant, index) =>
      '<section class="catalog-variant"><h3>卡牌 ' + (index + 1) + ' ' + points(variant) + '</h3>' +
      '<p>捕捉费用 ' + costs(variant.cost) + '</p><p>永久加成 ' + costs({ [variant.bonus]: variant.bonusAmount }) +
      '</p></section>'
    ).join('') + '</div>';
  showDialog(card.nameZh, body);
}

function costPips(values) {
  const list = orderedCostColors(values);
  if (!list.length) return '';
  return '<span class="card-costs" aria-label="捕捉费用"><span class="costs-label">捕捉</span>' + list.map(color =>
    '<span class="cost-row" data-color="' + color + '" title="' + colors[color] + ' ' + values[color] +
    '" aria-label="' + colors[color] + ' ' + values[color] + '">' +
      '<span class="cost-num">' + values[color] + '</span>' + ball(color) +
    '</span>'
  ).join('') + '</span>';
}

function evolutionCrest(card) {
  if (!card.evolvesToSpeciesId || !card.evolveCost) return '';
  const next = bySpecies.get(card.evolvesToSpeciesId);
  if (!next) return '';
  const reqColor = PAYABLE_ORDER.find(color => card.evolveCost[color] > 0);
  if (!reqColor) return '';
  const reqCount = card.evolveCost[reqColor];
  return '<span class="evo-crest" title="需 ' + reqCount + ' 个' + colors[reqColor] +
    '永久加成，可进化为' + next.nameZh + '">' +
    '<span class="evo-sprite-wrap" data-color="' + next.bonus + '">' +
      '<img loading="lazy" src="' + artwork(next.dexId) + '" alt="' + next.nameZh + '">' +
    '</span>' +
    '<span class="evo-house" data-color="' + reqColor + '">' +
      '<span class="evo-count">' + reqCount + '</span>' + ball(reqColor) +
    '</span></span>';
}

function cardButton(card, source = 'board') {
  if (!card) return '<div class="empty-card">已取完</div>';
  const affordable = source !== 'owned' && mainAction() && computePayment(player(), card);
  const buttonAttrs = 'type="button" data-do="card" data-id="' + card.id + '" data-source="' + source +
    '" aria-label="查看' + card.nameZh + '"';
  const isSpecial = card.kind !== 'normal';
  const centerBadge = isSpecial
    ? '<span class="special-crest ' + card.kind + '">' + (card.kind === 'legendary' ? '★ 传说' : '稀有') + '</span>'
    : evolutionCrest(card);
  const bonusLabel = card.bonus
    ? '<span class="card-bonus' + (card.bonusAmount > 1 ? ' double' : '') + '" data-color="' + card.bonus +
      '" title="永久加成：' + colors[card.bonus] + ' +' + card.bonusAmount + '">' +
      ball(card.bonus) + (card.bonusAmount > 1 ? ball(card.bonus) : '') + '</span>'
    : '';
  return '<button ' + buttonAttrs + ' class="card' + (affordable ? ' affords' : '') +
    (isSpecial ? ' is-special kind-' + card.kind : '') +
    '" data-color="' + (card.bonus ?? 'master') + '" data-stage="' + (isSpecial ? card.kind : card.stage) + '">' +
    '<span class="card-frame">' +
      '<span class="card-top">' +
        '<span class="card-pts' + (card.points > 0 ? '' : ' zero') + '" title="' + card.points + ' 分">' +
          (card.points > 0 ? card.points : '') + '</span>' +
        centerBadge +
        bonusLabel +
      '</span>' +
      '<span class="card-stage">' +
        '<img class="card-sprite" src="' + artwork(card.dexId) + '" alt="">' +
        (source === 'owned' ? '' : costPips(card.cost)) +
        '<span class="card-name-pill">' + card.nameZh + '</span>' +
      '</span>' +
    '</span></button>';
}

function renderMarket() {
  const decks = state.decks;
  const rareRem = decks.rare.drawPile.length + (decks.rare.faceUp[0] ? 1 : 0);
  const legRem = decks.legendary.drawPile.length + (decks.legendary.faceUp[0] ? 1 : 0);
  const specialSlot = (key, label) => decks[key].faceUp[0]
    ? cardButton(decks[key].faceUp[0])
    : '<div class="empty-card">' + label + '已取完</div>';

  const specialsRow = '<section class="tier tier-special" data-tier="special"><div class="tier-header">' +
    '<div class="tier-title"><span class="stage-icon" aria-hidden="true">★</span><h2>稀有与传说宝可梦</h2></div>' +
    '<span class="special-counts">稀有余 ' + rareRem + ' 张 · 传说余 ' + legRem + ' 张</span></div>' +
    '<div class="cards specials-grid">' +
      specialSlot('rare', '稀有宝可梦') +
      specialSlot('legendary', '传说宝可梦') +
    '</div></section>';

  market.innerHTML = specialsRow +
    [3, 2, 1].map(tier => {
      const deck = decks[tier];
      const drawCount = deck.drawPile.length;
      const canDraw = mainAction() && player().reserved.length < MAX_RESERVED && drawCount > 0;
      return '<section class="tier" data-tier="' + tier + '"><div class="tier-header"><div class="tier-title">' +
        '<span class="stage-icon" aria-hidden="true">' + tier + '</span><h2>' + stages[tier] +
        '宝可梦</h2></div><button type="button" class="deck" data-do="deck" data-id="' + tier +
        '" aria-label="从' + stages[tier] + '牌堆盲抽，剩余 ' + drawCount + ' 张"' + disabled(!canDraw) + '>' +
        '牌堆 · ' + drawCount + ' 张</button></div><div class="cards">' +
        deck.faceUp.map(card => cardButton(card)).join('') + '</div></section>';
    }).join('');
}

function renderTrainers() {
  const isMulti = state.players.length >= 3;
  const hubSnap = window.HubMember?.getState?.();
  trainers.innerHTML = '<div class="panel-heading"><h2>训练家</h2><span>终局门槛 ' + WIN_THRESHOLD +
    ' 分</span></div><div class="trainer-list' + (isMulti ? ' multi' : '') + '">' +
    state.players.map((person, index) => {
      const diffKey = AI_DIFFICULTIES[person.aiDifficulty] ? person.aiDifficulty : aiDifficulty;
      const diffSpec = AI_DIFFICULTIES[diffKey];
      const avId = person.avatarId ?? (person.isAI ? diffSpec?.avatarId ?? 133 : avatarIds[index]);
      const diffBadge = person.isAI ? ' · ' + diffSpec.shortName : '';
      const isMeSolo = !networkGame && mode === 'solo' && index === 0;
      const isMeOnline = networkGame && person.id === remoteRoom.you;
      const useMember = (isMeSolo || isMeOnline) && hubSnap?.isMember && window.HubMember;
      const avatarHtml = useMember
        ? window.HubMember.renderAvatarHtml({ size: isMulti ? 28 : 34 })
        : '<img class="avatar" alt="" src="' + artwork(avId) + '">';
      const displayName = useMember && isMeSolo ? hubSnap.user.nickname : person.name;
      return '<button type="button" data-do="trainer" data-id="' + index + '" class="trainer' +
        (state.currentPlayerIndex === index && !state.isGameOver ? ' active' : '') +
        '">' + avatarHtml + '<span><span class="who">' +
        esc(displayName) + diffBadge +
        (isMeOnline ? ' · 你' : '') + '</span><span class="trainer-counts"><span>球 ' +
        totalTokens(person.tokens) + '</span><span>保留 ' + person.reserved.length + '</span><span>进化 ' +
        person.evolved.length + '</span></span></span><span class="trainer-points">' + person.points +
        ' <small>分</small></span></button>';
    }).join('') + '</div>';
}

function takeAction() {
  const chosen = COLOR_ORDER.filter(color => selected[color] > 0);
  if (chosen.length === 1 && selected[chosen[0]] === 2) return { type: 'TAKE_TWO', color: chosen[0] };
  const required = Math.min(3, COLOR_ORDER.filter(color => state.tokenPool[color] > 0).length);
  if (required > 0 && (chosen.length === required || (required === 2 && chosen.length === 1))) {
    return { type: 'TAKE_THREE', colors: chosen };
  }
  return null;
}

function renderSupply() {
  const discarding = isHuman() && state.awaitingDiscard;
  const evolving = isHuman() && state.awaitingEvolve;
  const pool = discarding ? player().tokens : state.tokenPool;
  const heading = discarding ? '归还精灵球' : evolving ? '回合末进化' : '公共精灵球';
  supply.setAttribute('aria-label', heading);
  const excess = totalTokens(player().tokens) - HAND_LIMIT;
  const grid = PAYABLE_ORDER.map(color => {
    const canSelect = pool[color] > 0 && (discarding || (mainAction() && color !== 'master'));
    const count = selected[color];
    return '<button type="button" class="bank-ball' + (count ? ' selected' : '') +
      '" data-do="ball" data-color="' + color + '" aria-pressed="' + Boolean(count) +
      '" aria-label="' + colors[color] + '，共有 ' + pool[color] + (count ? '，已选 ' + count : '') + '"' +
      disabled(!canSelect) + '>' + ball(color) + '<span>' + colors[color] + '</span><b>' + pool[color] + '</b>' +
      (count ? '<em>' + (discarding ? '−' : '+') + count + '</em>' : '') + '</button>';
  }).join('');
  let controls = '';
  if (discarding) {
    controls = '<p>最多持有 ' + HAND_LIMIT + ' 个球。点选要归还的球，已选 ' + totalTokens(selected) +
      ' / ' + excess + '。</p><button class="primary" type="button" data-do="discard"' +
      disabled(totalTokens(selected) !== excess) + '>确认归还</button>';
  } else if (evolving) {
    const actions = legalEvolutions(state, player());
    controls = '<p>可选择一次免费进化，或直接结束回合。</p><div class="evolution-list">' +
      actions.map(action => '<button class="secondary" type="button" data-do="evolve" data-from="' +
        action.fromCardId + '" data-id="' + action.toCardId + '">' + byId.get(action.fromCardId).nameZh +
        ' → ' + byId.get(action.toCardId).nameZh + '</button>').join('') +
      '</div><button class="primary" type="button" data-do="end-turn">跳过进化</button>';
  } else if (mainAction()) {
    if (!legalMoves(state).length) {
      controls = '<p>当前没有可执行的动作。</p><button type="button" class="primary" data-do="pass">结束回合</button>';
    } else {
      const required = Math.min(3, COLOR_ORDER.filter(color => pool[color] > 0).length);
      const guidance = required > 0 ?
        '选 ' + (required === 2 ? '1–2' : required) + ' 个不同色，或在库存至少 4 个时连点同色取 2 个。' :
        '普通球已取完。请选择一张卡进行捕捉或保留。';
      controls = '<p>' + guidance + '</p><button class="primary" type="button" data-do="take"' +
        disabled(!takeAction()) + '>确认拿取' + (totalTokens(selected) ? '（' + totalTokens(selected) + '）' : '') + '</button>';
    }
  } else if (state.isGameOver) {
    controls = '<button class="secondary" type="button" data-do="results">查看结算</button>';
  }
  supply.innerHTML = '<div class="panel-heading"><h2>' + heading + '</h2><span>' +
    (discarding ? '当前 ' + totalTokens(pool) + ' / ' + HAND_LIMIT : evolving ? '可选动作' : '大师球来自保留') +
    '</span></div>' + (evolving ? '' : '<div class="bank-grid">' + grid + '</div>') +
    (controls ? '<div class="bank-actions">' + controls + '</div>' : '');
}

function inventoryGrid(person) {
  return '<div class="inventory">' + PAYABLE_ORDER.map(color =>
    '<span class="inventory-cell" title="' + colors[color] + '">' + ball(color) +
    '<span aria-label="' + colors[color] + ' ' + person.tokens[color] + '">' + person.tokens[color] + '</span>' +
    '<small aria-label="永久加成 ' + (person.bonuses[color] ?? 0) + '">' +
    (person.bonuses[color] ? '+' + person.bonuses[color] : '—') + '</small></span>'
  ).join('') + '</div><p class="inventory-legend">上方为持有球数，下方为永久加成</p>';
}

function tableauGrid(person) {
  const byColor = new Map(COLOR_ORDER.map(c => [c, []]));
  for (const card of person.purchased) {
    if (byColor.has(card.bonus)) byColor.get(card.bonus).push(card);
  }
  const cols = PAYABLE_ORDER.map(color => {
    const cards = byColor.get(color) ?? [];
    const stackHtml = color === 'master'
      ? '<div class="tableau-stack master-col"><span class="tableau-empty" title="大师球百搭">百搭</span></div>'
      : '<div class="tableau-stack">' + (cards.length
          ? cards.map(card => cardButton(card, 'owned')).join('')
          : '<span class="tableau-empty">—</span>') + '</div>';
    return '<div class="tableau-col" data-color="' + color + '">' +
      '<span class="inventory-cell" title="' + colors[color] + '">' + ball(color) +
      '<span aria-label="' + colors[color] + ' ' + person.tokens[color] + '">' + person.tokens[color] + '</span>' +
      '<small aria-label="永久加成 ' + (person.bonuses[color] ?? 0) + '">' +
      (person.bonuses[color] ? '+' + person.bonuses[color] : '—') + '</small></span>' +
      stackHtml + '</div>';
  }).join('');
  return '<div class="tableau-grid">' + cols + '</div>' +
    '<p class="inventory-legend">上方为球数/永久加成，下方按色与捕捉顺序叠放已捕捉宝可梦（共 ' + person.purchased.length + ' 张）</p>';
}

function renderTeam() {
  const me = networkGame ? state.players.find(person => person.id === remoteRoom.you) :
    state.isGameOver || mode === 'solo' ? state.players[0] : player();
  const reservedHtml = !me.isAI
    ? '<div class="team-section"><div class="team-subhead"><h3>已保留</h3><span>' + me.reserved.length + ' / ' + MAX_RESERVED + '</span></div>' +
      (me.reserved.length
        ? '<div class="hand-grid">' + me.reserved.map(card => cardButton(card, 'reserved')).join('') + '</div>'
        : '<p class="empty-state">暂无保留卡牌</p>') + '</div>'
    : '';
  const history = state.log.slice(-8).reverse();
  const wasOpen = team.querySelector('details')?.open;
  team.innerHTML = '<div class="panel-heading"><h2>' + (networkGame || me.name === '你' ? '我的队伍' : esc(me.name) + '的队伍') +
    '</h2><span>' + totalTokens(me.tokens) + ' / ' + HAND_LIMIT + ' 球</span></div>' +
    '<div class="team-section">' + tableauGrid(me) + '</div>' +
    reservedHtml +
    (history.length ? '<details class="history"' + (wasOpen ? ' open' : '') + '><summary>对局记录</summary><ol>' +
      history.map(line => '<li>' + esc(line) + '</li>').join('') + '</ol></details>' : '');
}

function roundNumber() {
  return Math.floor((state.turnNumber - (state.isGameOver ? 2 : 1)) / state.players.length) + 1;
}

function render() {
  const modeLabel = networkGame
    ? '联机 · ' + state.players.length + ' 人'
    : mode === 'solo'
      ? soloSummaryLabel()
      : modes[mode];
  document.querySelector('#match-summary').textContent = modeLabel +
    ' · 第 ' + roundNumber() + ' 轮' +
    (networkGame ? '' : cloudSyncBadge === 'synced' && window.HubMember?.getState?.()?.isMember ? ' · ☁️ 已云同步' : saved ? ' · 自动保存' : ' · 存档不可用');
  const endRound = state.endTriggeredByPlayerIndex !== null;
  const label = state.isGameOver ? '对局结束' : (endRound ? '最后一轮 · ' : '') +
    (player().isAI ? player().name + '思考中' :
      (networkGame ? player().id === remoteRoom.you : player().name === '你') ? '轮到你了' : '轮到' + player().name);
  document.querySelector('#turn-state').innerHTML = '<span class="turn-pill' +
    (endRound ? ' final' : '') + '">' + esc(label) + '</span>';
  renderMarket();
  renderTrainers();
  renderSupply();
  renderTeam();
  scheduleAI();
}

function scheduleAI() {
  clearTimeout(aiTimer);
  if (screen !== 'game' || networkGame || state.isGameOver || !player().isAI) return;
  const delay = state.players.length >= 3 ? 500 : 620;
  aiTimer = setTimeout(() => {
    const moves = legalMoves(state);
    const rng = makeRng((state.rngSeed + state.turnNumber) >>> 0);
    if (!moves.length) {
      commit(null);
      return;
    }
    const diffKey = AI_DIFFICULTIES[player().aiDifficulty] ? player().aiDifficulty : aiDifficulty;
    const policy = aiPolicies[diffKey] || aiPolicies.normal;
    commit(policy(moves, state, rng));
  }, delay);
}

function describeAction(action) {
  const { name } = player();
  switch (action?.type) {
    case 'TAKE_THREE': return name + '拿取 ' + action.colors.map(color => colors[color]).join('、');
    case 'TAKE_TWO': return name + '拿取 2 个' + colors[action.color];
    case 'RESERVE': return name + '保留 ' + (action.source.kind === 'board' ?
      byId.get(action.source.cardId).nameZh : '一张' + stages[action.source.pile] + '牌') +
      (state.tokenPool.master ? '，获得 1 个大师球' : '');
    case 'DISCARD': return name + '归还 ' + totalTokens(action.tokens) + ' 个球';
    default: return '';
  }
}

function commit(action) {
  const message = describeAction(action);
  const before = state;
  try {
    state = action ? applyAction(state, action) : passTurn(state);
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  if (message) state.log.splice(before.log.length, 0, message);
  if (action?.type === 'TAKE_THREE' || action?.type === 'TAKE_TWO') audio.playTake();
  else if (action?.type === 'RESERVE') audio.playReserve();
  else if (action?.type === 'BUY') audio.playCapture(byId.get(action.source.cardId)?.kind !== 'normal');
  else if (action?.type === 'EVOLVE') audio.playEvolve();
  selected = emptyPool();
  if (mode !== 'solo' && state.currentPlayerIndex !== before.currentPlayerIndex) teamTab = 'inventory';
  if (action?.type === 'RESERVE' && !before.players[before.currentPlayerIndex].isAI) {
    humanReservedInMatch = true;
    if (mode === 'solo' || state.currentPlayerIndex === before.currentPlayerIndex) teamTab = 'reserved';
  }
  if (state.isGameOver && !before.isGameOver) {
    const endWinners = gameWinners(state);
    audio.playVictory(endWinners.some(w => !w.isAI));
    for (const person of state.players.filter(entry => !entry.isAI)) {
      for (const card of [...person.purchased, ...person.evolved]) discovered.add(card.speciesId);
    }
    if (!networkGame && mode === 'solo') {
      const winners = gameWinners(state);
      const humanWon = winners.some(w => !w.isAI);
      if (humanWon) {
        meta.wins += 1;
        meta.streak += 1;
        if (meta.streak > meta.bestStreak) meta.bestStreak = meta.streak;
        const aiDiffList = state.players
          .filter(p => p.isAI)
          .map(p => (AI_DIFFICULTIES[p.aiDifficulty] ? p.aiDifficulty : aiDifficulty));
        for (const d of aiDiffList) {
          if (!meta.beaten.includes(d)) meta.beaten.push(d);
        }
        const basePts = calcSoloPointsReward(aiDiffList);
        const streakBonus = Math.min(10, (meta.streak - 1) * 2);
        const newAchievements = evaluateNewAchievements({
          state,
          human: state.players[0],
          humanWon: true,
          streak: meta.streak,
          roundNum: roundNumber(),
          aiDiffList,
          reservedInMatch: humanReservedInMatch,
          unlocked: meta.achievements,
        });
        for (const ach of newAchievements) {
          if (!meta.achievements.includes(ach.id)) meta.achievements.push(ach.id);
        }
        const achPts = newAchievements.reduce((s, a) => s + a.reward, 0);
        const totalPts = basePts + streakBonus + achPts;
        lastVictorySummary = {
          basePts,
          streakBonus,
          achPts,
          totalPts,
          playerCount: state.players.length,
          newAchievements,
          syncText: '正在同步至桌游小馆积分账户…',
        };
        const matchKey = 'sp:' + state.rngSeed + ':' + state.turnNumber;
        const reason = '璀璨宝石 ' + state.players.length + '人局胜利' +
          (newAchievements.length ? '（含' + newAchievements.length + '项成就）' : '');
        if (window.HubMember?.awardPoints) {
          void window.HubMember.awardPoints({
            game: 'splendor-pokemon',
            delta: Math.min(120, totalPts),
            reason,
            dedupKey: matchKey,
          }).then(res => {
            if (!lastVictorySummary) return;
            if (res.mode === 'member') {
              lastVictorySummary.syncText = res.capped
                ? '✓ 已入账 +' + res.awarded + ' 积分（已达今日对局上限 ' + res.dailyCap + ' 分，会员总积分：' + (res.user?.points ?? 0) + '）'
                : '✓ 已同步至会员账号（当前可用积分：🪙 ' + (res.user?.points ?? 0) + '）';
            } else {
              lastVictorySummary.syncText = '🪙 游客模式已暂存积分（当前游客暂存 ' + (res.guestPoints ?? 0) + ' 分，注册会员即可永久合并并兑换边框！）';
            }
            if (modal.open && modal.querySelector('#victory-sync-status')) {
              modal.querySelector('#victory-sync-status').textContent = lastVictorySummary.syncText;
            }
          });
        } else {
          lastVictorySummary.syncText = '🪙 本局赢得 +' + totalPts + ' 积分。';
        }
      } else {
        meta.streak = 0;
        lastVictorySummary = null;
      }
      saveMeta();
    }
  }
  localState = state;
  save();
  status.textContent = message || state.log.at(-1) || '';
  render();
  if (state.isGameOver && !modal.open) showResults();
}

function selectBall(color) {
  if (state.awaitingDiscard) {
    const limit = Math.min(player().tokens[color], totalTokens(player().tokens) - HAND_LIMIT);
    selected[color] = (selected[color] + 1) % (limit + 1);
  } else {
    const count = totalTokens(selected);
    if (selected[color] === 1 && count === 1 && state.tokenPool[color] >= TAKE_TWO_MIN_PILE) {
      selected[color] = 2;
    } else if (selected[color]) {
      selected[color] = 0;
    } else {
      const pairedColor = COLOR_ORDER.find(value => selected[value] === 2);
      if (pairedColor) selected[pairedColor] = 1;
      if (count < 3) selected[color] = 1;
    }
  }
  renderSupply();
  audio.playBall(Math.max(0, totalTokens(selected) - 1));
  supply.querySelector('[data-color="' + color + '"]').focus({ preventScroll: true });
}

function showDialog(title, body, buttons = '') {
  modal.innerHTML = '<div class="modal-head"><h2 id="modal-title">' + esc(title) +
    '</h2><button class="close" type="button" data-do="close" aria-label="关闭">×</button></div>' +
    body + (buttons ? '<div class="modal-actions">' + buttons + '</div>' : '');
  if (!modal.open) modal.showModal();
}

function showCard(card, source) {
  const me = player();
  const bought = source === 'owned';
  const canAct = mainAction() && !bought;
  const payable = canAct && computePayment(me, card);
  const canReserve = canAct && source === 'board' && card.kind === 'normal' && me.reserved.length < MAX_RESERVED;
  const next = bySpecies.get(card.evolvesToSpeciesId);
  const benefits = (card.bonus ? '<p>永久加成 ' +
    costs({ [card.bonus]: card.bonusAmount }) + '</p>' : '') +
    (next && card.evolveCost ? '<p>可进化为 <strong>' + next.nameZh + '</strong><br>所需永久加成 ' +
      costs(card.evolveCost) + '</p>' : '');
  const adjustable = payable && me.tokens.master > payable.payment.master && COLOR_ORDER.some(color => payable.payment[color] > 0);
  const paymentInputs = adjustable ? '<details class="payment"><summary>选择用大师球替代</summary><div>' +
    COLOR_ORDER.filter(color => payable.payment[color] > 0).map(color =>
      '<label>' + ball(color) + '<span>' + colors[color] + '</span><input class="pay-input" type="number" ' +
      'data-color="' + color + '" min="0" max="' + payable.payment[color] + '" value="' +
      payable.payment[color] + '" required></label>'
    ).join('') + '</div></details>' : '';
  const body = '<div class="card-detail"><img class="detail-art" alt="" data-color="' +
    (card.bonus ?? 'master') + '" src="' + artwork(card.dexId) + '"><div>' +
    '<p>' + stages[card.kind === 'normal' ? card.stage : card.kind] + '宝可梦　' + points(card) + '</p>' +
    '<p>捕捉费用 ' + costs(card.cost) + '</p>' + benefits + '</div></div>' +
    (canAct ? '<p class="guidance" id="payment-summary">' + (payable ? '本次支付 ' + costs(payable.payment) :
      '当前持有的精灵球和永久加成不足。') + '</p>' + paymentInputs : '') +
    (card.kind === 'normal' ? '<button class="catalog-shortcut" type="button" data-do="catalog" data-id="' +
      card.speciesId + '">查看完整进化链 →</button>' : '');
  const reserve = canReserve ? '<button class="secondary" type="button" data-do="reserve" data-id="' +
    card.id + '">保留' + (state.tokenPool.master ? '并拿大师球' : '') + '</button>' : '';
  const capture = canAct ? '<button class="primary" type="button" data-do="capture" data-id="' + card.id +
    '" data-source="' + source + '"' + disabled(!payable) + '>捕捉</button>' : '';
  showDialog(card.nameZh, body, reserve + capture);
}

function modalPayment(card) {
  const payable = computePayment(player(), card);
  if (!payable) return null;
  const payment = payable.payment;
  for (const input of modal.querySelectorAll('.pay-input')) {
    if (!input.validity.valid) return null;
    const color = input.dataset.color;
    payment.master += payment[color] - input.valueAsNumber;
    payment[color] = input.valueAsNumber;
  }
  return payment.master <= player().tokens.master ? payment : null;
}

function showTrainer(index) {
  const person = state.players[index];
  showDialog(person.name === '你' ? '我的队伍' : person.name + '的队伍', tableauGrid(person));
}

function showDex() {
  const species = [...bySpecies.values()].sort((first, second) => first.dexId - second.dexId);
  showDialog('宝可梦图鉴', '<p class="guidance">已收集 ' + discovered.size + ' / ' + species.length +
    '。每局结算时登记捕捉和进化过的宝可梦。</p><div class="dex-grid">' +
    species.map(card => '<div class="dex-entry' + (discovered.has(card.speciesId) ? ' discovered' : '') + '">' +
      '<img alt="" loading="lazy" src="' + artwork(card.dexId) + '"><span>' +
      (discovered.has(card.speciesId) ? card.nameZh : '未收集') + '</span></div>'
    ).join('') + '</div>');
}

function showDeck(tier) {
  showDialog('保留一张' + stages[tier] + '牌',
    '<p>盲抽这叠牌最上方的一张，放入你的保留区。' +
    (state.tokenPool.master ? '同时获得 1 个大师球。' : '大师球库存为空。') + '</p>',
    '<button class="secondary" type="button" data-do="close">取消</button>' +
    '<button class="primary" type="button" data-do="blind" data-id="' + tier + '">确认盲抽</button>');
}

function showAchievements() {
  const hubSnap = window.HubMember?.getState?.();
  const ptsDisplay = hubSnap ? hubSnap.points : 0;
  const statsBar = '<div class="meta-stats">' +
    '<span><b>🪙 ' + ptsDisplay + '</b><small>' + (hubSnap?.isMember ? '会员可用积分' : '游客暂存积分') + '</small></span>' +
    '<span><b>' + meta.wins + '</b><small>单人胜场</small></span>' +
    '<span><b>' + meta.streak + ' / ' + meta.bestStreak + '</b><small>连胜 / 最高</small></span>' +
    '<span><b>' + meta.achievements.length + ' / ' + ACHIEVEMENTS.length + '</b><small>已达成成就</small></span>' +
    '</div>';

  const intro = '<p class="guidance" style="margin-bottom:10px;">本游戏采用<strong>100% 公平竞技规则</strong>（无任何开局额外宝石/作弊加成）。赢得电脑对局或首次达成下列挑战成就，均可获得<strong>桌游小馆通用积分</strong>。' +
    (hubSnap?.isMember ? ' ☁️ 你的对局进度、成就与宝可梦图鉴已自动同步至会员云端。' : ' 登录会员即可云端同步进度、成就与收集图鉴！') + '</p>';

  const grid = '<div class="relic-grid">' + ACHIEVEMENTS.map(a => {
    const done = meta.achievements.includes(a.id);
    const rarLabel = a.rarity === 'rare' ? '稀有' : a.rarity === 'uncommon' ? '罕见' : '普通';
    return '<div class="relic-card rarity-' + a.rarity + (done ? ' equipped' : ' locked') + '">' +
      '<div class="relic-head"><span>' + a.icon + ' <strong>' + esc(a.name) + '</strong></span>' +
      '<span class="relic-tag">' + (done ? '✓ 已达成' : '+' + a.reward + ' 积分 · ' + rarLabel) + '</span></div>' +
      '<p>' + esc(a.desc) + '</p></div>';
  }).join('') + '</div>';

  const actions = '<button class="secondary" type="button" data-do="member-shop">✨ 前往积分商城</button>' +
    '<button class="primary" type="button" data-do="close">关闭</button>';

  showDialog('🏆 关都挑战成就与战绩', statsBar + intro + grid, actions);
}

let setupDraftCount = soloCount;
let setupDraftRoster = soloRoster.slice();

function renderSetupRoster() {
  const host = modal.querySelector('#setup-roster');
  if (!host) return;
  const aiCount = setupDraftCount - 1;
  const mult = MULTI_AI_PTS_MULT[setupDraftCount] ?? 1;
  const activeSlice = setupDraftRoster.slice(0, aiCount);
  const allSame = activeSlice.every(d => d === activeSlice[0]);

  for (const input of modal.querySelectorAll('[name="difficulty"]')) {
    input.checked = allSame && input.value === activeSlice[0];
    const ptsEl = input.closest('.diff-opt')?.querySelector('[data-diff-bp]');
    if (ptsEl) {
      const val = Math.max(1, Math.round((AI_DIFFICULTIES[input.value]?.ptsReward ?? 10) * mult));
      ptsEl.textContent = '+' + val + ' 积分';
    }
  }

  if (aiCount <= 1) {
    host.hidden = true;
    host.innerHTML = '';
    return;
  }

  const used = new Set(['你']);
  const rows = activeSlice.map((diff, idx) => {
    const prof = pickRivalProfile(diff, used);
    const selectOpts = AI_DIFFICULTY_ORDER.map(key =>
      '<option value="' + key + '"' + (key === diff ? ' selected' : '') + '>' +
        esc(AI_DIFFICULTIES[key].shortName) + '（+' + AI_DIFFICULTIES[key].ptsReward + '分）</option>'
    ).join('');
    return '<div class="roster-row">' +
      '<img class="roster-avatar" alt="" src="' + artwork(prof.avatarId) + '">' +
      '<span class="roster-who"><strong>电脑 ' + (idx + 1) + '</strong><small>' + esc(prof.name) + '</small></span>' +
      '<select class="roster-select" data-slot="' + idx + '" aria-label="电脑 ' + (idx + 1) + ' 难度">' + selectOpts + '</select>' +
    '</div>';
  }).join('');

  const estPts = calcSoloPointsReward(activeSlice);
  host.hidden = false;
  host.innerHTML = '<div class="roster-head"><span>各电脑难度（支持混搭）</span><strong class="roster-bp">胜场 +' +
    estPts + ' 积分（×' + mult + '）</strong></div><div class="roster-list">' + rows + '</div>';
}

function showSetup() {
  setupDraftCount = soloCount;
  setupDraftRoster = soloRoster.slice();
  const options = [['solo', '单人挑战电脑（2–4 人）'], ['2', '双人同屏'], ['3', '三人同屏'], ['4', '四人同屏']];
  const countOpts = [
    [2, '2 人局', '1v1 · 每色4球'],
    [3, '3 人局', '1v2 · 每色5球'],
    [4, '4 人局', '1v3 · 每色7球'],
  ];
  const mult = MULTI_AI_PTS_MULT[setupDraftCount] ?? 1;
  const activeSlice = setupDraftRoster.slice(0, setupDraftCount - 1);
  const allSame = activeSlice.every(d => d === activeSlice[0]);

  const diffHtml = '<div class="setup-section" id="setup-solo-extra"' + (mode === 'solo' ? '' : ' hidden') + '>' +
    '<h3>对战人数</h3><div class="count-grid">' +
    countOpts.map(([n, title, sub]) =>
      '<label class="count-opt"><input type="radio" name="soloCount" value="' + n + '"' +
      (setupDraftCount === n ? ' checked' : '') + '><span><strong>' + title + '</strong><small>' + sub + '</small></span></label>'
    ).join('') + '</div>' +
    '<h3>电脑难度' + (setupDraftCount > 2 ? '（一键统一设置）' : '') + '</h3><div class="diff-grid">' +
    AI_DIFFICULTY_ORDER.map(key => {
      const d = AI_DIFFICULTIES[key];
      const beaten = meta.beaten.includes(key) ? ' ✓' : '';
      const ptsVal = Math.max(1, Math.round(d.ptsReward * mult));
      return '<label class="diff-opt"><input type="radio" name="difficulty" value="' + key + '"' +
        (allSame && activeSlice[0] === key ? ' checked' : '') + '><span><strong>' + esc(d.name) + beaten +
        ' <small data-diff-bp>+' + ptsVal + ' 积分</small></strong><small>' + esc(d.desc) + '</small></span></label>';
    }).join('') + '</div>' +
    '<div id="setup-roster" class="setup-roster" hidden></div>' +
    '<div class="setup-relics-bar"><span>⚖️ 纯粹公平竞技 · 胜场与成就可赚取<strong>桌游小馆积分</strong>兑换边框</span>' +
    '<button type="button" class="secondary" data-do="achievements">查看成就</button></div></div>';

  showDialog('新对局', '<p>' + (state ? '开始新对局会替换当前自动存档。' : '选择对战模式、人数与电脑难度。') + '</p><div class="setup-options">' +
    options.map(([id, label]) => '<label><input type="radio" name="mode" value="' + id + '"' +
      (mode === id ? ' checked' : '') + '>' + label + '</label>').join('') + '</div>' + diffHtml,
    '<button class="secondary" type="button" data-do="close">取消</button>' +
    '<button class="primary" type="button" data-do="start">开始对局</button>');
  renderSetupRoster();
}

function showRules() {
  showDialog('游戏规则',
    '<div class="rules"><ol>' +
    '<li>回合内选一种行动。拿 3 个不同颜色的普通球。库存仅剩 1–2 色时，可以拿 1 个球或 2 个不同色的球。也可以从至少有 4 个的颜色堆拿 2 个。</li>' +
    '<li>也可以保留一张普通卡，或从普通牌堆盲抽。最多保留 3 张，库存有大师球时获得 1 个。</li>' +
    '<li>点击展示区或自己保留区的卡可以捕捉。队伍的永久加成抵扣同色费用，大师球可以补普通球缺口。稀有和传说卡上标明的大师球费用必须用大师球支付。</li>' +
    '<li>如超过 10 个球，先归还多出的球。回合末最多进化一次，需满足永久加成条件，进化目标须在展示区或自己的保留区。</li>' +
    '<li>有人达到 18 分后，完成本轮再结算。分数相同时按进化次数、正面朝上的已捕捉卡数依次比较。</li>' +
    '<li>单人挑战电脑采用 100% 公平规则，支持 2–4 人局与 4 档难度混搭。获胜与达成挑战成就可赚取桌游小馆通用积分，登录会员后可在积分商城兑换专属头像、边框与称号。</li>' +
    '</ol><p class="guidance">进度保存在当前浏览器。<br>插画来自 ' +
    '<a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noopener">PokéAPI 图库</a>。</p></div>');
}

function showResults() {
  const winners = gameWinners(state);
  const names = winners.map(person => esc(person.name)).join('、');
  const title = winners.length > 1 ? '对局平局' : winners[0].name === '你' ? '🏆 你赢了！' : winners[0].name + '获胜';
  const scores = state.players.map(person => {
    const diffTag = person.isAI && AI_DIFFICULTIES[person.aiDifficulty]
      ? '（' + AI_DIFFICULTIES[person.aiDifficulty].shortName + '）' : '';
    return '<li>' + esc(person.name) + diffTag + ' · ' +
      person.points + ' 分 · 进化 ' + person.evolved.length + ' 次</li>';
  }).join('');

  let rewardBlock = '';
  if (!networkGame && mode === 'solo' && lastVictorySummary) {
    const r = lastVictorySummary;
    const countTag = r.playerCount >= 3 ? r.playerCount + ' 人局 ×' + (MULTI_AI_PTS_MULT[r.playerCount] ?? 1) + ' · ' : '';
    const detailText = '本局赢得 <strong>+' + r.totalPts + ' 积分</strong>（' + countTag + '胜场 +' + r.basePts +
      (r.streakBonus ? ' · ' + meta.streak + ' 连胜 +' + r.streakBonus : '') +
      (r.achPts ? ' · 新成就 +' + r.achPts : '') + '）';
    const achHtml = r.newAchievements.length
      ? '<div class="active-relics" style="margin-top:8px;">' + r.newAchievements.map(a =>
          '<span class="relic-chip">' + a.icon + ' 新成就：' + esc(a.name) + ' +' + a.reward + '</span>'
        ).join('') + '</div>'
      : '';
    rewardBlock = '<div class="victory-reward"><p class="reward-title">🪙 桌游小馆积分入账</p>' +
      '<p class="guidance">' + detailText + '</p>' + achHtml +
      '<p class="relic-notice" id="victory-sync-status" style="margin-top:8px;">' + esc(r.syncText) + '</p></div>';
  } else if (!networkGame && mode === 'solo') {
    rewardBlock = '<p class="guidance" style="margin-top:8px;">连胜已重置，调整战术再来一局吧！</p>';
  }

  showDialog(title, '<div class="rules"><p>' + names + '以 ' + winners[0].points +
    ' 分结束对局。</p><ol>' + scores + '</ol></div>' + rewardBlock,
    networkGame ? '<button class="primary" type="button" data-do="new-room">创建新房间</button>' :
      '<button class="secondary" type="button" data-do="member-shop">✨ 积分商城</button>' +
      '<button class="primary" type="button" data-do="setup">再玩一局</button>');
}

function play(action) {
  if (modal.open) modal.close();
  if (networkGame) void sendRoomAction(action);
  else commit(action);
}

modal.addEventListener('change', event => {
  if (event.target.matches('[name="mode"]')) {
    const extra = modal.querySelector('#setup-solo-extra');
    if (extra) extra.hidden = event.target.value !== 'solo';
  } else if (event.target.matches('[name="soloCount"]')) {
    const nextN = Number(event.target.value);
    if ([2, 3, 4].includes(nextN)) {
      setupDraftCount = nextN;
      const heading = modal.querySelector('#setup-solo-extra h3:nth-of-type(2)');
      if (heading) heading.textContent = '电脑难度' + (setupDraftCount > 2 ? '（一键统一设置）' : '');
      renderSetupRoster();
    }
  } else if (event.target.matches('[name="difficulty"]')) {
    const d = event.target.value;
    if (AI_DIFFICULTIES[d]) {
      setupDraftRoster = [d, d, d];
      renderSetupRoster();
    }
  } else if (event.target.matches('.roster-select')) {
    const slot = Number(event.target.dataset.slot);
    const d = event.target.value;
    if (slot >= 0 && slot < 3 && AI_DIFFICULTIES[d]) {
      setupDraftRoster[slot] = d;
      renderSetupRoster();
    }
  }
});

function syncAudioUi(snap = audio.getState()) {
  const toggleBtn = document.querySelector('#bgm-toggle');
  const label = document.querySelector('#bgm-track-label');
  const pill = document.querySelector('.audio-pill');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-pressed', String(snap.playing));
    toggleBtn.textContent = snap.playing ? '🎵' : snap.waitingUnlock ? '▶' : '🔇';
    toggleBtn.title = snap.playing
      ? '正在播放：' + snap.track.name + '（点击暂停）'
      : snap.waitingUnlock
        ? '点击开启背景音乐：' + snap.track.name
        : '背景音乐已关闭（点击开启）';
  }
  if (label) label.textContent = snap.bgm ? snap.track.shortName : '静音';
  if (pill) {
    pill.classList.toggle('is-muted', !snap.bgm);
    pill.classList.toggle('is-playing', snap.playing);
  }
}

function showAudioModal() {
  const snap = audio.getState();
  const trackDesc = {
    pallet: '温暖治愈的 G 大调八音盒与电钢，适合轻松构筑',
    viridian: '轻快跳跃的关都冒险旋律，节奏明快有活力',
    champion: '沉稳昂扬的 D 小调策略对决风，激战氛围拉满',
  };
  const body = '<div class="audio-modal">' +
    '<div class="audio-toggles">' +
      '<button type="button" class="audio-switch' + (snap.bgm ? ' on' : '') + '" data-do="bgm-toggle-modal">' +
        '<span>' + (snap.bgm ? '🎵 背景音乐：开启' : '🔇 背景音乐：关闭') + '</span></button>' +
      '<button type="button" class="audio-switch' + (snap.sfx ? ' on' : '') + '" data-do="sfx-toggle-modal">' +
        '<span>' + (snap.sfx ? '🔔 互动音效：开启' : '🔕 互动音效：关闭') + '</span></button>' +
    '</div>' +
    '<label class="volume-row"><span>主音量 <strong id="volume-pct">' + Math.round(snap.volume * 100) + '%</strong></span>' +
      '<input id="bgm-volume" type="range" min="5" max="100" step="5" value="' + Math.round(snap.volume * 100) + '"></label>' +
    '<div class="track-section"><h3>关都原创配乐</h3><div class="track-list">' +
    BGM_TRACKS.map(t => {
      const active = snap.track.id === t.id && snap.bgm;
      return '<button type="button" class="track-card' + (active ? ' active' : '') + '" data-do="pick-track" data-id="' + t.id + '">' +
        '<strong>' + (active ? '▶ ' : '♪ ') + esc(t.name) + '</strong>' +
        '<small>' + esc(trackDesc[t.id] || '') + '</small></button>';
    }).join('') +
    '</div></div></div>';
  showDialog('背景音乐与音效', body, '<button class="primary" type="button" data-do="close">完成</button>');
}

audio.onChange(syncAudioUi);
syncAudioUi();

function showMobileMenu() {
  const inGame = screen === 'game';
  const snap = audio.getState();
  const items = [
    inGame ? '<button type="button" class="menu-tile" data-do="home">🏠 返回主菜单</button>' : '',
    !networkGame ? '<button type="button" class="menu-tile primary-tile" data-do="setup">＋ 开始新对局</button>' : '',
    networkGame && inGame ? '<button type="button" class="menu-tile" data-do="invite">🔗 联机邀请链接</button>' : '',
    '<button type="button" class="menu-tile" data-do="catalog">🃏 卡牌列表</button>',
    '<button type="button" class="menu-tile" data-do="achievements">🏆 挑战成就</button>',
    '<button type="button" class="menu-tile" data-do="dex">📖 宝可梦图鉴</button>',
    '<button type="button" class="menu-tile" data-do="rules">❓ 游戏规则</button>',
    '<button type="button" class="menu-tile" data-do="bgm-menu">' + (snap.bgm ? '🎵 音乐：' + esc(snap.track.shortName) : '🔇 音乐与音效') + '</button>',
    '<button type="button" class="menu-tile" data-do="member">👤 个人中心</button>',
    '<a class="menu-tile" href="../" style="text-decoration:none;">← 返回桌游小馆</a>',
  ].filter(Boolean).join('');
  showDialog('游戏菜单', '<div class="mobile-menu-grid">' + items + '</div>');
}

function syncMemberUi(snap) {
  const btn = document.querySelector('#pokemon-member-btn');
  const s = snap || window.HubMember?.getState?.();
  if (s?.isMember && s.user?.id) {
    void pullCloudSave(s.user.id);
  } else {
    cloudSyncedUserId = '';
    cloudSyncBadge = '';
  }
  if (!btn || !window.HubMember || !s) return;
  if (s.isMember) {
    btn.innerHTML = window.HubMember.renderAvatarHtml({ size: 22 }) +
      '<span class="mb-name">' + esc(s.user.nickname) + '</span>' +
      '<span class="mb-pts">🪙' + s.user.points + '</span>';
    btn.title = '桌游小馆会员：' + s.user.nickname + '（点击打开个人中心与积分商城）';
  } else {
    btn.innerHTML = '<span>👤</span><span class="mb-name">游客</span>' + (s.guestPoints > 0 ? '<span class="mb-pts">🪙' + s.guestPoints + '</span>' : '');
    btn.title = '游客模式 · 点击注册/登录会员同步云存档';
  }
  if (screen === 'game' && state) renderTrainers();
  else if (screen === 'home') renderHome();
}

if (window.HubMember) {
  window.HubMember.onChange(syncMemberUi);
  syncMemberUi();
}

modal.addEventListener('input', event => {
  if (event.target.matches('#bgm-volume')) {
    const pct = Number(event.target.value);
    audio.setVolume(pct / 100);
    const lbl = modal.querySelector('#volume-pct');
    if (lbl) lbl.textContent = pct + '%';
    return;
  }
  if (!event.target.matches('.pay-input')) return;
  const button = modal.querySelector('[data-do="capture"]');
  const payment = modalPayment(byId.get(button.dataset.id));
  button.disabled = !payment;
  modal.querySelector('#payment-summary').innerHTML = payment ?
    '本次支付 ' + costs(payment) : '请调整支付数量，确保大师球足够。';
});

search.addEventListener('input', renderCatalog);

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-do]');
  if (!button || button.disabled) return;
  const { do: command, id, source, color, from } = button.dataset;
  switch (command) {
    case 'home':
      if (networkGame) {
        networkGame = false;
        state = localState;
        selected = emptyPool();
        teamTab = 'inventory';
      }
      dismissRoomUrl();
      showScreen('home');
      return;
    case 'continue': if (state) showScreen('game'); return;
    case 'online':
      showScreen('online');
      void openOnline();
      return;
    case 'new-room':
      networkGame = false;
      state = localState;
      showScreen('online');
      void openOnline(null, true);
      return;
    case 'invite':
      showDialog('邀请链接', '<div class="invite-panel">' + inviteFields() + '</div>');
      return;
    case 'catalog':
      catalogOrigin = screen;
      catalogFilter = id ? 'normal' : 'all';
      search.value = id ? bySpecies.get(id).nameZh : '';
      showScreen('catalog');
      return;
    case 'back': showScreen(catalogOrigin); return;
    case 'catalog-card': showCatalogCard(id); return;
    case 'catalog-filter':
      catalogFilter = id;
      renderCatalog();
      return;
    case 'rules': showRules(); return;
    case 'mobile-menu': showMobileMenu(); return;
    case 'bgm-toggle': audio.toggleBgm(); return;
    case 'bgm-menu': showAudioModal(); return;
    case 'bgm-toggle-modal': audio.toggleBgm(); showAudioModal(); return;
    case 'sfx-toggle-modal': audio.toggleSfx(); showAudioModal(); return;
    case 'pick-track': audio.setTrack(id); showAudioModal(); return;
    case 'achievements': showAchievements(); return;
    case 'member':
      if (modal.open) modal.close();
      window.HubMember?.openModal('profile');
      return;
    case 'member-shop':
      if (modal.open) modal.close();
      window.HubMember?.openModal('shop');
      return;
    case 'dex': showDex(); return;
    case 'trainer': showTrainer(Number(id)); return;
    case 'setup': showSetup(); return;
    case 'results': if (state.isGameOver) showResults(); return;
    case 'close': modal.close(); return;
    case 'start': {
      const choice = modal.querySelector('[name="mode"]:checked')?.value;
      if (!Object.hasOwn(modes, choice)) return;
      const chosenCount = Number(modal.querySelector('[name="soloCount"]:checked')?.value) || setupDraftCount;
      state = start(choice, { soloCount: chosenCount, roster: setupDraftRoster.slice() });
      localState = state;
      selected = emptyPool();
      teamTab = 'inventory';
      save();
      showScreen('game');
      return;
    }
    case 'card': showCard(byId.get(id), source); return;
    case 'tab':
      teamTab = id;
      renderTeam();
      team.querySelector('[data-id="' + id + '"]').focus({ preventScroll: true });
      return;
  }
  if (!isHuman()) return;
  if (command === 'ball' && (mainAction() || state.awaitingDiscard)) selectBall(color);
  if (command === 'discard' && state.awaitingDiscard) play({ type: 'DISCARD', tokens: selected });
  if (command === 'evolve' && state.awaitingEvolve) play({ type: 'EVOLVE', fromCardId: from, toCardId: id });
  if (command === 'end-turn' && state.awaitingEvolve) play({ type: 'END_TURN' });
  if (!mainAction()) return;
  switch (command) {
    case 'deck': showDeck(Number(id)); break;
    case 'blind': play({ type: 'RESERVE', source: { kind: 'deck', pile: Number(id) } }); break;
    case 'reserve': play({ type: 'RESERVE', source: { kind: 'board', cardId: id } }); break;
    case 'take': {
      const action = takeAction();
      if (action) play(action);
      break;
    }
    case 'pass': if (!legalMoves(state).length) play(null); break;
    case 'capture': {
      const payment = modalPayment(byId.get(id));
      if (payment) play({ type: 'BUY', source: { kind: source, cardId: id }, payment });
      break;
    }
  }
});

document.querySelector('#catalog-total').textContent =
  bySpecies.size + ' 种宝可梦 · ' + CARDS.length + ' 张卡 · 箭头旁为进化所需的永久加成';
attachOnline(receiveRoom);
const params = new URLSearchParams(location.search);
if (params.has('room') || params.has('online')) {
  showScreen('online', false);
  void openOnline(params.get('room'));
} else {
  showScreen('home', false);
}

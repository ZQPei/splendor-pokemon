// 玩家派生缓存：bonus 向量(含稀有/传说 ×2 及单人肉鸽徽章)、已拥物种、分数。购买/进化后调用。

import { emptyColorVector } from './util.mjs';

const BADGE_RELIC_COLORS = {
  badge_red: 'red',
  badge_blue: 'blue',
  badge_yellow: 'yellow',
  badge_pink: 'pink',
  badge_black: 'black',
};

/** 各色永久加成；每张卡按 bonusAmount(普通 1 / 稀有传说 2)累加到其 bonus 色，并叠加单人肉鸽徽章。 */
export function computeBonuses(purchased, relics = []) {
  const v = emptyColorVector();
  for (const card of purchased) v[card.bonus] += card.bonusAmount;
  for (const id of relics) {
    const color = BADGE_RELIC_COLORS[id];
    if (color) v[color] += 1;
  }
  return v;
}

export function computeOwnedSpecies(purchased) {
  const s = new Set();
  for (const card of purchased) s.add(card.speciesId);
  return s;
}

export function computePoints(purchased, evolved = [], relics = []) {
  let p = 0;
  for (const card of purchased) p += card.points;
  if (relics.length) {
    if (relics.includes('amulet_coin')) p += 2;
    if (relics.includes('eviolite')) p += evolved.length * 2;
    if (relics.includes('lucky_egg')) {
      for (const card of purchased) {
        if (card.kind !== 'normal' || card.stage === 3) p += 1;
      }
    }
    if (relics.includes('exp_share')) {
      p += Math.floor(purchased.length / 3);
    }
  }
  return p;
}

/** 原地刷新玩家派生字段。 */
export function refreshPlayerDerived(player) {
  const relics = Array.isArray(player.relics) ? player.relics : [];
  player.bonuses = computeBonuses(player.purchased, relics);
  player.ownedSpecies = computeOwnedSpecies(player.purchased);
  player.points = computePoints(player.purchased, player.evolved ?? [], relics);
}

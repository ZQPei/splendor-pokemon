// 多档难度 AI：easy（休闲）/ normal（经典启发式）/ hard（进化+节奏+卡位）/ master（三步博弈前瞻 Me→Opp→Me）。
import { applyAction, buildBuyAction, colorVectorMeets, legalMoves, totalTokens } from '../engine/index.mjs';
import { ALL_PILES, COLOR_ORDER, WIN_THRESHOLD } from '../engine/types.mjs';

export const DEFAULT_WEIGHTS = {
  points: 4.505, bonus: 1.162, pp: 2.015, afford: 1.028, evoReady: 2.302, evoSetup: 0.217,
  reserve: 0.908, endgame: 9.315, bestAfford: 0.526, tempo: 0.329,
};

export function evaluate(state, idx, w = DEFAULT_WEIGHTS) {
  const me = state.players[idx];
  let score = w.points * me.points;

  let totalBonus = 0;
  for (const c of COLOR_ORDER) totalBonus += me.bonuses[c];
  const decay = Math.max(0.3, 1 - me.points / WIN_THRESHOLD);
  score += w.bonus * totalBonus * decay;

  let pp = me.tokens.master;
  for (const c of COLOR_ORDER) pp += Math.min(6, me.tokens[c] + me.bonuses[c]);
  score += w.pp * pp;

  let afford = 0, bestAfford = 0, tempo = 0;
  const myTok = totalTokens(me.tokens);
  for (const pile of ALL_PILES) {
    for (const card of state.decks[pile].faceUp) {
      if (!card) continue;
      if (buildBuyAction(me, card, { kind: 'board', cardId: card.id })) {
        afford += 1 + card.points * 0.3;
        if (card.points > bestAfford) bestAfford = card.points;
      } else if (card.points > 0) {
        let need = card.cost.master ?? 0;
        for (const c of COLOR_ORDER) need += Math.max(0, (card.cost[c] ?? 0) - me.bonuses[c]);
        const gap = Math.max(0, need - myTok);
        tempo += card.points * Math.max(0, 1 - gap / 3);
      }
    }
  }
  let evoReady = 0, evoSetup = 0;
  for (const x of me.purchased) {
    if (x.kind === 'normal' && x.stage < 3 && x.evolvesToSpeciesId && x.evolveCost) {
      if (colorVectorMeets(me.bonuses, x.evolveCost)) evoReady += 1; else evoSetup += 1;
    }
  }
  score += w.afford * afford + w.evoReady * evoReady + w.evoSetup * evoSetup + w.reserve * me.reserved.length;
  score += w.bestAfford * bestAfford + w.tempo * tempo;

  const maxAny = Math.max(...state.players.map(p => p.points));
  if (maxAny >= WIN_THRESHOLD - 3) score += w.endgame * me.points;
  return score;
}

function cardDeficit(person, card) {
  let colorDeficit = 0;
  for (const c of COLOR_ORDER) {
    const req = Math.max(0, (card.cost[c] ?? 0) - person.bonuses[c]);
    colorDeficit += Math.max(0, req - person.tokens[c]);
  }
  const masterNeeded = card.cost.master ?? 0;
  const masterLeft = person.tokens.master - masterNeeded;
  if (masterLeft < 0) return colorDeficit + (-masterLeft) * 2.2;
  return Math.max(0, colorDeficit - masterLeft);
}

// High-precision strategic evaluator tuned for fast racing + evolution combos + hate-drafting
function evaluateStrong(state, idx) {
  const me = state.players[idx];
  if (state.isGameOver) {
    if (state.winnerId === me.id) return 5000 + me.points * 25;
    return -5000 + me.points * 25;
  }

  const maxAny = Math.max(...state.players.map(p => p.points));
  const nearEnd = maxAny >= WIN_THRESHOLD - 5 || me.points >= WIN_THRESHOLD - 5;

  // 1. Points & winning threshold urgency
  let score = me.points * (nearEnd ? 22 : 12.5);
  if (me.points >= WIN_THRESHOLD) score += 180 + (me.points - WIN_THRESHOLD) * 30;

  // 2. Permanent bonuses (strong engine early, decays gently near endgame)
  let totalBonus = 0;
  for (const c of COLOR_ORDER) totalBonus += me.bonuses[c];
  const bonusDecay = Math.max(0.28, 1 - me.points / (WIN_THRESHOLD + 2));
  score += totalBonus * 8.6 * bonusDecay;

  // 3. Purchasing power (effective tokens + bonuses capped per color) + Master Ball flexibility
  let pp = me.tokens.master * 2.4;
  for (const c of COLOR_ORDER) pp += Math.min(7, me.tokens[c] + me.bonuses[c]);
  score += pp * 1.15;

  // 4. Visible cards on board + my reserved
  const visibleSpecies = new Map();
  for (const pile of ALL_PILES) {
    for (const card of state.decks[pile].faceUp) {
      if (card) visibleSpecies.set(card.speciesId, card);
    }
  }
  for (const card of me.reserved) if (card) visibleSpecies.set(card.speciesId, card);

  // 5. Evolution chains (FREE points + bonus upgrades!)
  const wantedEvoColors = new Map();
  for (const owned of me.purchased) {
    if (owned.kind !== 'normal' || !owned.evolvesToSpeciesId || !owned.evolveCost) continue;
    const target = visibleSpecies.get(owned.evolvesToSpeciesId);
    let evoGap = 0;
    for (const c of COLOR_ORDER) {
      const need = owned.evolveCost[c] ?? 0;
      if (need > 0) {
        const miss = Math.max(0, need - me.bonuses[c]);
        evoGap += miss;
        if (miss > 0) wantedEvoColors.set(c, (wantedEvoColors.get(c) || 0) + (target ? 3.2 : 1.1));
      }
    }
    if (evoGap === 0) score += target ? (14 + target.points * 6) : 5;
    else if (evoGap === 1) score += target ? (6.5 + target.points * 2) : 2;
    else if (evoGap === 2 && target) score += 2.2;
  }
  for (const [c, mult] of wantedEvoColors) {
    score += me.bonuses[c] * 1.1 * mult;
  }

  // 6. Targeted card proximity (reward being close to high-point or evo-synergy cards)
  let bestTarget1 = 0;
  let bestTarget2 = 0;
  let buyableBonus = 0;
  const checkCard = (card, isRes) => {
    const def = cardDeficit(me, card);
    const cardVal = card.points * (nearEnd ? 7.0 : 4.6) + card.bonusAmount * 3.8 * bonusDecay +
      (wantedEvoColors.get(card.bonus) || 0) * 1.8;
    if (def === 0) {
      const v = cardVal * (isRes ? 1.18 : 1.0);
      buyableBonus += 1.2 + card.points * 0.45;
      if (v > bestTarget1) { bestTarget2 = bestTarget1; bestTarget1 = v; }
      else if (v > bestTarget2) bestTarget2 = v;
    } else if (def <= 3) {
      const v = (cardVal / (def + 1.05)) * (isRes ? 1.08 : 0.78);
      if (v > bestTarget1) { bestTarget2 = bestTarget1; bestTarget1 = v; }
      else if (v > bestTarget2) bestTarget2 = v;
    }
  };
  for (const card of me.reserved) if (card) checkCard(card, true);
  for (const pile of ALL_PILES) {
    for (const card of state.decks[pile].faceUp) if (card) checkCard(card, false);
  }
  score += bestTarget1 * 0.85 + bestTarget2 * 0.35 + Math.min(8, buyableBonus);

  // Reserved high-point cards retain strategic protection value
  for (const card of me.reserved) {
    if (card) score += 1.6 + card.points * 0.85;
  }

  // Evolution tie-breaker
  score += me.evolved.length * 2.2;
  return score;
}

function evaluateRelative(state, idx, baseOppWeight = 0.35) {
  const myScore = evaluateStrong(state, idx) + evaluate(state, idx, DEFAULT_WEIGHTS) * 1.4;
  let maxOpp = -Infinity;
  let oppSum = 0;
  let oppCount = 0;
  let maxOppPts = 0;
  for (let i = 0; i < state.players.length; i++) {
    if (i === idx) continue;
    const s = evaluateStrong(state, i) + evaluate(state, i, DEFAULT_WEIGHTS) * 1.4;
    if (s > maxOpp) maxOpp = s;
    oppSum += s;
    oppCount += 1;
    if (state.players[i].points > maxOppPts) maxOppPts = state.players[i].points;
  }
  if (!oppCount) return myScore;
  const oppThreat = oppCount === 1 ? maxOpp : maxOpp * 0.78 + (oppSum / oppCount) * 0.22;
  const w = maxOppPts >= WIN_THRESHOLD - 6 ? Math.min(0.85, baseOppWeight + 0.35) : baseOppWeight * 0.65;
  return myScore - w * oppThreat;
}

// Resolve any mandatory same-turn follow-up (discard or free evolution) greedily
function settleTurn(state, idx, oppWeight) {
  let cur = state;
  let steps = 0;
  while (!cur.isGameOver && cur.currentPlayerIndex === idx && steps < 3) {
    steps++;
    const fMoves = legalMoves(cur);
    if (!fMoves.length) break;
    let best = cur;
    let bestSc = -Infinity;
    for (const fm of fMoves) {
      let ns;
      try { ns = applyAction(cur, fm); } catch { continue; }
      const sc = evaluateRelative(ns, idx, oppWeight);
      if (sc > bestSc) { bestSc = sc; best = ns; }
    }
    cur = best;
  }
  return cur;
}

function bestTurnFor(state, idx, oppWeight, fast = false) {
  const raw = legalMoves(state);
  const filtered = raw.filter(m => !(m.type === 'RESERVE' && m.source?.kind === 'deck'));
  const pool = filtered.length ? filtered : raw;
  if (!pool.length) return { state, score: evaluateRelative(state, idx, oppWeight) };

  let bestState = state;
  let bestScore = -Infinity;
  for (const m of pool) {
    let ns;
    try { ns = applyAction(state, m); } catch { continue; }
    if (!fast) ns = settleTurn(ns, idx, oppWeight);
    const sc = fast ? evaluate(ns, idx, DEFAULT_WEIGHTS) : evaluateRelative(ns, idx, oppWeight);
    if (sc > bestScore) { bestScore = sc; bestState = ns; }
  }
  if (fast && !bestState.isGameOver && bestState.currentPlayerIndex === idx) {
    bestState = settleTurn(bestState, idx, oppWeight);
  }
  return { state: bestState, score: bestScore };
}

export function createAiPolicy(difficulty = 'normal') {
  if (difficulty === 'easy') {
    return (moves, state, rng) => {
      const idx = state.currentPlayerIndex;
      const scored = [];
      for (const m of moves) {
        let ns;
        try { ns = applyAction(state, m); } catch { continue; }
        scored.push({ m, sc: evaluate(ns, idx, DEFAULT_WEIGHTS) + rng.next() * 4.5 });
      }
      scored.sort((a, b) => b.sc - a.sc);
      const topK = Math.min(3, scored.length);
      return scored[Math.floor(rng.next() * topK)].m;
    };
  }

  if (difficulty === 'normal') {
    return heuristicPolicy(DEFAULT_WEIGHTS);
  }

  const isMaster = difficulty === 'master';
  const oppWeight = 0.42;

  return (moves, state, rng) => {
    const idx = state.currentPlayerIndex;
    const playerCount = state.players.length;
    const searchWidth = isMaster ? (playerCount === 2 ? 10 : playerCount === 3 ? 6 : 5) : 4;
    const filtered = moves.filter(m => !(m.type === 'RESERVE' && m.source?.kind === 'deck'));
    const pool = filtered.length ? filtered : moves;

    const scored = [];
    for (const m of pool) {
      let ns;
      try { ns = applyAction(state, m); } catch { continue; }
      const settled = settleTurn(ns, idx, oppWeight);
      if (settled.isGameOver && settled.winnerId === state.players[idx].id) return m;
      const sc = evaluateRelative(settled, idx, oppWeight) + rng.next() * 0.01;
      scored.push({ m, settled, sc });
    }

    if (!scored.length) return moves[0];
    scored.sort((a, b) => b.sc - a.sc);

    if (!isMaster || state.awaitingDiscard || state.awaitingEvolve || scored.length === 1) {
      return scored[0].m;
    }

    // Master: multi-player lookahead (My move -> each opponent's reply -> My best follow-up)
    const topCandidates = [];
    const seen = new Set();
    for (const c of scored) {
      if (c.m.type === 'BUY') { topCandidates.push(c); seen.add(c); }
    }
    for (const c of scored) {
      if (topCandidates.length >= searchWidth) break;
      if (!seen.has(c)) { topCandidates.push(c); seen.add(c); }
    }

    let bestMove = topCandidates[0].m;
    let bestValue = -Infinity;
    const fastOpps = playerCount > 2;

    for (const cand of topCandidates) {
      let cur = cand.settled;
      if (cur.isGameOver) {
        const val = evaluateRelative(cur, idx, oppWeight);
        if (val > bestValue) { bestValue = val; bestMove = cand.m; }
        continue;
      }
      let guard = 0;
      while (!cur.isGameOver && cur.currentPlayerIndex !== idx && guard < playerCount) {
        guard += 1;
        const oppIdx = cur.currentPlayerIndex;
        const nextCur = bestTurnFor(cur, oppIdx, 0.4, fastOpps).state;
        if (nextCur === cur) break;
        cur = nextCur;
      }
      let val;
      if (cur.isGameOver || cur.currentPlayerIndex !== idx) {
        val = evaluateRelative(cur, idx, oppWeight);
      } else {
        const afterMe2 = bestTurnFor(cur, idx, oppWeight, false);
        val = afterMe2.score * 0.65 + cand.sc * 0.35 + rng.next() * 0.005;
      }
      if (val > bestValue) {
        bestValue = val;
        bestMove = cand.m;
      }
    }
    return bestMove;
  };
}

export function heuristicPolicy(w = DEFAULT_WEIGHTS) {
  return (moves, state, rng) => {
    const idx = state.currentPlayerIndex;
    const buys = moves.filter(m => m.type === 'BUY');
    const pool = state.awaitingDiscard || state.awaitingEvolve ? moves : buys.length > 0 ? buys : moves;
    let best = pool[0];
    let bestScore = -Infinity;
    for (const m of pool) {
      let ns;
      try { ns = applyAction(state, m); } catch { continue; }
      const sc = evaluate(ns, idx, w) + rng.next() * 0.001;
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    return best;
  };
}

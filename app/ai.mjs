import { legalActions, positionKey, status, successors, THRONE } from './rules.mjs';

const values = { r:100, V:300, M:325, L:500, G:900, K:450, A:120 };
const levels = { easy:[1,1,100], normal:[3,2,350], hard:[5,3,900] };
const mateScore = 100000;

export function evaluate(position, side) {
  let score = 0;
  for (let square=0; square<81; square++) {
    const piece = position.board[square];
    if (!piece) continue;
    const file = square % 9, rank = Math.floor(square / 9);
    const center = 4 - Math.max(Math.abs(file - 4), Math.abs(rank - 4));
    const advance = piece.side === 'w' ? rank : 8-rank;
    let value = values[piece.kind];
    if (piece.kind === 'A' || piece.kind === 'K') value += 15 * center + (square === THRONE ? 200 : 0);
    else if (piece.kind === 'r') value += 6 * advance + 3 * center;
    else if (piece.kind === 'M' || piece.kind === 'V') value += 8 * center + (advance ? 12 : 0);
    score += piece.side === side ? value : -value;
  }
  return score;
}

const captured = (p, action) => action.type === 'move' ? p.board[action.to] : null;
const promotion = action => action.promotion || (action.type === 'promote' ? action.kind : null);
const terminal = (result, side, ply) => result.winner === null ? 0 : (result.winner === side ? mateScore-ply : -mateScore+ply);

function priority(p, item) {
  if (item.result) return terminal(item.result, p.turn, 0);
  const { action, events } = item, victim = captured(p, action), restored = promotion(action);
  return (victim ? 2000 + values[victim.kind] - values[p.board[action.from].kind]/10 : 0)
    + (restored ? 1000 + values[restored] : 0)
    + (events.includes('throne') ? 1600 : 0)
    + (events.includes('rokash') || events.includes('check') ? 500 : 0);
}

export function chooseAction(position, occurrences, options = {}) {
  const level = Object.hasOwn(levels, options.difficulty) ? levels[options.difficulty] : levels.normal;
  const { maxDepth = level[0], tacticalDepth = level[1], budgetMs = level[2], remainingMs = null, opening = false, previousOpening, random = Math.random, now = () => performance.now() } = options;
  const deadline = now() + Math.min(budgetMs, remainingMs === null ? Infinity : remainingMs/4);
  const counts = { ...occurrences }, expired = Symbol('expired');
  function checkTime() { if (now() >= deadline) throw expired; }

  function ordered(p, include, shuffle = false) {
    const moves = [];
    for (const item of successors(p, counts, include)) {
      checkTime();
      item.priority = priority(p, item);
      moves.push(item);
    }
    // Vary equal-priority opening candidates without changing search scores.
    if (shuffle) for (let i=moves.length-1; i>0; i--) {
      const j = Math.floor(random() * (i+1)), item = moves[i];
      moves[i] = moves[j];
      moves[j] = item;
    }
    return moves.sort((a,b) => b.priority-a.priority);
  }

  function reply(item, side, depth, extra, alpha, beta, ply) {
    checkTime();
    if (item.result) return terminal(item.result, side, ply);
    const key = positionKey(item.position), previous = counts[key] || 0;
    counts[key] = previous + 1;
    try { return -search(item.position, depth, extra, -beta, -alpha, ply+1); }
    finally { if (previous) counts[key] = previous; else delete counts[key]; }
  }

  function search(p, depth, extra, alpha, beta, ply) {
    checkTime();
    let best = -Infinity, include;
    if (!depth) {
      if (!extra) return evaluate(p, p.turn);
      const { check, rokash, crownRequired } = status(p), holder = p.board[THRONE];
      // Standing pat is not an option if a reply is needed to save the game.
      if (!check && !rokash && !crownRequired && (!holder || holder.side === p.turn)) {
        best = evaluate(p, p.turn);
        if (best >= beta) return best;
        alpha = Math.max(alpha, best);
        include = action => captured(p, action) || promotion(action) || action.to === THRONE;
      }
    }
    for (const item of ordered(p, include)) {
      const value = reply(item,p.turn,Math.max(0,depth-1),depth ? extra : extra-1,alpha,beta,ply);
      best = Math.max(best, value);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return best;
  }

  let best;
  try {
    checkTime();
    const roots = ordered(position, undefined, opening);
    if (!roots.length) return null;
    const repeat = opening && previousOpening?.type === 'move' && roots.find(({action,result}) =>
      !result && action.type === 'move' && action.from === previousOpening.from && action.to === previousOpening.to);
    // Prefer a comparable alternative to the last opener (a pawn is worth 100).
    const repeatPenalty = 8;
    // Keep a scored fallback before starting deeper searches that can time out.
    let fallback = -Infinity;
    for (const item of roots) {
      const score = item.result ? terminal(item.result, position.turn, 0)
        : evaluate(item.position, position.turn) - (item === repeat ? repeatPenalty : 0);
      if (score > fallback) { fallback = score; best = item.action; }
    }
    if (fallback === mateScore) return best;
    for (let depth=1; depth<=maxDepth; depth++) {
      let alpha = -Infinity, candidate = 0;
      for (let i=0; i<roots.length; i++) {
        const item = roots[i], penalty = item === repeat ? repeatPenalty : 0;
        const value = reply(item,position.turn,depth-1,tacticalDepth,alpha+penalty,Infinity,0)-penalty;
        if (value > alpha) { alpha = value; candidate = i; }
      }
      best = roots[candidate].action;
      if (candidate) roots.unshift(roots.splice(candidate,1)[0]);
    }
  } catch (error) { if (error !== expired) throw error; }
  return best ?? legalActions(position)[0] ?? null;
}

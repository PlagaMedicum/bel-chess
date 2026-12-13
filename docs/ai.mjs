import { legalActions, positionKey, successors, THRONE } from './rules.mjs';

const values = { r:100, V:300, M:325, L:500, G:900, K:450, A:0 };

export function evaluate(position, side) {
  let score = 0;
  position.board.forEach((piece, square) => {
    if (!piece) return;
    let value = values[piece.kind];
    if (piece.kind === 'A' || piece.kind === 'K') {
      value += 15 * (4 - Math.max(Math.abs(square % 9 - 4), Math.abs(Math.floor(square / 9) - 4)));
      if (square === THRONE) value += 200;
    }
    score += piece.side === side ? value : -value;
  });
  return score;
}

const name = action => [action.type, action.from ?? action.at ?? -1, action.to ?? -1, action.promotion ?? action.kind ?? ''].join(':');
function category(position, item) {
  if (item.result?.winner === position.turn) return 0;
  if (item.action.promotion || item.action.type === 'promote' || (item.action.type === 'move' && position.board[item.action.to])) return 1;
  return 2;
}

export function chooseAction(position, occurrences, { maxDepth = 4, budgetMs = 180, now = () => performance.now() } = {}) {
  const roots = legalActions(position).sort((a,b) => name(a).localeCompare(name(b), 'en'));
  if (!roots.length) return null;
  let best = roots[0];
  const counts = { ...occurrences }, deadline = now() + budgetMs;
  const expired = Symbol('expired');
  function checkTime() { if (now() >= deadline) throw expired; }
  function search(p, depth, alpha, beta, ply) {
    checkTime();
    if (!depth) return evaluate(p, p.turn);
    const moves = [];
    for (const item of successors(p, counts)) { checkTime(); moves.push(item); }
    moves.sort((a,b) => category(p,a)-category(p,b) || name(a.action).localeCompare(name(b.action), 'en'));
    if (!moves.length) return 0;
    let score = -Infinity;
    for (const item of moves) {
      checkTime();
      let value;
      if (item.result) value = item.result.winner === null ? 0 : (item.result.winner === p.turn ? 100000-ply : -100000+ply);
      else {
        const key = positionKey(item.position), previous = counts[key] || 0;
        counts[key] = previous + 1;
        try { value = -search(item.position, depth-1, -beta, -alpha, ply+1); }
        finally { if (previous) counts[key] = previous; else delete counts[key]; }
      }
      if (value > score) score = value;
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
    }
    return score;
  }
  for (let depth=1; depth<=Math.min(4,maxDepth); depth++) {
    try {
      checkTime();
      const moves=[];
      for (const item of successors(position, counts)) { checkTime(); moves.push(item); }
      moves.sort((a,b) => category(position,a)-category(position,b) || name(a.action).localeCompare(name(b.action), 'en'));
      let value = -Infinity, candidate = best, alpha = -Infinity;
      for (const item of moves) {
        checkTime();
        let current;
        if (item.result) current = item.result.winner === null ? 0 : (item.result.winner === position.turn ? 100000 : -100000);
        else {
          const key = positionKey(item.position), previous = counts[key] || 0;
          counts[key] = previous + 1;
          try { current = -search(item.position, depth-1, -Infinity, -alpha, 1); }
          finally { if (previous) counts[key] = previous; else delete counts[key]; }
        }
        if (current > value) { value=current; candidate=item.action; }
        if (current > alpha) alpha=current;
      }
      best = candidate;
    } catch (error) { if (error === expired) break; throw error; }
  }
  return best;
}

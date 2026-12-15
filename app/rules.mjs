export const THRONE = 40;
export const isPalace = s => s % 9 >= 2 && s % 9 <= 6 && Math.floor(s / 9) >= 2 && Math.floor(s / 9) <= 6;
const other = side => side === 'w' ? 'b' : 'w';
const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const knights = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const quotas = { K: 1, G: 1, L: 2, M: 2, V: 2 };
const available = (board, side) => Object.keys(quotas).filter(kind => board.filter(p => p?.side === side && p.kind === kind).length < quotas[kind]);
const inside = (x,y) => x >= 0 && x < 9 && y >= 0 && y < 9;
const sq = (x,y) => y * 9 + x;

export function initialPosition() {
  const board = Array(81).fill(null);
  for (let x = 0; x < 9; x++) {
    board[x] = { side: 'w', kind: 'LMVKAGMVL'[x] };
    board[9+x] = { side: 'w', kind: 'r' };
    board[63+x] = { side: 'b', kind: 'r' };
    board[72+x] = { side: 'b', kind: 'LVMGAKVML'[x] };
  }
  return { board, turn: 'w', castling: { wK:true, wQ:true, bK:true, bQ:true }, pliesWithoutCapture: 0 };
}

export function positionKey(p) {
  return p.board.map(piece => piece ? (piece.side === 'w' ? piece.kind : piece.kind.toLowerCase() === 'r' ? 'p' : piece.kind.toLowerCase()) : '.').join('') + ':' + p.turn + ':' + ['wK','wQ','bK','bQ'].map(k => p.castling[k] ? '1' : '0').join('');
}

const rayRange = kind => kind === 'A' ? 1 : kind === 'K' ? 2 : 8;
function targets(board, from) {
  const { side, kind } = board[from], x = from % 9, y = Math.floor(from / 9), out = [];
  if (kind === 'r') {
    const dy = side === 'w' ? 1 : -1;
    for (const dx of [-1, 1]) {
      if (!inside(x + dx, y + dy)) continue;
      const to = sq(x + dx, y + dy);
      if (to !== THRONE && board[to] && board[to].side !== side) out.push(to);
    }
    if (inside(x, y + dy)) {
      const one = sq(x, y + dy);
      if (one !== THRONE && !board[one]) {
        out.push(one);
        const two = sq(x, y + 2 * dy);
        if (y === (side === 'w' ? 1 : 7) && two !== THRONE && !board[two]) out.push(two);
      }
    }
    return out;
  }
  if (kind === 'V') {
    for (const [dx,dy] of knights) if (inside(x+dx,y+dy)) {
      const to = sq(x+dx,y+dy);
      if (to !== THRONE && (!board[to] || board[to].side !== side)) out.push(to);
    }
    return out;
  }
  const max = rayRange(kind);
  const end = kind === 'L' ? 4 : directions.length;
  for (let dir=kind === 'M' ? 4 : 0; dir<end; dir++) {
    const [dx,dy] = directions[dir];
    for (let n = 1; n <= max; n++) {
      if (!inside(x+dx*n,y+dy*n)) break;
      const to = sq(x+dx*n,y+dy*n), occupant = board[to];
      const blockedThrone = to === THRONE && kind !== 'A' && kind !== 'K';
      if (!blockedThrone && (!occupant || occupant.side !== side)) out.push(to);
      if (occupant || blockedThrone) break;
    }
  }
  return out;
}

function attacked(board, square, by) {
  const x = square % 9, y = Math.floor(square / 9);
  return board.some((piece, from) => {
    if (piece?.side !== by) return false;
    const { kind } = piece;
    const dx = x - from % 9, dy = y - Math.floor(from / 9);
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (kind === 'r') return ax === 1 && dy === (by === 'w' ? 1 : -1);
    if (kind === 'V') return ax * ay === 2;
    const distance = Math.max(ax, ay), straight = dx === 0 || dy === 0;
    if (!distance || distance > rayRange(kind) || (!straight && ax !== ay) ||
        (straight ? kind === 'M' : kind === 'L')) return false;
    const step = Math.sign(dx) + 9 * Math.sign(dy);
    // The target may be the throne; only an intervening throne blocks the ray.
    for (let at=from+step; at!==square; at+=step) {
      if (board[at] || (at === THRONE && kind !== 'K')) return false;
    }
    return true;
  });
}

export function status(p) {
  const royal = p.board.findIndex(piece => piece?.side === p.turn && piece.kind === 'A');
  const heir = p.board.some(piece => piece?.side === p.turn && piece.kind === 'K');
  const occupant = p.board[THRONE];
  return { check: royal >= 0 && (!heir || royal === THRONE) && attacked(p.board, royal, other(p.turn)), rokash: !!occupant && occupant.side === p.turn && attacked(p.board, THRONE, other(p.turn)), crownRequired: royal < 0 && heir };
}

export function legalActions(p) {
  return [...generateActions(p, status(p))];
}

function* generateActions(p, currentStatus) {
  if (currentStatus.crownRequired) {
    const at = p.board.findIndex(v => v?.side === p.turn && v.kind === 'K');
    if (!attacked(p.board, at, other(p.turn))) yield { type: 'crown', at };
    return;
  }
  const home = p.turn === 'w' ? 0 : 8, start = sq(4, home), prince = p.board[start];
  if (prince?.side === p.turn && prince.kind === 'A' && !attacked(p.board, start, other(p.turn))) {
    for (const [dir, right] of [[-1,'Q'],[1,'K']]) {
      const corner = sq(dir < 0 ? 0 : 8, home), rook = p.board[corner];
      if (!p.castling[p.turn + right] || rook?.side !== p.turn || rook.kind !== 'L') continue;
      const board = p.board.slice(); board[start] = null;
      let clear = true;
      for (let x = 4 + dir; x !== (dir < 0 ? 0 : 8); x += dir) {
        const to = sq(x,home);
        if (board[to] || attacked(board,to,other(p.turn))) { clear = false; break; }
      }
      if (clear) for (const distance of [2,3]) {
        const to = sq(4 + dir * distance,home), final = board.slice();
        final[to] = prince; final[corner] = null; final[to - dir] = rook;
        if (attacked(final,to,other(p.turn))) continue;
        if (final[THRONE]?.side === p.turn && attacked(final,THRONE,other(p.turn))) continue;
        yield { type:'castle', from:start, to };
      }
    }
  }
  for (let from = 0; from < 81; from++) {
    const piece = p.board[from];
    if (!piece || piece.side !== p.turn) continue;
    if (piece.kind === 'r' && Math.floor(from / 9) === (p.turn === 'w' ? 8 : 0)) {
      if (!currentStatus.check && !currentStatus.rokash) for (const kind of available(p.board, p.turn)) yield { type: 'promote', at: from, kind };
      continue;
    }
    for (const to of targets(p.board, from)) {
      const victim = p.board[to];
      if (victim?.kind === 'A' && !p.board.some(v => v?.side === victim.side && v.kind === 'K')) continue;
      if (to === THRONE && piece.kind === 'K' && !p.board.some((v,i) => v?.side === p.turn && v.kind === 'A' && isPalace(i))) continue;
      const board = p.board.slice(); board[to] = piece; board[from] = null;
      if (to === THRONE && attacked(board, to, other(p.turn))) continue;
      if (board[THRONE]?.side === p.turn && attacked(board, THRONE, other(p.turn))) continue;
      const royal = board.findIndex(v => v?.side === p.turn && v.kind === 'A');
      const heir = board.some(v => v?.side === p.turn && v.kind === 'K');
      if (royal >= 0 && !heir && attacked(board, royal, other(p.turn))) continue;
      yield { type:'move', from, to };
      if (piece.kind === 'r' && Math.floor(to / 9) === (p.turn === 'w' ? 8 : 0)) {
        for (const promotion of available(board, p.turn)) yield { type:'move', from, to, promotion };
      }
    }
  }
}

export function advance(p, action, occurrences = {}) {
  if (!action || typeof action !== 'object') return null;
  const match = legalActions(p).find(a => Object.keys(a).length === Object.keys(action).length && Object.keys(a).every(k => a[k] === action[k]));
  return match ? applyLegal(p, match, occurrences) : null;
}
export function* successors(p, occurrences = {}, include) {
  for (const action of generateActions(p, status(p))) {
    if (!include || include(action)) yield { action, ...applyLegal(p, action, occurrences) };
  }
}
function applyLegal(p, action, occurrences) {
  const board = p.board.slice(), capture = action.type === 'move' ? board[action.to] : null;
  if (action.type === 'crown') board[action.at] = { side: p.turn, kind: 'A' };
  else if (action.type === 'promote') board[action.at] = { side: p.turn, kind: action.kind };
  else {
    board[action.to] = action.promotion ? { side: p.turn, kind: action.promotion } : board[action.from]; board[action.from] = null;
    if (action.type === 'castle') {
      const dir = action.to < action.from ? -1 : 1, rank = Math.floor(action.from / 9);
      const rookFrom = sq(dir < 0 ? 0 : 8, rank), rookTo = action.to - dir;
      board[rookTo] = board[rookFrom]; board[rookFrom] = null;
    }
  }
  const castling = { ...p.castling };
  if (capture?.kind === 'A') { castling[capture.side+'K'] = false; castling[capture.side+'Q'] = false; }
  if (action.from !== undefined) {
    const piece = p.board[action.from];
    if (piece?.kind === 'A') { castling[p.turn+'K'] = false; castling[p.turn+'Q'] = false; }
    for (const [side, rank] of [['w',0],['b',8]]) for (const [file, right] of [[0,'Q'],[8,'K']]) {
      const corner = sq(file,rank);
      if (action.from === corner || (action.type === 'move' && action.to === corner)) castling[side+right] = false;
    }
  }
  const position = { ...p, board, turn: other(p.turn), castling, pliesWithoutCapture: capture ? 0 : p.pliesWithoutCapture + 1 };
  const events = [];
  if (action.type === 'crown') events.push('crown');
  if (action.to === THRONE) events.push('throne');
  const nextStatus = status(position);
  if (nextStatus.rokash) events.push('rokash');
  if (nextStatus.check) events.push('check');
  const held = p.board[THRONE];
  let result = held?.side === other(p.turn) && board[THRONE] === held && !attacked(board, THRONE, p.turn)
    ? { reason: 'throne', winner: held.side } : null;
  if (!result && generateActions(position, nextStatus).next().done) result = nextStatus.check || nextStatus.crownRequired
    ? { reason: 'mate', winner: p.turn } : { reason: 'stalemate', winner: null };
  if (!result && (occurrences[positionKey(position)] || 0) >= 2) result = { reason: 'repetition', winner: null };
  if (!result && position.pliesWithoutCapture >= 100) result = { reason: 'noCapture', winner: null };
  return { position, events, result };
}

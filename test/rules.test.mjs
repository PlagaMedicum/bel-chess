import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialPosition, legalActions, positionKey, advance, status, successors,
  THRONE, isPalace,
} from '../docs/rules.mjs';

// ---- helpers -------------------------------------------------------------
function emptyBoard() {
  return Array(81).fill(null);
}
function put(board, side, kind, file, rank) {
  board[(rank - 1) * 9 + (file.charCodeAt(0) - 97)] = { side, kind };
}
function pos(board, turn = 'w', opts = {}) {
  return {
    board,
    turn,
    castling: { wK: false, wQ: false, bK: false, bQ: false, ...opts.castling },
    pliesWithoutCapture: opts.pliesWithoutCapture ?? 0,
  };
}
function moves(position) {
  return legalActions(position);
}
function hasMove(position, from, to, extra = {}) {
  const a = { type: 'move', from, to, ...extra };
  return moves(position).some((m) => JSON.stringify(m) === JSON.stringify(a));
}
const idx = (file, rank) => (rank - 1) * 9 + (file.charCodeAt(0) - 97);

// ---- opening and geometry ------------------------------------------------

test('opening position: 36 pieces, White to move, 22 legal moves', () => {
  const p = initialPosition();
  assert.equal(p.board.filter(Boolean).length, 36);
  assert.equal(p.turn, 'w');
  assert.equal(p.pliesWithoutCapture, 0);
  assert.deepEqual(p.castling, { wK: true, wQ: true, bK: true, bQ: true });
  // White rank 1 LMVKAGMVL, rank 2 rrrrrrrrr; Black rank 9 LVMGAKVML, rank 8 rrrrrrrrr
  const backW = 'LMVKAGMVL';
  const backB = 'LVMGAKVML';
  for (let f = 0; f < 9; f++) {
    assert.deepEqual(p.board[f], { side: 'w', kind: backW[f] }, `w back ${f}`);
    assert.deepEqual(p.board[9 + f], { side: 'w', kind: 'r' }, `w pawn ${f}`);
    assert.deepEqual(p.board[72 + f], { side: 'b', kind: backB[f] }, `b back ${f}`);
    assert.deepEqual(p.board[63 + f], { side: 'b', kind: 'r' }, `b pawn ${f}`);
  }
  assert.equal(moves(p).length, 22, `moves: ${JSON.stringify(moves(p))}`);
  // 18 ratnik steps/doubles + 4 knight leaps
  const knights = moves(p).filter((m) => {
    const k = p.board[m.from].kind;
    return k === 'V';
  });
  assert.equal(knights.length, 4);
  const rats = moves(p).filter((m) => p.board[m.from].kind === 'r');
  assert.equal(rats.length, 18);
});

test('geometry: THRONE index and palace membership', () => {
  assert.equal(THRONE, 40); // e5
  assert.equal(isPalace(idx('e', 5)), true);
  assert.equal(isPalace(idx('c', 3)), true);
  assert.equal(isPalace(idx('g', 7)), true);
  assert.equal(isPalace(idx('b', 3)), false);
  assert.equal(isPalace(idx('c', 2)), false);
  assert.equal(isPalace(idx('h', 7)), false);
  assert.equal(isPalace(idx('a', 1)), false);
  assert.equal(isPalace(idx('i', 9)), false);
});

test('all seven piece movement shapes on an open board', () => {
  // A prince: one step any direction
  {
    const b = emptyBoard(); put(b, 'w', 'A', 'e', 5);
    const p = pos(b);
    const targets = moves(p).map((m) => m.to);
    assert.equal(targets.length, 8);
    for (const [f, r] of [['d',4],['e',4],['f',4],['d',5],['f',5],['d',6],['e',6],['f',6]])
      assert.ok(targets.includes(idx(f, r)), `A to ${f}${r}`);
  }
  // K heir: one or two queen-direction steps, empty intermediate
  {
    const b = emptyBoard(); put(b, 'w', 'K', 'e', 1); put(b, 'w', 'A', 'i', 1);
    const p = pos(b);
    const targets = moves(p).filter((m) => m.from === idx('e', 1)).map((m) => m.to);
    // one step: d1,f1,d2,e2,f2 ; two steps: c1,g1 (e2 empty), also d2? no—two steps along diagonal needs d2 empty
    for (const [f, r] of [['d',1],['f',1],['d',2],['e',2],['f',2],['c',1],['g',1],['e',3]])
      assert.ok(targets.includes(idx(f, r)), `K to ${f}${r}`);
    // The intermediate square d1 blocks the heir's two-step move to c1.
    const b2 = emptyBoard(); put(b2, 'w', 'K', 'e', 1); put(b2, 'w', 'A', 'i', 1); put(b2, 'w', 'r', 'd', 1);
    const t2 = moves(pos(b2)).filter((m) => m.from === idx('e', 1)).map((m) => m.to);
    assert.ok(!t2.includes(idx('c', 1)), 'K blocked through d1');
    assert.ok(!t2.includes(idx('d', 1)), 'friendly blocks landing');
  }
  // G hetman: queen rays
  {
    const b = emptyBoard(); put(b, 'w', 'G', 'e', 5);
    put(b, 'b', 'r', 'e', 7); // capture blocker, no beyond
    const p = pos(b);
    const targets = moves(p).map((m) => m.to);
    assert.ok(targets.includes(idx('e', 7)), 'G captures forward');
    assert.ok(!targets.includes(idx('e', 8)), 'ray stops at capture');
    assert.ok(targets.includes(idx('a', 5)), 'G along rank');
    assert.ok(targets.includes(idx('i', 1)), 'G along diagonal');
    assert.ok(targets.includes(idx('a', 9)), 'G other diagonal');
  }
  // L rook: orthogonal rays
  {
    const b = emptyBoard(); put(b, 'w', 'L', 'a', 1);
    const targets = moves(pos(b)).map((m) => m.to);
    assert.ok(targets.includes(idx('i', 1)) && targets.includes(idx('a', 9)));
    assert.ok(!targets.includes(idx('b', 2)), 'L not diagonal');
  }
  // M bishop: diagonal rays
  {
    const b = emptyBoard(); put(b, 'w', 'M', 'a', 1);
    const targets = moves(pos(b)).map((m) => m.to);
    assert.ok(!targets.includes(idx('i', 9)) && targets.includes(idx('c', 3)), 'bishop cannot pass through throne');
    assert.ok(!targets.includes(idx('a', 2)), 'M not orthogonal');
  }
  // V knight: L-leap over pieces
  {
    const b = emptyBoard(); put(b, 'w', 'V', 'd', 4);
    put(b, 'w', 'r', 'c', 4); put(b, 'w', 'r', 'e', 4);
    put(b, 'w', 'r', 'd', 3); put(b, 'w', 'r', 'd', 5);
    const targets = moves(pos(b)).filter((m) => m.from === idx('d', 4)).map((m) => m.to);
    assert.equal(targets.length, 8, 'knight leaps over blockers');
  }
  // r ratnik: forward empty, double from start rank, diagonal capture
  {
    const b = emptyBoard(); put(b, 'w', 'r', 'e', 2);
    const targets = moves(pos(b)).map((m) => m.to);
    assert.deepEqual(targets.sort((x, y) => x - y), [idx('e', 3), idx('e', 4)].sort((x, y) => x - y));
    // blocked single -> no double
    const b2 = emptyBoard(); put(b2, 'w', 'r', 'e', 2); put(b2, 'b', 'r', 'e', 3);
    const t2 = moves(pos(b2)).map((m) => m.to);
    assert.deepEqual(t2, [], 'a blocked single step also prevents the double step');
    // capture only diagonally forward
    const b3 = emptyBoard(); put(b3, 'w', 'r', 'e', 2); put(b3, 'b', 'r', 'd', 3); put(b3, 'b', 'r', 'e', 3); put(b3, 'b', 'r', 'f', 3);
    const t3 = moves(pos(b3)).map((m) => m.to);
    assert.ok(t3.includes(idx('d', 3)) && t3.includes(idx('f', 3)));
    assert.ok(!t3.includes(idx('e', 3)), 'no forward capture');
    // black ratnik moves toward rank 1
    const b4 = emptyBoard(); put(b4, 'b', 'r', 'e', 8);
    const t4 = moves(pos(b4, 'b')).map((m) => m.to);
    assert.deepEqual(t4.sort((x, y) => x - y), [idx('e', 7), idx('e', 6)].sort((x, y) => x - y));
    // not double from rank 7 (non-start)
    const b5 = emptyBoard(); put(b5, 'b', 'r', 'e', 7);
    assert.equal(moves(pos(b5, 'b')).length, 1);
  }
});

test('e5 restrictions: non-royals blocked, knight cannot land, K may pass through', () => {
  // non-royal ray blocked at/through e5
  {
    const b = emptyBoard(); put(b, 'w', 'L', 'e', 1);
    const targets = moves(pos(b)).map((m) => m.to);
    assert.ok(!targets.includes(THRONE), 'rook cannot land on e5');
    assert.ok(!targets.includes(idx('e', 6)), 'rook cannot pass e5');
    assert.ok(targets.includes(idx('e', 4)), 'stops before e5');
  }
  // rook from beyond e5 also stops at e5
  {
    const b = emptyBoard(); put(b, 'w', 'L', 'e', 9);
    const targets = moves(pos(b)).map((m) => m.to);
    assert.ok(targets.includes(idx('e', 6)) && !targets.includes(THRONE) && !targets.includes(idx('e', 4)));
  }
  // knight cannot land on e5
  {
    const b = emptyBoard(); put(b, 'w', 'V', 'd', 3);
    const targets = moves(pos(b)).map((m) => m.to);
    assert.ok(!targets.includes(THRONE), 'knight cannot land on throne');
    assert.ok(targets.includes(idx('c', 5)) && targets.includes(idx('f', 4)));
  }
  // K may slide through empty e5 but not through occupied e5
  {
    const b = emptyBoard(); put(b, 'w', 'K', 'e', 4); put(b, 'w', 'A', 'c', 3);
    const targets = moves(pos(b)).filter((m) => m.from === idx('e', 4)).map((m) => m.to);
    assert.ok(targets.includes(idx('e', 5)), 'supported K lands on throne');
    assert.ok(targets.includes(idx('e', 6)), 'K passes through empty e5');
    const b2 = emptyBoard(); put(b2, 'w', 'K', 'e', 4); put(b2, 'w', 'A', 'c', 3); put(b2, 'b', 'A', 'e', 5); put(b2, 'b', 'K', 'i', 9);
    const t2 = moves(pos(b2)).filter((m) => m.from === idx('e', 4)).map((m) => m.to);
    assert.ok(t2.includes(THRONE), 'K can capture a capturable prince on e5');
    assert.ok(!t2.includes(idx('e', 6)), 'K cannot pass occupied e5');
  }
  // A may enter empty e5 (no attackers)
  {
    const b = emptyBoard(); put(b, 'w', 'A', 'e', 4);
    assert.ok(hasMove(pos(b), idx('e', 4), THRONE));
  }
  // friendly occupation blocks landing
  {
    const b = emptyBoard(); put(b, 'w', 'A', 'e', 4); put(b, 'w', 'r', 'e', 5);
    assert.ok(!hasMove(pos(b), idx('e', 4), THRONE));
  }
});

test('no en passant; turn enforcement; illegal actions return null', () => {
  // Black ratnik just passed a white ratnik's double square: no diagonal grab
  const b = emptyBoard();
  put(b, 'w', 'r', 'd', 2); put(b, 'b', 'r', 'e', 4);
  const p = pos(b, 'b');
  const t = moves(p).map((m) => m.to);
  assert.ok(!t.includes(idx('d', 3)), 'no en passant capture');
  // wrong turn rejected
  const p2 = pos(emptyBoard().map(() => null), 'b');
  assert.equal(advance(p2, { type: 'move', from: idx('a', 1), to: idx('a', 2) }, {}), null);
  // moving opponent's piece rejected
  const b3 = emptyBoard(); put(b3, 'b', 'r', 'a', 8);
  assert.equal(advance(pos(b3, 'w'), { type: 'move', from: idx('a', 8), to: idx('a', 7) }, {}), null);
  // empty from-square rejected
  assert.equal(advance(pos(emptyBoard(), 'w'), { type: 'move', from: idx('a', 1), to: idx('a', 2) }, {}), null);
  // landing on friendly rejected
  const b4 = emptyBoard(); put(b4, 'w', 'r', 'a', 1); put(b4, 'w', 'r', 'a', 2);
  assert.equal(advance(pos(b4), { type: 'move', from: idx('a', 1), to: idx('a', 2) }, {}), null);
});

test('positionKey ignores derived state and counts identity', () => {
  const p1 = initialPosition();
  const p2 = initialPosition();
  assert.equal(positionKey(p1), positionKey(p2));
  const p3 = { ...p1, pliesWithoutCapture: 7 };
  assert.equal(positionKey(p1), positionKey(p3), 'counter excluded');
  const p4 = { ...p1, turn: 'b' };
  assert.notEqual(positionKey(p1), positionKey(p4), 'turn included');
  const p5 = { ...p1, castling: { ...p1.castling, wK: false } };
  assert.notEqual(positionKey(p1), positionKey(p5), 'castling included');
});

test('advance does not mutate inputs and returns events/result shape', () => {
  const p = initialPosition();
  const before = JSON.stringify(p);
  const occ = { [positionKey(p)]: 1 };
  const r = advance(p, { type: 'move', from: idx('e', 2), to: idx('e', 3) }, occ);
  assert.ok(r, 'opening move legal');
  assert.equal(JSON.stringify(p), before, 'input unchanged');
  assert.equal(r.result, null);
  assert.ok(Array.isArray(r.events));
  assert.equal(r.position.turn, 'b');
  assert.ok(occ[positionKey(p)] === 1 && occ[positionKey(r.position)] === undefined,
    'caller records returned key');
  assert.equal(status(r.position).check, false);
});
test('action property order does not affect legality', () => {
  const p = initialPosition();
  const result = advance(p, { to: idx('e', 3), from: idx('e', 2), type: 'move' }, {});
  assert.ok(result);
});
test('invalid action values are rejected', () => {
  assert.equal(advance(initialPosition(), null, {}), null);
});
test('successors match legal actions without changing the position or counts', () => {
  const p = initialPosition(), counts = { [positionKey(p)]: 1 };
  const before = JSON.stringify([p, counts]);
  const next = [...successors(p, counts)];
  assert.deepEqual(next.map(v => v.action), legalActions(p));
  assert.equal(JSON.stringify([p, counts]), before);
  for (const item of next) assert.deepEqual(advance(p, item.action, counts), { position:item.position, events:item.events, result:item.result });
});

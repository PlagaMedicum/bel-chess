import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, initialPosition, positionKey, status } from '../app/rules.mjs';
const at = (file, rank) => (rank-1)*9 + file.charCodeAt(0)-97;
test('Rokaš must be answered and a renewed hold wins after a reply', () => {
  const board = Array(81).fill(null);
  for (const [side, kind, square] of [['w','A','e5'],['w','L','d6'],['w','K','i1'],['b','A','a9'],['b','L','f8']]) board[at(square[0],Number(square[1]))] = { side, kind };
  let p = { board, turn:'b', castling:{wK:false,wQ:false,bK:false,bQ:false}, pliesWithoutCapture:0 };
  const counts = { [positionKey(p)]:1 };
  function move(from,to) {
    const result = advance(p,{type:'move',from:at(from[0],Number(from[1])),to:at(to[0],Number(to[1]))},counts);
    if (result) { p = result.position; const k=positionKey(p); counts[k]=(counts[k]||0)+1; }
    return result;
  }
  assert.ok(move('f8','e8').events.includes('rokash'));
  assert.equal(move('i1','h1'),null);
  assert.equal(move('d6','e6').result,null);
  assert.deepEqual(move('a9','a8').result,{reason:'throne',winner:'w'});
});
test('a knight geometrically attacks the throne even when it cannot land there',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','A','d4'],['w','K','i1'],['b','A','a9'],['b','V','f7']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(advance(p,{type:'move',from:at('d',4),to:at('e',5)},{}),null);
});
test('heir needs a prince in the palace to enter the throne',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','K','e4'],['w','A','a1'],['b','A','a9']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const action={type:'move',from:at('e',4),to:at('e',5)};
 assert.equal(advance(p,action,{}),null);
 board[at('a',1)]=null; board[at('c',3)]={side:'w',kind:'A'};
 assert.ok(advance(p,action,{}));
});
test('an heir can challenge the throne without its prince in the palace',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,file,rank] of [['w','A','e',5],['b','A','a',9],['b','K','g',8]]) board[at(file,rank)]={side,kind};
 const p={board,turn:'b',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const challenge=advance(p,{type:'move',from:at('g',8),to:at('g',7)},{});
 assert.equal(challenge.result,null);
 assert.equal(status(challenge.position).rokash,true);
 const retreat=advance(challenge.position,{type:'move',from:at('e',5),to:at('d',4)},{});
 assert.equal(retreat.position.board[at('e',5)],null);
});
test('all throne attackers must be removed',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','A','e5'],['w','K','i1'],['w','L','d6'],['b','A','a9'],['b','L','e8'],['b','L','i5']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(advance(p,{type:'move',from:at('d',6),to:at('e',6)},{}),null);
});
test('a threatened prince on the throne is in check as well as Rokaš',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','A','e5'],['w','K','i1'],['b','A','a9'],['b','L','e8']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(status(p).rokash,true);
 assert.equal(status(p).check,true);
});
test('an unchallenged throne holder wins only after an opposing reply',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','A','e4'],['b','A','a9']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const entry=advance(p,{type:'move',from:at('e',4),to:at('e',5)},{});
 assert.equal(entry.result,null); assert.ok(entry.events.includes('throne'));
 const reply=advance(entry.position,{type:'move',from:at('a',9),to:at('a',8)},{});
 assert.deepEqual(reply.result,{reason:'throne',winner:'w'});
});
test('a pinned knight still attacks the throne geometrically',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','A','d4'],['w','L','f1'],['b','A','f9'],['b','V','f7']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(advance(p,{type:'move',from:at('d',4),to:at('e',5)},{}),null);
});
test('ratniks attack diagonally, not forward',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [['w','A','d4'],['b','A','a9'],['b','r','d6']]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(advance(p,{type:'move',from:at('d',4),to:at('e',5)},{}),null);
 board[at('d',6)]=null; board[at('e',6)]={side:'b',kind:'r'};
 assert.ok(advance(p,{type:'move',from:at('d',4),to:at('e',5)},{}));
});
test('published opening sequence reaches and answers Rokaš',()=>{
 let p = initialPosition();
 const moves = [['e2','e3'],['a8','a7'],['e1','e2'],['a7','a6'],['e2','d3'],['a6','a5'],['d3','d4'],['a5','a4'],['d4','e5'],['g9','f7']];
 for (const [from,to] of moves) {
   const r=advance(p,{type:'move',from:at(from[0],Number(from[1])),to:at(to[0],Number(to[1]))},{});
   assert.ok(r,`${from}-${to}`);
   if(to==='e5') assert.ok(r.events.includes('throne'));
   if(to==='f7') assert.ok(r.events.includes('rokash'));
   p=r.position;
 }
 assert.equal(advance(p,{type:'move',from:at('b',2),to:at('b',3)},{}),null);
 assert.ok(advance(p,{type:'move',from:at('e',5),to:at('d',4)},{}));
});
test('opening throne claim wins after an unrelated reply',()=>{
 let p=initialPosition();
 for(const [from,to] of [['e2','e3'],['a8','a7'],['e1','e2'],['a7','a6'],['e2','d3'],['a6','a5'],['d3','d4'],['a5','a4'],['d4','e5']]) {
   const r=advance(p,{type:'move',from:at(from[0],Number(from[1])),to:at(to[0],Number(to[1]))},{});
   assert.ok(r); p=r.position;
 }
 const r=advance(p,{type:'move',from:at('h',8),to:at('h',7)},{});
 assert.deepEqual(r.result,{reason:'throne',winner:'w'});
});
test('an indefensible Rokaš without check is stalemate',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,square] of [
   ['w','A','c3'],['w','K','e5'],['w','r','d4'],['w','r','e4'],['w','r','f4'],
   ['w','r','d5'],['w','r','f5'],['w','M','d6'],['w','L','e6'],['w','M','f6'],
   ['b','A','b9'],['b','V','g9']
 ]) board[at(square[0],Number(square[1]))]={side,kind};
 const p={board,turn:'b',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'move',from:at('g',9),to:at('f',7)},{});
 assert.ok(r); assert.ok(r.events.includes('rokash')); assert.equal(status(r.position).check,false);
 assert.deepEqual(r.result,{reason:'stalemate',winner:null});
});

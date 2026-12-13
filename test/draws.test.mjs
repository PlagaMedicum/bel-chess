import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, positionKey } from '../docs/rules.mjs';
const at=(f,r)=>(r-1)*9+f.charCodeAt(0)-97;
function position(plies=0) { const board=Array(81).fill(null); board[at('a',1)]={side:'w',kind:'A'}; board[at('i',9)]={side:'b',kind:'A'}; board[at('b',2)]={side:'w',kind:'r'}; return {board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:plies}; }
const action={type:'move',from:at('b',2),to:at('b',3)};
test('third occurrence draws; second does not',()=>{
 const p=position(); const q=advance(p,action,{}).position; const key=positionKey(q);
 assert.equal(advance(p,action,{[key]:1}).result,null);
 assert.deepEqual(advance(p,action,{[key]:2}).result,{reason:'repetition',winner:null});
});
test('noncapturing ratnik move reaches 100-ply draw',()=>{
 assert.deepEqual(advance(position(99),action,{}).result,{reason:'noCapture',winner:null});
});
test('capture resets the no-capture count',()=>{
 const p=position(99);
 p.board[at('c',3)]={side:'b',kind:'r'};
 const r=advance(p,{type:'move',from:at('b',2),to:at('c',3)},{});
 assert.equal(r.position.pliesWithoutCapture,0);
 assert.equal(r.result,null);
});
test('a completed throne hold takes precedence over repetition and no-capture draws',()=>{
 const board=Array(81).fill(null);
 board[at('e',5)]={side:'w',kind:'A'}; board[at('a',9)]={side:'b',kind:'A'};
 const p={board,turn:'b',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:99};
 const a={type:'move',from:at('a',9),to:at('a',8)};
 const q=advance(p,a,{}).position;
 assert.deepEqual(advance(p,a,{[positionKey(q)]:2}).result,{reason:'throne',winner:'w'});
});
test('repetition precedes the no-capture draw',()=>{
 const p=position(99); const q=advance(p,action,{}).position;
 assert.deepEqual(advance(p,action,{[positionKey(q)]:2}).result,{reason:'repetition',winner:null});
});

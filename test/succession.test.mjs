import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, legalActions, positionKey } from '../docs/rules.mjs';
const at = (f,r) => (r-1)*9+f.charCodeAt(0)-97;
test('captured prince requires coronation outside the palace', () => {
  const board = Array(81).fill(null);
  for (const [s,k,f,r] of [['w','A','e',1],['w','L','a',2],['b','A','a',9],['b','K','g',9],['b','M','d',9]]) board[at(f,r)]={side:s,kind:k};
  const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
  const r=advance(p,{type:'move',from:at('a',2),to:at('a',9)},{[positionKey(p)]:1});
  assert.ok(r); assert.equal(r.result,null);
  assert.deepEqual(legalActions(r.position),[{type:'crown',at:at('g',9)}]);
  const crowned=advance(r.position,{type:'crown',at:at('g',9)},{});
  assert.equal(crowned.position.board[at('g',9)].kind,'A');
  assert.ok(crowned.events.includes('crown'));
});
test('unsafe forced coronation is mate', () => {
  const board = Array(81).fill(null);
  for (const [s,k,f,r] of [['w','A','e',1],['w','L','a',2],['b','A','a',9],['b','K','g',9]]) board[at(f,r)]={side:s,kind:k};
  const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
  const r=advance(p,{type:'move',from:at('a',2),to:at('a',9)},{});
  assert.deepEqual(r.result,{reason:'mate',winner:'w'});
  assert.deepEqual(legalActions(r.position),[]);
});
test('capturing an heir can create check against its prince',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','a',1],['w','L','b',1],['w','M','f',6],['b','A','b',9],['b','K','g',7]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'move',from:at('f',6),to:at('g',7)},{});
 assert.ok(r); assert.ok(r.events.includes('check'));
});

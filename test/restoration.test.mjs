import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legalActions, advance } from '../docs/rules.mjs';
const at=(f,r)=>(r-1)*9+f.charCodeAt(0)-97;
test('last-rank restoration is optional on arrival and later',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','a',1],['w','L','b',1],['w','r','i',8],['b','A','a',9]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const plain={type:'move',from:at('i',8),to:at('i',9)};
 const promoted={...plain,promotion:'L'};
 assert.ok(legalActions(p).some(a=>JSON.stringify(a)===JSON.stringify(plain)));
 assert.ok(legalActions(p).some(a=>JSON.stringify(a)===JSON.stringify(promoted)));
 const next=advance(p,plain,{}).position;
 const later={...next,turn:'w'};
 assert.ok(legalActions(later).some(a=>JSON.stringify(a)===JSON.stringify({type:'promote',at:at('i',9),kind:'L'})));
 assert.equal(advance(later,{type:'promote',at:at('i',9),kind:'L'},{}).position.board[at('i',9)].kind,'L');
});
test('restoring an heir cannot evade an existing check',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','r','b',8],['b','A','i',9],['b','L','a',1]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(advance(p,{type:'move',from:at('b',8),to:at('b',9),promotion:'K'},{}),null);
});
test('restoration respects the current quota for duplicate pieces',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','a',1],['w','L','b',1],['w','L','c',1],['w','r','i',9],['b','A','a',9]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const restore={type:'promote',at:at('i',9),kind:'L'};
 assert.equal(advance(p,restore,{}),null);
 board[at('b',1)]=null;
 assert.ok(advance(p,restore,{}));
});
test('a restored rook never revives castling rights',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','r','i',9],['b','A','a',9]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'promote',at:at('i',9),kind:'L'},{});
 assert.ok(r); assert.equal(r.position.castling.wK,false); assert.equal(r.position.castling.wQ,false);
});

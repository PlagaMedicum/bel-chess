import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legalActions, advance } from '../docs/rules.mjs';
const at=(f,r)=>(r-1)*9+f.charCodeAt(0)-97;
test('both castling distances in both directions and permanent loss of rights',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','L','a',1],['w','L','i',1],['b','A','e',9]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:true,wQ:true,bK:false,bQ:false},pliesWithoutCapture:0};
 for (const f of ['b','c','g','h']) assert.ok(legalActions(p).some(a=>a.type==='castle' && a.to===at(f,1)),f);
 const castled=advance(p,{type:'castle',from:at('e',1),to:at('b',1)},{}).position;
 assert.equal(castled.board[at('b',1)].kind,'A');
 assert.equal(castled.board[at('c',1)].kind,'L');
 assert.equal(castled.castling.wK,false); assert.equal(castled.castling.wQ,false);
});
test('castling cannot ignore a Rokaš against the heir',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','L','a',1],['w','L','i',1],['w','K','e',5],['b','A','a',9],['b','L','e',8]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:true,wQ:true,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(legalActions(p).some(a=>a.type==='castle'),false);
});
test('Black has the same four castling choices',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['b','A','e',9],['b','L','a',9],['b','L','i',9],['w','A','e',1]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'b',castling:{wK:false,wQ:false,bK:true,bQ:true},pliesWithoutCapture:0};
 for (const f of ['b','c','g','h']) assert.ok(legalActions(p).some(a=>a.type==='castle' && a.to===at(f,9)),f);
});
test('attack on any intervening square prevents castling on that side',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','L','a',1],['w','L','i',1],['b','A','a',9],['b','L','b',8]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:true,wQ:true,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(legalActions(p).some(a=>a.type==='castle' && a.to<at('e',1)),false);
 assert.ok(legalActions(p).some(a=>a.type==='castle' && a.to>at('e',1)));
});
test('capturing an original prince removes both of its castling rights',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','K','i',1],['w','L','a',1],['w','L','i',2],['b','A','h',9],['b','M','d',2]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'b',castling:{wK:true,wQ:true,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'move',from:at('d',2),to:at('e',1)},{});
 assert.ok(r); assert.equal(r.position.castling.wK,false); assert.equal(r.position.castling.wQ,false);
});
test('moving an original rook permanently clears its own side only',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','L','a',1],['w','L','i',1],['b','A','h',9]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'w',castling:{wK:true,wQ:true,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'move',from:at('a',1),to:at('a',2)},{});
 assert.equal(r.position.castling.wQ,false); assert.equal(r.position.castling.wK,true);
 const black=advance(r.position,{type:'move',from:at('h',9),to:at('h',8)},{});
 const back=advance(black.position,{type:'move',from:at('a',2),to:at('a',1)},{});
 assert.equal(back.position.castling.wQ,false);
});
test('capturing an original corner rook clears its castling right',()=>{
 const board=Array(81).fill(null);
 for(const [s,k,f,r] of [['w','A','e',1],['w','L','a',1],['b','A','h',9],['b','L','a',8]]) board[at(f,r)]={side:s,kind:k};
 const p={board,turn:'b',castling:{wK:false,wQ:true,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'move',from:at('a',8),to:at('a',1)},{});
 assert.equal(r.position.castling.wQ,false);
});

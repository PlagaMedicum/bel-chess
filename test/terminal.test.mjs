import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance } from '../docs/rules.mjs';
const at=(f,r)=>(r-1)*9+f.charCodeAt(0)-97;
function position(queenFile) {
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['b','A','a',9],['w','A','c',7],['w','G',queenFile,7]]) board[at(f,r)]={side,kind};
 return {board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
}
test('checkmate is decided before draws',()=>{
 const p=position('b'); p.pliesWithoutCapture=99;
 const r=advance(p,{type:'move',from:at('b',7),to:at('b',8)},{});
 assert.deepEqual(r.result,{reason:'mate',winner:'w'});
});
test('no legal moves without check is stalemate',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['b','A','a',9],['w','A','c',7],['w','G','b',6]]) board[at(f,r)]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const r=advance(p,{type:'move',from:at('b',6),to:at('b',7)},{});
 assert.deepEqual(r.result,{reason:'stalemate',winner:null});
});

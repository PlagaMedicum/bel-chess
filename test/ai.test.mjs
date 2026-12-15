import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseAction } from '../app/ai.mjs';
import { initialPosition, legalActions, positionKey, advance, status } from '../app/rules.mjs';
const at=(f,r)=>(r-1)*9+f.charCodeAt(0)-97;
test('exhausted search returns a legal move without changing state',()=>{
 const p=initialPosition(), counts={[positionKey(p)]:1}, before=JSON.stringify([p,counts]);
 const a=chooseAction(p,counts,{maxDepth:4,budgetMs:0,now:()=>0});
 assert.ok(legalActions(p).some(x=>JSON.stringify(x)===JSON.stringify(a)));
 assert.equal(JSON.stringify([p,counts]),before);
});
test('the first CPU reply varies between equally scored opening moves',()=>{
 const start=initialPosition();
 const {position:p}=advance(start,{type:'move',from:at('e',2),to:at('e',3)});
 const counts={[positionKey(start)]:1,[positionKey(p)]:1};
 const replies=new Set();
 for(const roll of [0,.25,.5,.75,.99]){
  const action=chooseAction(p,counts,{opening:true,random:()=>roll,maxDepth:1,now:()=>0});
  replies.add(`${action.from}-${action.to}`);
 }
 assert.deepEqual(replies,new Set([`${at('b',9)}-${at('c',7)}`,`${at('g',9)}-${at('f',7)}`]));
});
test('a repeated game prefers the other comparable opening reply even with the same random order',()=>{
 const start=initialPosition();
 const {position:p}=advance(start,{type:'move',from:at('e',2),to:at('e',3)});
 const counts={[positionKey(start)]:1,[positionKey(p)]:1};
 const options={opening:true,random:()=>.99,maxDepth:1,now:()=>0};
 const first=chooseAction(p,counts,options);
 const second=chooseAction(p,counts,{...options,previousOpening:first});
 assert.deepEqual(second,{type:'move',from:at('g',9),to:at('f',7)});
});
test('computer finds the forced defense to Rokaš',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['w','A','e',5],['w','L','d',6],['w','K','i',1],['b','A','a',9],['b','L','e',8]]) board[at(f,r)]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const a=chooseAction(p,{[positionKey(p)]:1},{maxDepth:1,budgetMs:1000,now:()=>0});
 assert.ok(a); assert.ok(advance(p,a,{}));
});
test('computer challenges a throne rather than allowing immediate defeat for material',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['w','A','a',1],['w','L','i',1],['b','A','e',5],['b','r','i',2]]) board[at(f,r)]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const a=chooseAction(p,{[positionKey(p)]:1},{maxDepth:1,budgetMs:1000,now:()=>0});
 const result=advance(p,a,{});
 assert.equal(result.result,null);
 assert.equal(status(result.position).rokash,true);
});
test('shallow search does not trade a Hetman for a defended Foot Soldier',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['w','A','a',1],['w','G','d',1],['b','A','i',9],['b','r','d',4],['b','L','d',8]]) board[at(f,r)]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const action=chooseAction(p,{[positionKey(p)]:1},{maxDepth:1,now:()=>0});
 const next=advance(p,action,{}).position;
 const hetman=next.board.findIndex(piece=>piece?.side==='w'&&piece.kind==='G');
 assert.ok(!legalActions(next).some(reply=>reply.type==='move'&&reply.to===hetman));
});
test('no legal moves returns null',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['b','A','a',9],['w','A','c',7],['w','G','b',8]]) board[at(f,r)]={side,kind};
 const p={board,turn:'b',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 assert.equal(chooseAction(p,{}, {maxDepth:4,budgetMs:1000,now:()=>0}),null);
});
test('computer prefers a forced throne win to capturing material',()=>{
 const board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['w','A','e',4],['w','L','i',1],['b','A','a',9],['b','r','i',8]]) board[at(f,r)]={side,kind};
 const p={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 const action=chooseAction(p,{[positionKey(p)]:1},{maxDepth:2,budgetMs:1000,now:()=>0});
 assert.deepEqual(action,{type:'move',from:at('e',4),to:at('e',5)});
});

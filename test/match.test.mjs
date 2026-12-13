import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, dispatch, score, timeLeft } from '../docs/match.mjs';
import { positionKey } from '../docs/rules.mjs';
const at=(f,r)=>(r-1)*9+f.charCodeAt(0)-97;
const move=(side,from,to)=>({type:'action',side,action:{type:'move',from:at(from[0],Number(from[1])),to:at(to[0],Number(to[1]))}});
test('untimed turns, invalid actions, and terminal resignation',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:0},100);
 assert.equal(dispatch(m,move('b','a8','a7'),200),false);
 assert.equal(m.position.turn,'w');
 assert.equal(dispatch(m,move('w','e2','e3'),500),true);
 assert.equal(m.position.turn,'b'); assert.equal(m.history.length,1);
 assert.equal(dispatch(m,{type:'resign',side:'b'},600),true);
 assert.deepEqual(m.result,{reason:'resign',winner:'w'});
 assert.equal(dispatch(m,move('w','a2','a3'),700),false);
});
test('clock expiration wins over a move at zero',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:1},1000);
 assert.equal(dispatch(m,move('w','e2','e3'),61000),false);
 assert.deepEqual(m.result,{reason:'timeout',winner:'b'});
 assert.equal(m.position.turn,'w');
});
test('draw offer belongs to opponent and decline leaves play live',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:0},0);
 assert.equal(dispatch(m,{type:'offerDraw',side:'w'},0),true);
 assert.equal(dispatch(m,{type:'acceptDraw',side:'w'},0),false);
 assert.equal(dispatch(m,{type:'declineDraw',side:'b'},0),true);
 assert.equal(m.result,null);
 assert.equal(dispatch(m,{type:'offerDraw',side:'w'},0),true);
 assert.equal(dispatch(m,{type:'acceptDraw',side:'b'},0),true);
 assert.deepEqual(m.result,{reason:'agreement',winner:null});
});
test('invalid actions and draw dialogs do not restart the clock',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:1},1000);
 assert.equal(dispatch(m,move('b','a8','a7'),11000),false);
 assert.equal(dispatch(m,{type:'offerDraw',side:'w'},21000),true);
 assert.equal(dispatch(m,{type:'declineDraw',side:'b'},31000),true);
 assert.equal(dispatch(m,{type:'resign',side:'w'},41000),true);
 assert.equal(m.remaining.w,20000);
});
test('a move expires an open offer',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:0},0);
 assert.equal(dispatch(m,{type:'offerDraw',side:'w'},0),true);
 assert.equal(dispatch(m,move('w','e2','e3'),0),true);
 assert.equal(dispatch(m,{type:'acceptDraw',side:'b'},0),false);
});
test('scores follow result reason and winner',()=>{
 assert.deepEqual(score({reason:'timeout',winner:'b'}),[0,2]);
 assert.deepEqual(score({reason:'resign',winner:'w'}),[2,0]);
 assert.deepEqual(score({reason:'mate',winner:'b'}),[0,1]);
 assert.deepEqual(score({reason:'stalemate',winner:null}),[0.5,0.5]);
 assert.equal(timeLeft(newMatch({mode:'local',humanSide:'w',minutes:0},0),'w',100),null);
});
test('computer accepts a draw only when sufficiently behind',()=>{
 const m=newMatch({mode:'cpu',humanSide:'w',minutes:0},0);
 assert.equal(dispatch(m,{type:'offerDraw',side:'w'},0),true);
 assert.equal(m.result,null);
 m.position.board=m.position.board.map(p=>p?.side==='b' && p.kind==='G' ? null : p);
 assert.equal(dispatch(m,{type:'offerDraw',side:'w'},0),true);
 assert.deepEqual(m.result,{reason:'agreement',winner:null});
});
test('history records the captured piece as part of dispatch',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:0},0);
 for(const [side,from,to] of [['w','e2','e4'],['b','d8','d6'],['w','f2','f3'],['b','d6','d5'],['w','e4','d5']]) assert.equal(dispatch(m,move(side,from,to),0),true);
 assert.deepEqual(m.history.at(-1).capture,{side:'b',kind:'r'});
});
test('undo and redo restore board, turn, history, and repetition counts',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:0},0);
 const start=JSON.stringify(m.position), counts=JSON.stringify(m.occurrences);
 assert.equal(dispatch(m,move('w','e2','e3'),0),true);
 const moved=JSON.stringify(m.position), movedCounts=JSON.stringify(m.occurrences);
 assert.equal(dispatch(m,{type:'undo'},0),true);
 assert.equal(JSON.stringify(m.position),start); assert.equal(JSON.stringify(m.occurrences),counts); assert.equal(m.history.length,0);
 assert.equal(dispatch(m,{type:'redo'},0),true);
 assert.equal(JSON.stringify(m.position),moved); assert.equal(JSON.stringify(m.occurrences),movedCounts); assert.equal(m.history.length,1);
 assert.equal(dispatch(m,{type:'undo'},0),true);
 assert.equal(dispatch(m,move('w','d2','d3'),0),true);
 assert.equal(dispatch(m,{type:'redo'},0),false);
});
test('undo and redo preserve settled clocks without charging closed time',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:1},0);
 assert.equal(dispatch(m,move('w','e2','e3'),10000),true);
 assert.equal(dispatch(m,{type:'undo'},15000),true);
 assert.equal(m.remaining.w,50000); assert.equal(timeLeft(m,'w',15000),50000);
 assert.equal(dispatch(m,{type:'redo'},20000),true);
 assert.equal(m.remaining.w,50000); assert.equal(timeLeft(m,'b',20000),60000);
});
test('a board-ending move can be undone and redone',()=>{
 const m=newMatch({mode:'local',humanSide:'w',minutes:0},0), board=Array(81).fill(null);
 for(const [side,kind,f,r] of [['b','A','a',9],['w','A','c',7],['w','G','b',7]])board[at(f,r)]={side,kind};
 m.position={board,turn:'w',castling:{wK:false,wQ:false,bK:false,bQ:false},pliesWithoutCapture:0};
 m.occurrences={[positionKey(m.position)]:1};
 assert.equal(dispatch(m,move('w','b7','b8'),0),true); assert.equal(m.result.reason,'mate');
 assert.equal(dispatch(m,{type:'undo'},0),true); assert.equal(m.result,null);
 assert.equal(dispatch(m,{type:'redo'},0),true); assert.equal(m.result.reason,'mate');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { outcome } from '../app/outcome.mjs';
const match = (mode, humanSide, winner, reason) => ({mode, humanSide, result:{winner, reason}});
test('result artwork follows the cause and the relevant side in either mode', () => {
 for (const [side, color] of [['w','white'],['b','black']]) {
  const opponent = side === 'w' ? 'b' : 'w';
  const art = (mode, human, winner, reason) => outcome(match(mode,human,winner,reason),'en').art;
  for (const reason of ['mate','resign','timeout']) {
   assert.equal(art('cpu',side,side,reason),`./results/cpu/victory-${color}.svg`);
   assert.equal(art('cpu',side,opponent,reason),`./results/cpu/defeat-${color}.svg`);
   assert.equal(art('local',opponent,side,reason),`./results/local/victory-${color}.svg`);
  }
  for (const mode of ['local','cpu']) {
   for (const human of ['w','b']) {
    assert.equal(art(mode,human,side,'throne'),`./results/shared/throne-${color}.svg`);
    for (const reason of ['stalemate','agreement','repetition','noCapture']) {
     assert.equal(art(mode,human,null,reason),'./results/shared/draw.svg');
    }
   }
  }
 }
});

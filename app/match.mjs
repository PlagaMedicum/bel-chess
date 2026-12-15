import { advance, initialPosition, positionKey } from './rules.mjs';
import { evaluate } from './ai.mjs';

const opposite = side => side === 'w' ? 'b' : 'w';
export function newMatch({ mode, humanSide, minutes, difficulty = 'normal' }) {
  const position = initialPosition();
  return { mode, humanSide, minutes, difficulty, position, occurrences: { [positionKey(position)]: 1 }, history: [], past: [], future: [], result: null, offer: null,
    remaining: { w: minutes * 60000, b: minutes * 60000 }, turnStarted: null };
}
export function clockRunning(match) {
  return match.minutes > 0 && !match.result && match.turnStarted !== null;
}
export function timeLeft(match, side, now) {
  if (!match.minutes) return null;
  return Math.max(0, match.remaining[side] - (side === match.position.turn && clockRunning(match) ? Math.max(0, now - match.turnStarted) : 0));
}
export function score(result) {
  if (!result || !result.winner) return [0.5, 0.5];
  const points = result.reason === 'mate' ? 1 : 2;
  return result.winner === 'w' ? [points, 0] : [0, points];
}
function finish(match, result, now) {
  if (match.minutes) match.remaining[match.position.turn] = timeLeft(match, match.position.turn, now);
  match.result = result; match.offer = null;
  match.history.push({ type:'result', result });
}
export function dispatch(match, command, now) {
  if (match.result && !(command.type === 'undo' && match.history.at(-1)?.type === 'action')) return false;
  const side = match.position.turn;
  const running = clockRunning(match);
  if (running && timeLeft(match, side, now) <= 0) {
    finish(match, { reason:'timeout', winner:opposite(side) }, now);
    return false;
  }
  if (command.type === 'tick') return running;
  if (command.type === 'undo') {
    const step = match.past.pop();
    if (!step) return false;
    const key = positionKey(match.position);
    if (--match.occurrences[key] === 0) delete match.occurrences[key];
    step.after = match.position;
    match.position = step.before; match.remaining = { ...step.remaining };
    match.offer = step.offer; match.result = null; match.history.pop(); match.future.push(step);
    match.turnStarted = match.history.length ? now : null;
    return true;
  }
  if (command.type === 'redo') {
    const step = match.future.pop();
    if (!step) return false;
    match.position = step.after; match.remaining = { ...step.remaining }; match.turnStarted = now;
    match.offer = null; match.result = step.entry.result; match.history.push(step.entry); delete step.after; match.past.push(step);
    const key = positionKey(match.position); match.occurrences[key] = (match.occurrences[key] || 0) + 1;
    return true;
  }
  if (command.type === 'action') {
    if (command.side !== side) return false;
    const result = advance(match.position, command.action, match.occurrences);
    if (!result) return false;
    const piece = match.position.board[command.action.from ?? command.action.at];
    const capture = command.action.type === 'move' ? match.position.board[command.action.to] : null;
    if (match.minutes) match.remaining[side] = timeLeft(match, side, now);
    const before = match.position, offer = match.offer, remaining = { ...match.remaining };
    match.position = result.position; match.turnStarted = now; match.offer = null;
    const key = positionKey(match.position);
    match.occurrences[key] = (match.occurrences[key] || 0) + 1;
    match.result = result.result;
    const entry = { type:'action', side, piece, capture, action:command.action, events:result.events, result:result.result };
    match.history.push(entry); match.past.push({ before, remaining, offer, entry }); match.future.length = 0;
    return true;
  }
  if (command.type === 'offerDraw') {
    if (command.side !== side || match.offer || (match.mode === 'cpu' && command.side !== match.humanSide)) return false;
    if (match.mode === 'cpu') {
      if (evaluate(match.position, opposite(match.humanSide)) <= -300) finish(match, { reason:'agreement', winner:null }, now);
    } else match.offer = side;
    return true;
  }
  if (command.type === 'acceptDraw' || command.type === 'declineDraw') {
    if (!match.offer || command.side !== opposite(match.offer)) return false;
    if (command.type === 'acceptDraw') finish(match, { reason:'agreement', winner:null }, now);
    else match.offer = null;
    return true;
  }
  if (command.type === 'resign' && command.side === side) {
    finish(match, { reason:'resign', winner:opposite(side) }, now);
    return true;
  }
  return false;
}

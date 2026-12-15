import { chooseAction } from './ai.mjs';
self.onmessage = ({ data: { id, position, occurrences, difficulty, remainingMs, opening, previousOpening } }) => {
  const action = chooseAction(position, occurrences, { difficulty, remainingMs, opening, previousOpening });
  self.postMessage({ id, action });
};

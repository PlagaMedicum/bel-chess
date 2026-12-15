import { chooseAction } from './ai.mjs';
self.onmessage = ({ data: { id, position, occurrences, difficulty, remainingMs } }) => {
  const action = chooseAction(position, occurrences, { difficulty, remainingMs });
  self.postMessage({ id, action });
};

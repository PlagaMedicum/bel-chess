import { chooseAction } from './ai.mjs';
self.onmessage = ({ data: { id, position, occurrences } }) => {
  const action = chooseAction(position, occurrences, { maxDepth:4, budgetMs:180 });
  self.postMessage({ id, action });
};

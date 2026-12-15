import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const worker = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
const scope = 'https://example.test/bel-chess/';

function events(caches, root = scope, skipWaiting) {
  const handlers = {};
  runInNewContext(worker, { URL, Request, caches, self: {
    registration: { scope: root }, location: new URL(root), skipWaiting,
    addEventListener(type, handler) { handlers[type] = handler; },
  } });
  return handlers;
}

function lifecycle(handler) {
  return new Promise((resolve, reject) => handler({ waitUntil: p => p.then(resolve, reject) }));
}

test('precache fails rather than storing a redirected asset', async t => {
  let followed = false;
  const server = createServer((request, response) => {
    if (request.url === '/bel-chess/pieces.svg') response.writeHead(302, { Location: '/unexpected.svg' });
    else followed = true;
    response.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const root = `http://127.0.0.1:${server.address().port}/bel-chess/`;
  const handlers = events({ open: async () => ({ addAll(requests) {
    return fetch(requests.find(r => r.url === `${root}pieces.svg`));
  } }) }, root);
  await assert.rejects(lifecycle(handlers.install), TypeError);
  assert.equal(followed, false);
});

test('fetch handles only exact app assets and root navigation, including SVG fragments', async () => {
  const handler = events({ open: async () => ({ match: async key => key }) }).fetch;
  function serve(url, method = 'GET', mode = 'same-origin') {
    let answer;
    handler({ request: { url, method, mode }, respondWith: value => { answer = value; } });
    return answer;
  }
  assert.equal(await serve(scope, 'GET', 'navigate'), `${scope}index.html`);
  assert.equal(await serve(`${scope}pieces.svg#A`), `${scope}pieces.svg`);
  assert.equal(serve(`${scope}pieces.svg?variant=test`), undefined);
  assert.equal(serve(`${scope}index.html`, 'POST'), undefined);
  assert.equal(serve('https://example.test/other/index.html'), undefined);
  assert.equal(serve('https://elsewhere.test/bel-chess/index.html'), undefined);
});

test('a waiting update activates only on request from this app', async () => {
  let activations = 0;
  const handler = events({}, scope, async () => { activations++; }).message;
  for (const [data, source] of [
    ['other-message', { url: scope }],
    ['activate-update', { url: 'https://example.test/other/' }],
    ['activate-update', null],
  ]) handler({ data, source, waitUntil: assert.fail });
  assert.equal(activations, 0);
  await lifecycle(event => handler({ ...event, data: 'activate-update', source: { url: scope } }));
  assert.equal(activations, 1);
});
test('activation removes only obsolete caches owned by this scope', async () => {
  const prefix = `bel-chess:${encodeURIComponent(scope)}:`;
  const deleted = [];
  let current;
  const handlers = events({
    open: async name => { current = name; return { addAll: async () => {} }; },
    keys: async () => [current, `${prefix}obsolete`, 'bel-chess:other-scope:v1', 'unrelated'],
    delete: async name => { deleted.push(name); },
  });
  await lifecycle(handlers.install);
  await lifecycle(handlers.activate);
  assert.deepEqual(deleted, [`${prefix}obsolete`]);
});

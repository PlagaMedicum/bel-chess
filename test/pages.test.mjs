import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const checker = fileURLToPath(new URL('../scripts/check-pages.mjs', import.meta.url));
const app = new URL('../app/', import.meta.url);
const assets = new Map(readdirSync(app, { withFileTypes: true })
  .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
  .map(({ name }) => [name, readFileSync(new URL(name, app))]));

test('Pages check accepts the release and rejects empty, altered, or stale responses', async t => {
  const server = createServer((request, response) => {
    const [, mode, name] = request.url.split('/');
    const bytes = assets.get(name || 'index.html');
    if (!bytes) return response.writeHead(404).end();
    if (mode === 'broken') {
      if (name === 'i18n.mjs') return response.end();
      if (name === 'pieces.svg') {
        const altered = Buffer.from(bytes);
        altered[0] ^= 1;
        return response.end(altered);
      }
      if (!name) return response.end('stale home page');
    }
    response.end(bytes);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  await run(process.execPath, [checker, `${base}/good`]);
  await assert.rejects(run(process.execPath, [checker, `${base}/broken/`]), error => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, /broken\/i18n\.mjs: received 0 bytes/);
    assert.match(error.stderr, /broken\/pieces\.svg: content differs/);
    assert.match(error.stderr, /broken\/: received \d+ bytes/);
    return true;
  });
});

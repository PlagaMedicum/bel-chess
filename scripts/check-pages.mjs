import { readdir, readFile } from 'node:fs/promises';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = new URL('../app/', import.meta.url);
const app = fileURLToPath(source);
const base = new URL(process.argv[2]);
if (!base.pathname.endsWith('/')) base.pathname += '/';

const files = (await readdir(app, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => [...relative(app, entry.parentPath).split(sep).filter(Boolean), entry.name])
  .filter(parts => parts.every(part => !part.startsWith('.')))
  .map(parts => parts.map(encodeURIComponent).join('/'));
const checks = [['', 'index.html'], ...files.map(file => [file, file])];
const outcomes = await Promise.allSettled(checks.map(async ([path, file]) => {
  const url = new URL(path, base);
  try {
    const [expected, response] = await Promise.all([
      readFile(new URL(file, source)),
      fetch(url, { cache: 'no-cache', redirect: 'error', signal: AbortSignal.timeout(10_000) }),
    ]);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const actual = Buffer.from(await response.arrayBuffer());
    if (actual.length !== expected.length) {
      throw new Error(`received ${actual.length} bytes, expected ${expected.length}`);
    }
    if (!actual.equals(expected)) throw new Error('content differs from the release');
  } catch (error) {
    throw new Error(`${url}: ${error.message}`);
  }
}));
const failures = outcomes.filter(result => result.status === 'rejected');
if (failures.length) {
  for (const { reason } of failures) console.error(reason.message);
  process.exitCode = 1;
} else {
  console.log(`Verified ${checks.length} published responses against app/`);
}

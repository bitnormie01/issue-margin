// Runs the whole check offline against Horizon responses saved from the sample
// lesson. The app never loads this copy: every verdict it shows is a fresh read.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readCitations, verdictOf } from '../web/lib/check.js';
import { ReadError, createReader } from '../web/lib/horizon.js';
import { findCitations } from '../web/lib/refs.js';
import { markdownReport } from '../web/lib/report.js';

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const saved = JSON.parse(await fixture('testnet-recorded.json'));
const citations = findCitations(await fixture('sample-lesson.md'));
const replay = async (path) => {
  if (!(path in saved)) throw new ReadError('no saved record');
  return structuredClone(saved[path]);
};
const statuses = (items) => items.map((item) => verdictOf(item).status);

test('the sample lesson gets the expected verdicts', async () => {
  const items = await readCitations(citations, { getJson: replay });
  assert.deepEqual(statuses(items), [
    'supported', 'contradicted', 'supported', 'supported', 'supported',
    'contradicted', 'contradicted', 'contradicted', 'unverified',
  ]);
  const report = markdownReport(items);
  assert.match(report, /4 supported, 4 contradicted, 1 could not be verified/);
  assert.match(report, /## Line 6: CONTRADICTED/);
});

test('a server that is not Testnet, or a failed read, never produces a verdict', async () => {
  for (const getJson of [
    async () => ({ network_passphrase: 'Public Global Stellar Network ; September 2015' }),
    async () => {
      throw new ReadError('down');
    },
  ]) {
    const items = await readCitations(citations, { getJson });
    assert.ok(statuses(items).every((status) => status === 'unverified'));
  }
});

test('a transaction with operations missing from the page is not judged', async () => {
  const items = await readCitations(findCitations(`created ${citations[2].ref.id}`), {
    getJson: async (path) => (path.includes('/operations?') ? { _embedded: { records: [] } } : replay(path)),
  });
  assert.equal(verdictOf(items[0]).status, 'unverified');
});

test('the reader only asks Testnet Horizon and explains failures', async () => {
  const urls = [];
  const get = createReader(async (url) => {
    urls.push(url);
    return { ok: false, status: 404 };
  });
  await assert.rejects(get('/operations/1'), /no record/);
  assert.equal(urls[0], 'https://horizon-testnet.stellar.org/operations/1');
});

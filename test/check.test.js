import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { checkRows } from '../web/lib/check.js';
import { HORIZON_URL, ReadError, createReader } from '../web/lib/horizon.js';
import {
  HOLDER,
  OTHER_ISSUER,
  TX_HASH,
  fakeReader,
  ledgerWith,
  opId,
  operation,
} from './fixtures/synthetic.js';

const row = (key, operationId, caption = 'created') => ({ key, operationId, caption });
const lessonPair = () => [
  operation(1),
  operation(2, { asset_code: 'PTS', asset_issuer: OTHER_ISSUER, from: HOLDER, to: operation(1).from }),
];

test('two look-alike payments in one transaction get different verdicts', async () => {
  const { getJson, calls } = fakeReader(ledgerWith(...lessonPair()));
  const results = await checkRows([row('a', opId(1)), row('b', opId(2))], { getJson });

  assert.equal(results.get('a').status, 'supported');
  assert.equal(results.get('b').status, 'contradicted');
  assert.equal(results.get('b').evidence.kind, 'moved');
  assert.equal(calls.filter((path) => path === `/transactions/${TX_HASH}`).length, 1, 'shared parent read once');
});

test('correcting the caption changes the verdict but not the evidence', async () => {
  const { getJson } = fakeReader(ledgerWith(...lessonPair()));
  const before = await checkRows([row('b', opId(2), 'created')], { getJson });
  const after = await checkRows([row('b', opId(2), 'moved')], { getJson });
  assert.equal(after.get('b').status, 'supported');
  assert.deepEqual(after.get('b').evidence, before.get('b').evidence);
});

test('a server that is not Testnet verifies nothing and is not asked anything else', async () => {
  const records = { ...ledgerWith(operation(1)), '/': { network_passphrase: 'Some other network' } };
  const { getJson, calls } = fakeReader(records);
  const results = await checkRows([row('a', opId(1))], { getJson });
  assert.equal(results.get('a').status, 'unverified');
  assert.equal(results.get('a').evidence, undefined);
  assert.deepEqual(calls, ['/']);
});

test('one unreadable row does not spoil the other', async () => {
  const records = { ...ledgerWith(operation(1)), [`/operations/${opId(2)}`]: new ReadError('Not found.') };
  const { getJson } = fakeReader(records);
  const results = await checkRows([row('a', opId(1)), row('b', opId(2))], { getJson });
  assert.equal(results.get('a').status, 'supported');
  assert.deepEqual(results.get('b'), { status: 'unverified', reason: 'Not found.' });
});

test('invalid input causes no requests at all', async () => {
  const { getJson, calls } = fakeReader({});
  const results = await checkRows([row('a', 'hello'), row('b', '12')], { getJson });
  assert.equal(results.get('a').status, 'unverified');
  assert.equal(results.get('b').status, 'unverified');
  assert.deepEqual(calls, []);
});

test('a malformed parent hash is never put into a request path', async () => {
  const records = ledgerWith(operation(1, { transaction_hash: '../accounts' }));
  const { getJson, calls } = fakeReader(records);
  const results = await checkRows([row('a', opId(1))], { getJson });
  assert.equal(results.get('a').status, 'unverified');
  assert.deepEqual(calls, ['/', `/operations/${opId(1)}`]);
});

test('requests go only to Testnet Horizon, without credentials or redirects', async () => {
  const seen = [];
  const getJson = createReader(async (url, options) => {
    seen.push({ url, options });
    return { ok: true, json: async () => ({}) };
  });
  await getJson('/operations/1');
  assert.equal(seen[0].url, `${HORIZON_URL}/operations/1`);
  assert.equal(HORIZON_URL, 'https://horizon-testnet.stellar.org');
  assert.equal(seen[0].options.credentials, 'omit');
  assert.equal(seen[0].options.redirect, 'error');
  assert.equal(seen[0].options.method, undefined, 'GET only');
});

test('read failures become readable reasons', async () => {
  const reason = (fetchImpl) =>
    createReader(fetchImpl)('/x').then(
      () => assert.fail('expected a failure'),
      (error) => error.message,
    );
  assert.match(await reason(async () => ({ ok: false, status: 404 })), /no record/);
  assert.match(await reason(async () => ({ ok: false, status: 429 })), /rate limiting/);
  assert.match(await reason(async () => ({ ok: false, status: 503 })), /HTTP 503/);
  assert.match(await reason(async () => Promise.reject(new TypeError('offline'))), /Could not reach/);
  const badJson = async () => ({ ok: true, json: async () => JSON.parse('<html>') });
  assert.match(await reason(badJson), /unreadable/);
});

test('recorded Testnet responses give the expected classification', async () => {
  const recorded = JSON.parse(await readFile(new URL('./fixtures/testnet-recorded.json', import.meta.url), 'utf8'));
  const { getJson } = fakeReader(recorded.records);
  for (const sample of recorded.samples) {
    const results = await checkRows([row('a', sample.operationId, sample.caption)], { getJson });
    const result = results.get('a');
    assert.equal(result.evidence?.kind ?? 'unverified', sample.expected, sample.title);
  }
});

test('the bundled sample list is well formed', async () => {
  const samples = JSON.parse(await readFile(new URL('../web/examples.json', import.meta.url), 'utf8'));
  const known = new Set(samples.operations.map((op) => op.operationId));
  assert.equal(samples.lesson.length, 2);
  for (const draft of [...samples.lesson, ...samples.all]) assert.ok(known.has(draft.operationId));
});

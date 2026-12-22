import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ROWS, createWorksheet } from '../web/lib/worksheet.js';

/** A check whose answers arrive only when the test releases them. */
function heldCheck() {
  const calls = [];
  const check = (rows, { signal }) =>
    new Promise((resolve) => {
      calls.push({
        rows,
        signal,
        answer: (status) => resolve(new Map(rows.map((row) => [row.key, { status }]))),
      });
    });
  return { check, calls };
}

const statuses = (sheet) => sheet.rows.map((row) => row.result?.status ?? null);

test('rows left empty are not checked', async () => {
  const { check, calls } = heldCheck();
  const sheet = createWorksheet({ check });
  sheet.add('', 'created');
  await sheet.check();
  assert.equal(calls.length, 0);
});

test('an answer for a draft that was edited meanwhile is dropped', async () => {
  const { check, calls } = heldCheck();
  const sheet = createWorksheet({ check });
  const first = sheet.add('1', 'created');
  sheet.add('2', 'moved');
  const pending = sheet.check();
  sheet.edit(first.key, { caption: 'retired' });
  calls[0].answer('supported');
  await pending;
  assert.deepEqual(statuses(sheet), [null, 'supported']);
});

test('editing a checked row removes its verdict at once', async () => {
  const sheet = createWorksheet({ check: async (rows) => new Map(rows.map((r) => [r.key, { status: 'supported' }])) });
  const row = sheet.add('1', 'created');
  await sheet.check();
  assert.deepEqual(statuses(sheet), ['supported']);
  sheet.edit(row.key, { operationId: '2' });
  assert.deepEqual(statuses(sheet), [null]);
});

test('a newer check wins over a slower older one', async () => {
  const { check, calls } = heldCheck();
  const sheet = createWorksheet({ check });
  sheet.add('1', 'created');
  const older = sheet.check();
  const newer = sheet.check();
  assert.equal(calls[0].signal.aborted, true);
  calls[1].answer('contradicted');
  calls[0].answer('supported');
  await Promise.all([older, newer]);
  assert.deepEqual(statuses(sheet), ['contradicted']);
  assert.equal(sheet.busy, false);
});

test('a failed recheck never leaves the earlier verdict on screen', async () => {
  let attempt = 0;
  const sheet = createWorksheet({
    check: async (rows) => {
      attempt += 1;
      if (attempt > 1) throw new Error('offline');
      return new Map(rows.map((r) => [r.key, { status: 'supported' }]));
    },
  });
  sheet.add('1', 'created');
  await sheet.check();
  await sheet.check();
  assert.deepEqual(statuses(sheet), ['unverified']);
});

test('loading samples replaces the rows and ignores answers still in flight', async () => {
  const { check, calls } = heldCheck();
  const sheet = createWorksheet({ check });
  sheet.add('1', 'created');
  const pending = sheet.check();
  sheet.replace([{ operationId: '2', caption: 'moved' }]);
  calls[0].answer('supported');
  await pending;
  assert.deepEqual(statuses(sheet), [null]);
  assert.equal(sheet.busy, false);
});

test('the worksheet keeps at least one row and at most the limit', () => {
  const sheet = createWorksheet({ check: async () => new Map() });
  const only = sheet.add();
  sheet.remove(only.key);
  assert.equal(sheet.rows.length, 1);
  for (let i = 0; i < MAX_ROWS + 3; i += 1) sheet.add();
  assert.equal(sheet.rows.length, MAX_ROWS);
});

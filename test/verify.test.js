import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindRecords, judge, movementsOf, splitOperationId } from '../web/lib/verify.js';
import { HOLDER, ISSUER, OTHER_ISSUER, SECOND_HOLDER, opId, operation, transaction } from './fixtures/synthetic.js';

const kinds = (op, effects) => movementsOf(op, effects).movements.map((m) => `${m.kind} ${m.code}`);

test('operation IDs beyond the safe-integer range keep every digit', () => {
  assert.deepEqual(splitOperationId('27381906865664001'), {
    ledger: 6375347n,
    transactionIndex: 3n,
    operationIndex: 1n,
    transactionToken: '27381906865664000',
  });
});

test('the sender or receiver is compared with the payment’s own issuer', () => {
  assert.deepEqual(kinds(operation()), ['created DEMO']);
  assert.deepEqual(kinds(operation(1, { from: HOLDER, to: ISSUER })), ['retired DEMO']);
  assert.deepEqual(kinds(operation(1, { from: HOLDER, to: SECOND_HOLDER })), ['moved DEMO']);
  assert.deepEqual(kinds(operation(1, { asset_issuer: OTHER_ISSUER })), ['moved DEMO']);
});

test('clawbacks and claimable balances', () => {
  assert.deepEqual(kinds(operation(1, { type: 'clawback', from: HOLDER })), ['clawedback DEMO']);
  const create = { type: 'create_claimable_balance', asset: `DEMO:${ISSUER}`, source_account: ISSUER };
  assert.deepEqual(kinds(operation(1, create)), ['created DEMO']);
  assert.deepEqual(kinds(operation(1, { ...create, source_account: HOLDER })), ['moved DEMO']);
  const claimed = { type: 'claimable_balance_claimed', asset: `DEMO:${ISSUER}`, account: ISSUER, amount: '1.0000000' };
  assert.deepEqual(kinds(operation(1, { type: 'claim_claimable_balance' }), [claimed]), ['retired DEMO']);
  assert.equal(movementsOf(operation(1, { type: 'claim_claimable_balance' }), []).unjudged[0].opaque, true);
});

test('contract calls follow Horizon’s asset balance changes', () => {
  const change = (type) => ({
    type, from: HOLDER, to: SECOND_HOLDER, amount: '1.0000000',
    asset_type: 'credit_alphanum4', asset_code: 'DEMO', asset_issuer: ISSUER,
  });
  const call = (changes) => operation(1, { type: 'invoke_host_function', asset_balance_changes: changes });
  assert.deepEqual(kinds(call(['mint', 'transfer', 'burn', 'clawback'].map(change))), [
    'created DEMO', 'moved DEMO', 'retired DEMO', 'clawedback DEMO',
  ]);
  assert.equal(movementsOf(call([])).unjudged[0].opaque, true);
});

const pathPayment = (overrides) =>
  operation(1, {
    type: 'path_payment_strict_send',
    source_asset_type: 'credit_alphanum4',
    source_asset_code: 'OTHR',
    source_asset_issuer: OTHER_ISSUER,
    source_amount: '2.0000000',
    from: HOLDER,
    to: SECOND_HOLDER,
    amount: '2.0000000',
    ...overrides,
  });
const sale = (seller, amount) => ({
  type: 'trade', account: seller, sold_asset_code: 'DEMO', sold_asset_issuer: ISSUER, sold_amount: amount,
});

test('path payments are judged per side, including units an issuer’s offer creates', () => {
  assert.deepEqual(kinds(pathPayment(), []), ['moved OTHR', 'moved DEMO']);
  assert.deepEqual(kinds(pathPayment({ from: OTHER_ISSUER, to: ISSUER }), []), ['created OTHR', 'retired DEMO']);
  assert.deepEqual(kinds(pathPayment(), [sale(ISSUER, '2.0000000')]), ['moved OTHR', 'created DEMO']);
  const partial = movementsOf(pathPayment(), [sale(ISSUER, '0.5000000')]);
  assert.equal(partial.movements.length, 1);
  assert.equal(partial.unjudged[0].opaque, true);
});

test('unusable records are declined, not guessed', () => {
  const bad = [
    { asset_type: 'native' }, { amount: '0.0000000' }, { amount: '12.5' }, { from: undefined },
    { asset_issuer: 'GSHORT' }, { to: ISSUER }, { type: 'manage_sell_offer' },
  ];
  for (const overrides of bad) assert.deepEqual(kinds(operation(1, overrides)), [], JSON.stringify(overrides));
});

test('records must belong to each other and have succeeded', () => {
  assert.equal(bindRecords(operation(), transaction()).ok, true);
  const bad = [
    [operation(1, { paging_token: opId(2) }), transaction()],
    [operation(1, { transaction_successful: false }), transaction()],
    [operation(), transaction({ successful: false })],
    [operation(), transaction({ hash: 'cd'.repeat(32) })],
    [operation(), transaction({ ledger: 4 })],
  ];
  for (const [op, tx] of bad) assert.equal(bindRecords(op, tx).ok, false);
});

test('a verdict is “contradicted” only when nothing unseen could make the claim true', () => {
  const record = (overrides) => movementsOf(operation(1, overrides));
  assert.equal(judge('created', record()).status, 'supported');
  assert.equal(judge('moved', record()).status, 'contradicted');
  assert.equal(judge(null, record()).status, 'noclaim');
  assert.equal(judge('retired', record({ type: 'clawback', from: HOLDER })).status, 'supported');
  assert.equal(judge('clawedback', record({ from: HOLDER, to: ISSUER })).status, 'contradicted');

  const two = movementsOf(pathPayment({ from: OTHER_ISSUER }), []);
  assert.equal(judge('created', two).status, 'unverified');
  assert.equal(judge('created', two, ['DEMO']).status, 'contradicted');

  const hidden = { movements: record().movements, unjudged: [{ reason: 'x', opaque: true }] };
  assert.equal(judge('moved', hidden).status, 'unverified');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindRecords, classifyPayment, parseOperationId, splitOperationId } from '../web/lib/verify.js';
import {
  HOLDER,
  ISSUER,
  OTHER_ISSUER,
  SECOND_HOLDER,
  TX_TOKEN,
  opId,
  operation,
  transaction,
} from './fixtures/synthetic.js';

test('operation IDs beyond the safe-integer range keep every digit', () => {
  const parsed = parseOperationId('  27381906865664001 ');
  assert.equal(parsed.id, '27381906865664001');
  assert.ok(BigInt(parsed.id) > BigInt(Number.MAX_SAFE_INTEGER));
  assert.deepEqual(splitOperationId(parsed.id), {
    ledger: 6375347n,
    transactionIndex: 3n,
    operationIndex: 1n,
    transactionToken: '27381906865664000',
  });
});

test('text that is not an operation ID is refused before any request', () => {
  const refused = ['', 'abc', '007', '1.5', '1e9', '-4', '9223372036854775808', 'ab'.repeat(32), TX_TOKEN, '4097'];
  for (const text of refused) assert.equal(parseOperationId(text).ok, false, text);
});

test('the sender or receiver is compared with the payment’s own issuer', () => {
  const kind = (overrides) => classifyPayment(operation(1, overrides)).kind;
  assert.equal(kind({ from: ISSUER, to: HOLDER }), 'created');
  assert.equal(kind({ from: HOLDER, to: ISSUER }), 'retired');
  assert.equal(kind({ from: HOLDER, to: SECOND_HOLDER }), 'moved');
});

test('changing only the issuer changes the answer: same code is not the same asset', () => {
  assert.equal(classifyPayment(operation(1)).kind, 'created');
  assert.equal(classifyPayment(operation(1, { asset_issuer: OTHER_ISSUER })).kind, 'moved');
});

test('anything other than a plain classic payment is declined', () => {
  const declined = {
    'path payment': { type: 'path_payment_strict_send', type_i: 13 },
    'contract call': { type: 'invoke_host_function', type_i: 24 },
    'disagreeing type number': { type_i: 2 },
    XLM: { asset_type: 'native' },
    'liquidity pool share': { asset_type: 'liquidity_pool_shares' },
    'prototype key as asset type': { asset_type: 'toString' },
    'code too long for its type': { asset_code: 'TOOLONG' },
    'muxed sender': { from_muxed: 'M'.repeat(69) },
    'muxed receiver id': { to_muxed_id: '7' },
    'self payment': { to: ISSUER },
    'zero amount': { amount: '0.0000000' },
    'amount without seven decimals': { amount: '12.5' },
    'missing sender': { from: undefined },
    'malformed issuer': { asset_issuer: 'GSHORT' },
  };
  for (const [name, overrides] of Object.entries(declined)) {
    const result = classifyPayment(operation(1, overrides));
    assert.equal(result.ok, false, name);
    assert.equal(result.kind, undefined, name);
  }
});

test('records that match each other are bound', () => {
  const bound = bindRecords(opId(2), operation(2), transaction());
  assert.equal(bound.ok, true);
  assert.equal(bound.ledger, 5_000_000);
});

test('any mismatch between request, operation and transaction is refused', () => {
  const good = () => [opId(1), operation(1), transaction()];
  const broken = {
    'answer for the adjacent operation': [opId(2), operation(1), transaction()],
    'cursor for another operation': [opId(1), operation(1, { paging_token: opId(2) }), transaction()],
    'failed operation': [opId(1), operation(1, { transaction_successful: false }), transaction()],
    'failed transaction': [opId(1), operation(1), transaction({ successful: false })],
    'another transaction': [opId(1), operation(1), transaction({ hash: 'cd'.repeat(32) })],
    'wrong ledger': [opId(1), operation(1), transaction({ ledger: 4_999_999 })],
    'ledger as text': [opId(1), operation(1), transaction({ ledger: '5000000' })],
    'wrong position in the ledger': [opId(1), operation(1), transaction({ paging_token: opId(1) })],
    'different times': [opId(1), operation(1), transaction({ created_at: '2026-12-20T10:00:05Z' })],
    'missing time': [opId(1), operation(1, { created_at: undefined }), transaction({ created_at: undefined })],
    'missing parent hash': [opId(1), operation(1, { transaction_hash: undefined }), transaction()],
  };
  assert.equal(bindRecords(...good()).ok, true);
  for (const [name, args] of Object.entries(broken)) assert.equal(bindRecords(...args).ok, false, name);
});

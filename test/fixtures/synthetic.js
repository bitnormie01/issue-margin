// SYNTHETIC records: invented accounts and IDs for offline tests only. None of
// these exist on any Stellar network.

import { NETWORK_PASSPHRASE, splitOperationId } from '../../web/lib/verify.js';

export const account = (letter) => `G${letter.repeat(55)}`;
export const ISSUER = account('A');
export const OTHER_ISSUER = account('B');
export const HOLDER = account('C');
export const SECOND_HOLDER = account('D');

export const TX_HASH = 'ab'.repeat(32);
export const TX_TOKEN = String((5_000_000n << 32n) | (3n << 12n));
export const opId = (position) => String(BigInt(TX_TOKEN) + BigInt(position));
export const CLOSED_AT = '2026-12-20T10:00:00Z';

export function operation(position = 1, overrides = {}) {
  const id = opId(position);
  return {
    id,
    paging_token: id,
    transaction_successful: true,
    transaction_hash: TX_HASH,
    type: 'payment',
    type_i: 1,
    created_at: CLOSED_AT,
    asset_type: 'credit_alphanum4',
    asset_code: 'DEMO',
    asset_issuer: ISSUER,
    from: ISSUER,
    to: HOLDER,
    amount: '12.5000000',
    ...overrides,
  };
}

export function transaction(overrides = {}) {
  return {
    id: TX_HASH,
    hash: TX_HASH,
    successful: true,
    paging_token: TX_TOKEN,
    ledger: Number(splitOperationId(TX_TOKEN).ledger),
    created_at: CLOSED_AT,
    ...overrides,
  };
}

/** A fake reader over a path → record table that counts every request. */
export function fakeReader(records) {
  const calls = [];
  const getJson = async (path) => {
    calls.push(path);
    if (!(path in records)) throw new Error(`no record for ${path}`);
    const value = records[path];
    if (value instanceof Error) throw value;
    return value;
  };
  return { getJson, calls };
}

export function ledgerWith(...operations) {
  const records = { '/': { network_passphrase: NETWORK_PASSPHRASE }, [`/transactions/${TX_HASH}`]: transaction() };
  for (const item of operations) records[`/operations/${item.id}`] = item;
  return records;
}

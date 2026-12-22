// SYNTHETIC records: invented accounts and IDs for offline tests only. None of
// these exist on any Stellar network.

export const account = (letter) => `G${letter.repeat(55)}`;
export const ISSUER = account('A');
export const OTHER_ISSUER = account('B');
export const HOLDER = account('C');
export const SECOND_HOLDER = account('D');

export const TX_HASH = 'ab'.repeat(32);
export const TX_TOKEN = String((5_000_000n << 32n) | (3n << 12n));
export const opId = (position) => String(BigInt(TX_TOKEN) + BigInt(position));

export function operation(position = 1, overrides = {}) {
  const id = opId(position);
  return {
    id,
    paging_token: id,
    transaction_successful: true,
    transaction_hash: TX_HASH,
    type: 'payment',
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
  return { hash: TX_HASH, successful: true, paging_token: TX_TOKEN, ledger: 5_000_000, ...overrides };
}

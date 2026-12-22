// Pure rules: no network, no DOM. Given the public records for one operation,
// decide whether they can be trusted and what the payment did to the asset.

export const NETWORK_PASSPHRASE = 'Test SDF Network ; September 2015';

export const CAPTIONS = Object.freeze({
  created: 'Created tokens',
  moved: 'Moved existing tokens',
  retired: 'Retired tokens',
});

const MAX_INT64 = 9223372036854775807n;
const ACCOUNT = /^G[A-Z2-7]{55}$/;
const HASH = /^[0-9a-f]{64}$/;
const AMOUNT = /^\d{1,12}\.\d{7}$/;
const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

const fail = (reason) => ({ ok: false, reason });

/**
 * A Horizon operation ID packs the ledger sequence (high 32 bits), the
 * transaction's position (20 bits) and the operation's position (12 bits).
 * It exceeds Number.MAX_SAFE_INTEGER, so it stays a string or a BigInt.
 */
export function splitOperationId(id) {
  const value = BigInt(id);
  return {
    ledger: value >> 32n,
    transactionIndex: (value >> 12n) & 0xfffffn,
    operationIndex: value & 0xfffn,
    transactionToken: ((value >> 12n) << 12n).toString(),
  };
}

/** Validates what the editor typed, before anything is requested. */
export function parseOperationId(text) {
  const id = String(text).trim();
  if (/^[0-9a-f]{64}$/i.test(id)) {
    return fail('That is a transaction hash. Enter the ID of one operation inside the transaction.');
  }
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > MAX_INT64) {
    return fail('An operation ID is a whole number of up to 19 digits.');
  }
  const { ledger, transactionIndex, operationIndex } = splitOperationId(id);
  if (ledger === 0n || transactionIndex === 0n || operationIndex === 0n) {
    return fail('That number is not an operation ID. It may be a ledger or transaction ID.');
  }
  return { ok: true, id };
}

/**
 * Checks that the operation and its parent transaction are the records that
 * were asked for, belong to each other, and succeeded.
 */
export function bindRecords(id, operation, transaction) {
  if (operation?.id !== id || operation.paging_token !== id) {
    return fail('The response did not match the requested operation.');
  }
  const hash = operation.transaction_hash;
  if (typeof hash !== 'string' || !HASH.test(hash)) {
    return fail('The operation record has no valid parent transaction hash.');
  }
  if (operation.transaction_successful !== true) {
    return fail('This operation belongs to a failed transaction, so nothing happened.');
  }
  if (transaction?.hash !== hash || transaction.id !== hash) {
    return fail('The parent transaction response did not match the operation.');
  }
  if (transaction.successful !== true) {
    return fail('The parent transaction is not recorded as successful.');
  }
  const { ledger, transactionToken } = splitOperationId(id);
  if (
    !Number.isSafeInteger(transaction.ledger) ||
    BigInt(transaction.ledger) !== ledger ||
    transaction.paging_token !== transactionToken
  ) {
    return fail('The operation ID does not sit inside the parent transaction’s ledger position.');
  }
  if (!UTC_TIME.test(operation.created_at ?? '') || operation.created_at !== transaction.created_at) {
    return fail('The operation and its transaction disagree about when it happened.');
  }
  return { ok: true, hash, ledger: transaction.ledger, closedAt: operation.created_at };
}

/**
 * Classifies one plain classic payment against the issuer of that payment's own
 * asset. Anything else is declined rather than guessed.
 */
export function classifyPayment(operation) {
  if (operation?.type !== 'payment' || (operation.type_i !== undefined && operation.type_i !== 1)) {
    const type = typeof operation?.type === 'string' ? operation.type : 'unknown';
    return fail(`Only plain payments are judged. This operation is “${type}”.`);
  }
  const muxed = ['from_muxed', 'to_muxed', 'from_muxed_id', 'to_muxed_id', 'source_account_muxed'];
  if (muxed.some((field) => operation[field] != null)) {
    return fail('This payment uses a muxed (sub-account) address, which is not judged.');
  }

  const { asset_type: assetType, asset_code: code, asset_issuer: issuer, from, to, amount } = operation;
  if (assetType === 'native') {
    return fail('This payment moves XLM, which has no issuer account.');
  }
  const codePattern = { credit_alphanum4: /^[A-Za-z0-9]{1,4}$/, credit_alphanum12: /^[A-Za-z0-9]{5,12}$/ };
  if (!Object.hasOwn(codePattern, assetType) || !codePattern[assetType].test(code ?? '')) {
    return fail('The asset in this record is missing or not a classic issued asset.');
  }
  if (![issuer, from, to].every((account) => ACCOUNT.test(account ?? ''))) {
    return fail('The record is missing a valid issuer, sender or receiver account.');
  }
  if (!AMOUNT.test(amount ?? '') || !/[1-9]/.test(amount)) {
    return fail('The record has no valid positive amount.');
  }
  if (from === to) {
    return fail('Sender and receiver are the same account, so nothing changed hands.');
  }

  const kind = from === issuer ? 'created' : to === issuer ? 'retired' : 'moved';
  return { ok: true, kind, code, issuer, from, to, amount };
}

/** One-sentence reason for a verdict, in the editor's words. */
export function explain({ kind, code }) {
  if (kind === 'created') {
    return `The sender is the account that issues ${code}, so this payment brought new units into existence.`;
  }
  if (kind === 'retired') {
    return `The receiver is the account that issues ${code}, so these units stopped existing on the ledger.`;
  }
  return `Neither account issues this ${code}. The units already existed and only changed holder.`;
}

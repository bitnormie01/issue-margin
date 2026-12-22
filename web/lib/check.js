// One click: read fresh records for every filled row and attach a verdict.

import { ReadError } from './horizon.js';
import { NETWORK_PASSPHRASE, bindRecords, classifyPayment, parseOperationId } from './verify.js';

const unverified = (reason) => ({ status: 'unverified', reason });

/**
 * @param {{ key: string, operationId: string, caption: string }[]} rows
 * @param {{ getJson: Function, signal?: AbortSignal, now?: () => Date }} deps
 * @returns {Promise<Map<string, object>>} verdict per row key
 */
export async function checkRows(rows, { getJson, signal, now = () => new Date() }) {
  const results = new Map();
  const readable = [];
  for (const row of rows) {
    const parsed = parseOperationId(row.operationId);
    if (parsed.ok) readable.push({ ...row, operationId: parsed.id });
    else results.set(row.key, unverified(parsed.reason));
  }
  if (readable.length === 0) return results;

  const checkedAt = now().toISOString();
  // Cache lives for this click only, so nothing from an earlier check is reused.
  const reads = new Map();
  const read = (path) => {
    if (!reads.has(path)) reads.set(path, getJson(path, signal));
    return reads.get(path);
  };

  try {
    const root = await read('/');
    if (root?.network_passphrase !== NETWORK_PASSPHRASE) {
      throw new ReadError('The server did not identify itself as Stellar Testnet.');
    }
  } catch (error) {
    for (const row of readable) results.set(row.key, unverified(reasonFor(error)));
    return results;
  }

  await Promise.all(
    readable.map(async (row) => {
      try {
        results.set(row.key, { ...(await verdictFor(row, read)), checkedAt });
      } catch (error) {
        results.set(row.key, unverified(reasonFor(error)));
      }
    }),
  );
  return results;
}

async function verdictFor({ operationId, caption }, read) {
  const operation = await read(`/operations/${operationId}`);
  // The hash goes into a URL, so only a well-formed one is ever followed.
  const hash = operation?.transaction_hash;
  if (!/^[0-9a-f]{64}$/.test(hash ?? '')) {
    return unverified('The operation record has no valid parent transaction hash.');
  }
  const transaction = await read(`/transactions/${hash}`);

  const bound = bindRecords(operationId, operation, transaction);
  if (!bound.ok) return unverified(bound.reason);

  const payment = classifyPayment(operation);
  if (!payment.ok) return unverified(payment.reason);

  return {
    status: payment.kind === caption ? 'supported' : 'contradicted',
    caption,
    evidence: {
      operationId,
      transactionHash: bound.hash,
      ledger: bound.ledger,
      closedAt: bound.closedAt,
      kind: payment.kind,
      code: payment.code,
      issuer: payment.issuer,
      from: payment.from,
      to: payment.to,
      amount: payment.amount,
    },
  };
}

function reasonFor(error) {
  return error instanceof ReadError ? error.message : 'The records could not be checked.';
}

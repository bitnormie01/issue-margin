// Reads fresh records for every citation and reports what each one did.

import { ReadError } from './horizon.js';
import { NETWORK_PASSPHRASE, bindRecords, judge, movementsOf, needsEffects } from './verify.js';

const nothing = (reason) => ({ movements: [], unjudged: [{ reason, opaque: true }] });

/**
 * @param {object[]} citations from findCitations
 * @returns {Promise<object[]>} the citations, each with `record` attached
 */
export async function readCitations(citations, { getJson, signal, now = () => new Date() }) {
  // The cache lives for this call only, so nothing from an earlier check is reused.
  const reads = new Map();
  const read = (path) => {
    if (!reads.has(path)) reads.set(path, getJson(path, signal));
    return reads.get(path);
  };

  let blocked = null;
  try {
    const root = await read('/');
    if (root?.network_passphrase !== NETWORK_PASSPHRASE) {
      throw new ReadError('The server did not identify itself as Stellar Testnet.');
    }
  } catch (error) {
    blocked = reasonFor(error);
  }

  const results = [];
  for (const citation of citations) {
    let record;
    if (citation.ref.type === 'unsupported') record = nothing(citation.ref.reason);
    else if (blocked) record = nothing(blocked);
    else {
      try {
        record = await recordFor(citation.ref, read);
      } catch (error) {
        record = nothing(reasonFor(error));
      }
    }
    results.push({ ...citation, record: { ...record, checkedAt: now().toISOString() } });
  }
  return results;
}

async function recordFor(ref, read) {
  let operations;
  let transaction;
  if (ref.type === 'operation') {
    const operation = await read(`/operations/${ref.id}`);
    if (operation?.id !== ref.id) return nothing('The response did not match the requested operation.');
    // The hash goes into a URL, so only a well-formed one is ever followed.
    if (!/^[0-9a-f]{64}$/.test(operation.transaction_hash ?? '')) {
      return nothing('The operation record has no valid transaction hash.');
    }
    operations = [operation];
    transaction = await read(`/transactions/${operation.transaction_hash}`);
  } else {
    transaction = await read(`/transactions/${ref.id}`);
    if (transaction?.hash !== ref.id) return nothing('The response did not match the requested transaction.');
    if (transaction.successful !== true) return nothing('This transaction failed, so nothing happened.');
    const page = await read(`/transactions/${ref.id}/operations?limit=200`);
    operations = page?._embedded?.records ?? [];
    if (operations.length === 0 || operations.length !== transaction.operation_count) {
      return nothing('Not every operation of this transaction could be read.');
    }
  }

  const movements = [];
  const unjudged = [];
  for (const operation of operations) {
    const bound = bindRecords(operation, transaction);
    if (!bound.ok) return nothing(bound.reason);
    let effects = [];
    if (needsEffects(operation)) {
      const page = await read(`/operations/${operation.id}/effects?limit=200`);
      effects = page?._embedded?.records ?? [];
    }
    const found = movementsOf(operation, effects);
    movements.push(...found.movements);
    unjudged.push(...found.unjudged);
  }
  return { movements, unjudged, hash: transaction.hash, ledger: transaction.ledger, closedAt: transaction.created_at };
}

/** Verdict for one read citation under its current claim. */
export const verdictOf = (item) => judge(item.claim, item.record, item.assets);

function reasonFor(error) {
  return error instanceof ReadError ? error.message : 'The records could not be checked.';
}

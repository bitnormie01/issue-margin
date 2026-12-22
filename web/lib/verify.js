// Pure rules: no network, no DOM. Turns public records for one operation into
// "movements" of issued assets, each compared with that asset's own issuer.

export const NETWORK_PASSPHRASE = 'Test SDF Network ; September 2015';

export const CAPTIONS = Object.freeze({
  created: 'Created tokens',
  moved: 'Moved existing tokens',
  retired: 'Retired tokens',
  clawedback: 'Clawed back tokens',
});

const HASH = /^[0-9a-f]{64}$/;
const ADDRESS = /^[GC][A-Z2-7]{55}$/;
const CODE = /^[A-Za-z0-9]{1,12}$/;
const AMOUNT = /^\d{1,12}\.\d{7}$/;

// Operations that cannot move units of an issued asset. In a whole transaction
// they are ignored; anything else that is not understood blocks a "wrong" verdict.
const INERT = new Set([
  'change_trust', 'set_options', 'set_trust_line_flags', 'allow_trust', 'bump_sequence', 'manage_data',
  'begin_sponsoring_future_reserves', 'end_sponsoring_future_reserves', 'revoke_sponsorship',
  'create_account', 'extend_footprint_ttl', 'restore_footprint',
]);

export const needsEffects = (operation) =>
  /^path_payment_strict_|^claim_claimable_balance$/.test(operation?.type ?? '');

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

/** Checks that an operation and a transaction belong to each other and both succeeded. */
export function bindRecords(operation, transaction) {
  const fail = (reason) => ({ ok: false, reason });
  const id = operation?.id;
  if (!/^[1-9]\d{0,18}$/.test(id ?? '') || operation.paging_token !== id) {
    return fail('The operation record has no valid ID.');
  }
  if (!HASH.test(transaction?.hash ?? '') || operation.transaction_hash !== transaction.hash) {
    return fail('The operation and the transaction do not belong to each other.');
  }
  if (operation.transaction_successful !== true || transaction.successful !== true) {
    return fail('This transaction failed, so nothing happened.');
  }
  const { ledger, transactionToken } = splitOperationId(id);
  if (BigInt(transaction.ledger ?? 0) !== ledger || transaction.paging_token !== transactionToken) {
    return fail('The operation ID does not sit inside the transaction’s ledger position.');
  }
  return { ok: true };
}

const stroops = (amount) => BigInt(amount.replace('.', ''));

function asset(record, prefix = '') {
  if (record[`${prefix}asset_type`] === 'native') return { native: true, code: 'XLM' };
  return { code: record[`${prefix}asset_code`], issuer: record[`${prefix}asset_issuer`] };
}

const fromString = (text) => {
  if (text === 'native') return { native: true, code: 'XLM' };
  const [code, issuer] = String(text).split(':');
  return { code, issuer };
};

const kindBetween = (from, to, issuer) => (from === issuer ? 'created' : to === issuer ? 'retired' : 'moved');

/**
 * @param {object} operation Horizon operation record
 * @param {object[]} [effects] its effect records, for path payments and claims
 * @returns {{ movements: object[], unjudged: { reason: string, opaque: boolean }[] }}
 *   `opaque` means units may have been created or destroyed that we did not see.
 */
export function movementsOf(operation, effects = []) {
  const movements = [];
  const unjudged = [];
  const skip = (reason, opaque = true) => unjudged.push({ reason, opaque });
  const add = (kind, what, amount, from, to) => {
    if (what.native) return skip('XLM has no issuer account, so it is not judged.', false);
    const parties = [from, to].filter((party) => party !== null);
    if (
      !CODE.test(what.code ?? '') ||
      !ADDRESS.test(what.issuer ?? '') ||
      !parties.every((party) => ADDRESS.test(party ?? '') || party === 'claimable balance') ||
      !AMOUNT.test(amount ?? '') ||
      !/[1-9]/.test(amount)
    ) {
      return skip('The record is missing a valid asset, account or amount.');
    }
    if (from === to && from !== null) return skip('Sender and receiver are the same, so nothing changed hands.');
    movements.push({
      operationId: operation.id, type: operation.type, kind,
      code: what.code, issuer: what.issuer, amount, from, to,
    });
  };

  const type = operation?.type;
  if (type === 'payment') {
    const what = asset(operation);
    add(kindBetween(operation.from, operation.to, what.issuer), what, operation.amount, operation.from, operation.to);
  } else if (/^path_payment_strict_/.test(type ?? '')) {
    pathPayment(operation, effects, add, skip);
  } else if (type === 'clawback') {
    add('clawedback', asset(operation), operation.amount, operation.from, null);
  } else if (type === 'create_claimable_balance') {
    const what = fromString(operation.asset);
    const from = operation.source_account;
    add(from === what.issuer ? 'created' : 'moved', what, operation.amount, from, 'claimable balance');
  } else if (type === 'claim_claimable_balance') {
    const claim = effects.find((effect) => effect.type === 'claimable_balance_claimed');
    if (!claim) skip('The claimed amount is not in the record.');
    else {
      const what = fromString(claim.asset);
      add(claim.account === what.issuer ? 'retired' : 'moved', what, claim.amount, 'claimable balance', claim.account);
    }
  } else if (type === 'invoke_host_function') {
    const kinds = { mint: 'created', transfer: 'moved', burn: 'retired', clawback: 'clawedback' };
    const changes = operation.asset_balance_changes ?? [];
    if (changes.length === 0) skip('This contract call records no movement of a classic asset.');
    for (const change of changes) {
      if (!Object.hasOwn(kinds, change.type)) skip('This contract call records an unknown kind of change.');
      else {
        const from = change.type === 'mint' ? null : change.from;
        const to = change.type === 'burn' || change.type === 'clawback' ? null : change.to;
        add(kinds[change.type], asset(change), change.amount, from, to);
      }
    }
  } else if (!INERT.has(type)) {
    skip(`“${type ?? 'unknown'}” operations are not judged.`);
  }
  return { movements, unjudged };
}

// A path payment has a sent side and a delivered side, possibly in different
// assets. An offer owner who issues an asset also creates or retires units, which
// shows up in the trade effects.
function pathPayment(operation, effects, add, skip) {
  const { from, to } = operation;
  const sent = asset(operation, 'source_');
  const received = asset(operation);
  const same = sent.code === received.code && sent.issuer === received.issuer;
  const trades = effects.filter((effect) => effect.type === 'trade' && effect.account !== from);
  if (same && trades.length === 0) {
    return add(kindBetween(from, to, received.issuer), received, operation.amount, from, to);
  }
  if (effects.length >= 200) return skip('This path payment has too many trades to read.');

  const byIssuer = (what, side) =>
    trades
      .filter((t) => !what.native && t.account === what.issuer)
      .filter((t) => t[`${side}_asset_code`] === what.code && t[`${side}_asset_issuer`] === what.issuer)
      .reduce((sum, t) => sum + stroops(t[`${side}_amount`]), 0n);

  const leg = (what, amount, legFrom, legTo, direct, side, otherKind) => {
    if (direct) return add(direct, what, amount, legFrom, legTo);
    const viaIssuer = byIssuer(what, side);
    if (viaIssuer === 0n) return add('moved', what, amount, legFrom, legTo);
    if (viaIssuer === stroops(amount)) return add(otherKind, what, amount, legFrom, legTo);
    return skip(`Only part of the ${what.code} was traded with its issuer, so it is not one kind of movement.`);
  };
  // Sent side: created if the sender issues it; retired if the issuer bought it.
  leg(sent, operation.source_amount, from, to, from === sent.issuer ? 'created' : null, 'bought', 'retired');
  // Delivered side: retired if the receiver issues it; created if the issuer sold it.
  leg(received, operation.amount, from, to, to === received.issuer ? 'retired' : null, 'sold', 'created');
}

const satisfies = (claim, kind) => kind === claim || (claim === 'retired' && kind === 'clawedback');

/**
 * Compares one claim with what the cited operations did.
 * @returns {{ status: 'supported'|'contradicted'|'unverified'|'noclaim', reason: string }}
 */
export function judge(claim, { movements, unjudged }, assetHints = []) {
  const named = movements.filter((m) => assetHints.includes(m.code));
  const relevant = named.length ? named : movements;
  if (relevant.length === 0) {
    return { status: 'unverified', reason: unjudged[0]?.reason ?? 'No issued asset moved here.' };
  }
  if (!claim) return { status: 'noclaim', reason: 'No claim was recognised in the text. Pick one to test it.' };
  const matching = relevant.filter((m) => satisfies(claim, m.kind));
  const opaque = unjudged.some((item) => item.opaque);
  if (matching.length === relevant.length) {
    return { status: 'supported', reason: explain(relevant[0]) };
  }
  if (matching.length === 0 && !opaque) {
    return { status: 'contradicted', reason: explain(relevant[0]) };
  }
  return {
    status: 'unverified',
    reason: opaque
      ? 'Part of what was cited is not judged, so the claim cannot be ruled in or out.'
      : 'The cited record does several different things. Cite one operation ID, or name the asset on the same line.',
  };
}

/** One-sentence reason, in the editor's words. */
export function explain({ kind, code, type }) {
  if (kind === 'clawedback') {
    return `The issuer of ${code} took units back from a holder and destroyed them (a clawback).`;
  }
  const traded = type?.startsWith('path_payment') ? 'On this side of the path payment, ' : '';
  const text = {
    created: `new units of ${code} came into existence: its issuer was the source.`,
    retired: `these units of ${code} stopped existing: they went back to its issuer.`,
    moved: `the ${code} already existed and only changed holder: its issuer was on neither end.`,
  }[kind];
  return traded ? traded + text : text[0].toUpperCase() + text.slice(1);
}

// Finds the Testnet transactions and operations a document cites, and the claim
// written next to each one. Pure text processing.

import { splitOperationId } from './verify.js';

export const MAX_CITATIONS = 30;
const MAX_INT64 = 9223372036854775807n;

// One pattern so that a link is consumed whole and its ID is not matched twice.
const TOKEN = /https?:\/\/[^\s<>()[\]"'`|]+|\b[0-9a-fA-F]{64}\b|\b\d{15,19}\b/g;

const CLAIMS = {
  clawedback: /\bclaw(?:s|ed|ing)?[\s-]?back(?:s)?\b/i,
  created: /\b(?:creat(?:e|es|ed|ing)|mint(?:s|ed|ing)?|issu(?:e|es|ed|ing|ance)|new (?:units|tokens|supply))\b/i,
  retired: /\b(?:retir(?:e|es|ed|ing|ement)|burn(?:s|ed|t|ing)?|redeem(?:s|ed|ing)?|redemption|destroy(?:s|ed|ing)?)\b/i,
  moved: /\b(?:mov(?:e|es|ed|ing)|transfer(?:s|red|ring)?|send(?:s|ing)?|sent|changes? hands)\b/i,
};

/** The single claim a line makes, or null when it makes none or several. */
export function detectClaim(text) {
  const found = Object.keys(CLAIMS).filter((claim) => CLAIMS[claim].test(text));
  return found.length === 1 ? found[0] : null;
}

function operationRef(id) {
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > MAX_INT64) return null;
  const { ledger, transactionIndex, operationIndex } = splitOperationId(id);
  if (ledger === 0n || transactionIndex === 0n || operationIndex === 0n) return null;
  return { type: 'operation', id };
}

const transactionRef = (hash) => ({ type: 'transaction', id: hash.toLowerCase() });

/** Turns one token into a citation target, or null if it is something else. */
export function parseReference(token) {
  if (/^[0-9a-f]{64}$/i.test(token)) return transactionRef(token);
  if (/^\d+$/.test(token)) return operationRef(token);
  let url;
  try {
    url = new URL(token.replace(/[.,;:!?]+$/, ''));
  } catch {
    return null;
  }
  const parts = url.pathname.split('/').filter(Boolean);
  const last = (names) => {
    const at = parts.findIndex((part) => names.includes(part));
    return at === -1 ? null : (parts[at + 1] ?? null);
  };
  const tx = last(['tx', 'transactions']);
  const op = last(['op', 'operation', 'operations']);
  if (!tx && !op) return null;

  const testnet =
    url.hostname === 'horizon-testnet.stellar.org' ||
    parts.includes('testnet') ||
    url.hostname === 'testnet.stellarchain.io';
  if (!testnet) return { type: 'unsupported', id: url.href, reason: 'Not a Testnet link. Only Testnet is read.' };

  if (tx && /^[0-9a-f]{64}$/i.test(tx)) return transactionRef(tx);
  if (op && operationRef(op)) return operationRef(op);
  return { type: 'unsupported', id: url.href, reason: 'Use a link with a transaction hash or an operation ID.' };
}

/**
 * @returns {{ line: number, text: string, ref: object, claim: string|null, assets: string[] }[]}
 */
export function findCitations(document) {
  const lines = String(document).split(/\r?\n/);
  const citations = [];
  let previous = '';
  for (const [index, line] of lines.entries()) {
    const refs = new Map();
    for (const match of line.matchAll(TOKEN)) {
      const ref = parseReference(match[0]);
      if (ref) refs.set(`${ref.type}:${ref.id}`, ref);
    }
    // Prose without link targets, hashes or long numbers.
    let prose = line.replace(/\]\([^)]*\)/g, ']').replace(TOKEN, ' ').replace(/^[\s>*+#-]+|\s+$/g, '');
    if (refs.size) {
      // A bare link on its own line takes the sentence above it.
      if (!/[A-Za-z]{3,}\s+[A-Za-z]{2,}/.test(prose)) prose = `${previous} ${prose}`.trim();
      for (const ref of refs.values()) {
        if (citations.length >= MAX_CITATIONS) return citations;
        citations.push({
          line: index + 1,
          text: prose,
          ref,
          claim: detectClaim(prose),
          assets: prose.match(/\b[A-Z][A-Z0-9]{1,11}\b/g) ?? [],
        });
      }
    }
    if (prose) previous = refs.size ? '' : prose;
  }
  return citations;
}

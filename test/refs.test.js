import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_CITATIONS, detectClaim, findCitations, parseReference } from '../web/lib/refs.js';

const HASH = 'ab'.repeat(32);
const OP = '27381906865664001';

test('hashes, operation IDs and explorer links are recognised', () => {
  const tx = { type: 'transaction', id: HASH };
  const op = { type: 'operation', id: OP };
  assert.deepEqual(parseReference(HASH.toUpperCase()), tx);
  assert.deepEqual(parseReference(OP), op);
  assert.deepEqual(parseReference(`https://stellar.expert/explorer/testnet/tx/${HASH}`), tx);
  assert.deepEqual(parseReference(`https://horizon-testnet.stellar.org/transactions/${HASH}.`), tx);
  assert.deepEqual(parseReference(`https://stellar.expert/explorer/testnet/op/${OP}`), op);
  assert.deepEqual(parseReference(`https://horizon-testnet.stellar.org/operations/${OP}`), op);
  assert.equal(parseReference('https://developers.stellar.org/docs'), null);
  assert.equal(findCitations('supply is 100000000000 units').length, 0);
});

test('a Mainnet link is reported, never read as Testnet', () => {
  assert.equal(parseReference(`https://stellar.expert/explorer/public/tx/${HASH}`).type, 'unsupported');
});

test('a line makes at most one claim', () => {
  assert.equal(detectClaim('The school creates 25 CLASS'), 'created');
  assert.equal(detectClaim('the school claws back 4 CLASS'), 'clawedback');
  assert.equal(detectClaim('She sent it to the issuer'), 'moved');
  assert.equal(detectClaim('Burning 2 PTS'), 'retired');
  assert.equal(detectClaim('The issuer pays a holder'), null);
  assert.equal(detectClaim('This moves or creates tokens'), null);
});

test('citations carry their line, sentence, claim and asset codes', () => {
  const found = findCitations(
    `# Title\nThe school mints 5 CLASS:\n[view](https://stellar.expert/explorer/testnet/tx/${HASH})\n\nMoved ${OP}`,
  );
  assert.equal(found.length, 2);
  assert.deepEqual([found[0].line, found[0].claim, found[0].assets], [3, 'created', ['CLASS']]);
  assert.match(found[0].text, /^The school mints 5 CLASS/);
  assert.deepEqual([found[1].line, found[1].claim], [5, 'moved']);
});

test('a link with its ID in the text is one citation, and the total is capped', () => {
  const line = `[${HASH}](https://horizon-testnet.stellar.org/transactions/${HASH})`;
  assert.equal(findCitations(line).length, 1);
  assert.equal(findCitations(Array(MAX_CITATIONS + 5).fill(HASH).join('\n')).length, MAX_CITATIONS);
});

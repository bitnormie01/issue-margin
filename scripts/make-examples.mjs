// Makes one Testnet example of each kind of payment and writes their IDs to
// web/examples.json. Keys are random, funded by Friendbot, held only in memory
// and discarded when the script exits. Testnet only; nothing here has value.

import { writeFile } from 'node:fs/promises';
import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
} from '@stellar/stellar-sdk';

const server = new Horizon.Server('https://horizon-testnet.stellar.org');

async function fund(keypair) {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${keypair.publicKey()}`);
  if (!response.ok) throw new Error(`Friendbot answered with HTTP ${response.status}. Try again in a minute.`);
}

async function submit(source, operations, signers) {
  const builder = new TransactionBuilder(await server.loadAccount(source.publicKey()), {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  }).addMemo(Memo.text('issue-margin sample'));
  for (const operation of operations) builder.addOperation(operation);
  const transaction = builder.setTimeout(60).build();
  transaction.sign(...signers);
  const { hash } = await server.submitTransaction(transaction);
  const page = await server.operations().forTransaction(hash).order('asc').call();
  console.log(`submitted ${hash}`);
  return { hash, ids: page.records.map((record) => record.id) };
}

const [classIssuer, pointsIssuer, alice, bob] = Array.from({ length: 4 }, () => Keypair.random());
console.log('funding four throwaway accounts with Friendbot...');
await Promise.all([classIssuer, pointsIssuer, alice, bob].map(fund));

const CLASS = new Asset('CLASS', classIssuer.publicKey());
const PTS = new Asset('PTS', pointsIssuer.publicKey());

const pay = (from, to, asset, amount) =>
  Operation.payment({ source: from.publicKey(), destination: to.publicKey(), asset, amount });
const trust = (holder, asset) => Operation.changeTrust({ source: holder.publicKey(), asset });

// Trust lines, plus some points so the holders have something to move.
await submit(
  classIssuer,
  [trust(alice, CLASS), trust(alice, PTS), trust(bob, PTS), trust(classIssuer, PTS), pay(pointsIssuer, alice, PTS, '100')],
  [classIssuer, pointsIssuer, alice, bob],
);

// The lesson pair: two payments in one transaction that look alike. The second
// one pays an issuer, but not the issuer of the asset being paid.
const lesson = await submit(
  classIssuer,
  [pay(classIssuer, alice, CLASS, '25'), pay(alice, classIssuer, PTS, '10')],
  [classIssuer, alice],
);
const moved = await submit(alice, [pay(alice, bob, PTS, '5')], [alice]);
const retired = await submit(bob, [pay(bob, pointsIssuer, PTS, '2')], [bob]);
const xlm = await submit(alice, [pay(alice, bob, Asset.native(), '1')], [alice]);

// `expected` is what the ledger did; `caption` is the draft the worksheet loads.
const operations = [
  ['Issuer pays a holder CLASS', lesson, 0, 'created', 'created'],
  ['Holder pays PTS to the CLASS issuer', lesson, 1, 'moved', 'created'],
  ['Holder pays another holder', moved, 0, 'moved', 'moved'],
  ['Holder returns PTS to its issuer', retired, 0, 'retired', 'retired'],
  ['XLM payment (not judged)', xlm, 0, 'unverified', 'moved'],
].map(([title, transaction, index, expected, caption]) => ({
  title,
  operationId: transaction.ids[index],
  transactionHash: transaction.hash,
  expected,
  caption,
}));

const draft = ({ operationId, caption }) => ({ operationId, caption });
const samples = {
  network: Networks.TESTNET,
  createdAt: new Date().toISOString(),
  lesson: operations.slice(0, 2).map((op) => ({ operationId: op.operationId, caption: 'created' })),
  all: operations.map(draft),
  operations,
};

await writeFile(new URL('../web/examples.json', import.meta.url), `${JSON.stringify(samples, null, 2)}\n`);
console.table(operations.map(({ title, operationId, expected }) => ({ title, operationId, expected })));
console.log('Saved to web/examples.json. Check them with: npm run verify:examples');

// Makes Testnet examples of each kind of movement, then writes web/examples.json
// and web/sample-lesson.md. Keys are random, funded by Friendbot, held only in
// memory and discarded when the script exits. Testnet only.

import { writeFile } from 'node:fs/promises';
import {
  Asset, AuthClawbackEnabledFlag, AuthRevocableFlag, BASE_FEE, Claimant, Contract, Horizon, Keypair, Memo, Networks,
  Operation, TransactionBuilder, nativeToScVal, rpc,
} from '@stellar/stellar-sdk';

const horizon = new Horizon.Server('https://horizon-testnet.stellar.org');
const soroban = new rpc.Server('https://soroban-testnet.stellar.org');

async function fund(keypair) {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${keypair.publicKey()}`);
  if (!response.ok) throw new Error(`Friendbot answered with HTTP ${response.status}. Try again in a minute.`);
}

async function build(source, operations, memo = true) {
  const builder = new TransactionBuilder(await horizon.loadAccount(source.publicKey()), {
    fee: String(Number(BASE_FEE) * 10),
    networkPassphrase: Networks.TESTNET,
  });
  // Contract transactions may not carry a memo.
  if (memo) builder.addMemo(Memo.text('issue-margin sample'));
  for (const operation of operations) builder.addOperation(operation);
  return builder.setTimeout(60).build();
}

async function submit(source, operations, signers = [source]) {
  const transaction = await build(source, operations);
  transaction.sign(...signers);
  const { hash } = await horizon.submitTransaction(transaction);
  return done(hash);
}

async function invoke(source, operation) {
  const transaction = await build(source, [operation], false);
  const prepared = await soroban.prepareTransaction(transaction);
  prepared.sign(source);
  const sent = await soroban.sendTransaction(prepared);
  const result = await soroban.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== 'SUCCESS') throw new Error(`Contract transaction ${sent.hash} ended as ${result.status}`);
  return done(sent.hash);
}

async function done(hash) {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      const page = await horizon.operations().forTransaction(hash).order('asc').call();
      if (page.records.length) {
        console.log(`submitted ${hash}`);
        return { hash, ids: page.records.map((record) => record.id) };
      }
    } catch {
      // Horizon can be a ledger behind RPC.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Horizon never showed ${hash}`);
}

const [classIssuer, pointsIssuer, alice, bob] = Array.from({ length: 4 }, () => Keypair.random());
console.log('funding four throwaway accounts with Friendbot...');
await Promise.all([classIssuer, pointsIssuer, alice, bob].map(fund));

const CLASS = new Asset('CLASS', classIssuer.publicKey());
const PTS = new Asset('PTS', pointsIssuer.publicKey());

const source = (keypair) => keypair.publicKey();
const pay = (from, to, asset, amount) =>
  Operation.payment({ source: source(from), destination: source(to), asset, amount });
const trust = (holder, asset) => Operation.changeTrust({ source: source(holder), asset });

// Clawback has to be switched on before anyone trusts CLASS.
await submit(classIssuer, [Operation.setOptions({ setFlags: AuthRevocableFlag | AuthClawbackEnabledFlag })]);
await submit(
  classIssuer,
  [trust(alice, CLASS), trust(bob, CLASS), trust(alice, PTS), trust(bob, PTS), trust(classIssuer, PTS), pay(pointsIssuer, alice, PTS, '100')],
  [classIssuer, pointsIssuer, alice, bob],
);
const lesson = await submit(classIssuer, [pay(classIssuer, alice, CLASS, '25'), pay(alice, classIssuer, PTS, '10')], [classIssuer, alice]);
const moved = await submit(alice, [pay(alice, bob, PTS, '5')]);
const retired = await submit(bob, [pay(bob, pointsIssuer, PTS, '2')]);
const xlm = await submit(alice, [pay(alice, bob, Asset.native(), '1')]);
const clawed = await submit(classIssuer, [Operation.clawback({ asset: CLASS, from: source(alice), amount: '4' })]);
const claimable = await submit(classIssuer, [
  Operation.createClaimableBalance({ asset: CLASS, amount: '3', claimants: [new Claimant(source(bob))] }),
]);
// Alice offers CLASS for PTS, so a path payment can turn one into the other.
await submit(alice, [Operation.manageSellOffer({ selling: CLASS, buying: PTS, amount: '5', price: '1' })]);
const path = await submit(pointsIssuer, [
  Operation.pathPaymentStrictSend({
    sendAsset: PTS, sendAmount: '2', destination: source(bob), destAsset: CLASS, destMin: '2', path: [],
  }),
]);
await invoke(alice, Operation.createStellarAssetContract({ asset: CLASS }));
const contract = new Contract(CLASS.contractId(Networks.TESTNET));
const viaContract = await invoke(
  alice,
  contract.call(
    'transfer',
    nativeToScVal(source(alice), { type: 'address' }),
    nativeToScVal(source(bob), { type: 'address' }),
    nativeToScVal(10_000_000n, { type: 'i128' }),
  ),
);

// [title, transaction, operation index, movements on the ledger, sample sentence, cite the operation?]
const rows = [
  ['Issuer pays a holder CLASS', lesson, 0, ['created CLASS'], 'The school creates 25 CLASS by paying a student.', 'op'],
  ['Holder pays PTS to the CLASS issuer', lesson, 1, ['moved PTS'], 'Paying 10 PTS to the school creates more PTS.', 'op'],
  ['Holder pays another holder', moved, 0, ['moved PTS'], 'A student transfers 5 PTS to a classmate.', 'tx'],
  ['Holder returns PTS to its issuer', retired, 0, ['retired PTS'], 'Returning 2 PTS to their issuer retires them.', 'tx'],
  ['Issuer claws back CLASS', clawed, 0, ['clawedback CLASS'], 'The school claws back 4 CLASS.', 'tx'],
  ['Issuer creates a claimable balance', claimable, 0, ['created CLASS'], 'The school then sends 3 CLASS as a claimable balance.', 'tx'],
  ['PTS issuer path-pays CLASS', path, 0, ['created PTS', 'moved CLASS'], 'The path payment creates the 2 CLASS it delivers.', 'tx'],
  ['CLASS moved by its asset contract', viaContract, 0, ['moved CLASS'], 'A contract call mints 1 CLASS for the classmate.', 'tx'],
  ['XLM payment (not judged)', xlm, 0, [], 'Finally, 1 XLM is sent for fees.', 'tx'],
];

const operations = rows.map(([title, transaction, index, movements, sentence, cite]) => ({
  title,
  operationId: transaction.ids[index],
  transactionHash: transaction.hash,
  movements,
  sentence,
  cite,
}));

const sample = [
  '# Sample lesson: school points on Stellar Testnet',
  '',
  'Some of these sentences are wrong on purpose.',
  '',
  ...operations.flatMap((op) => [
    `- ${op.sentence} https://stellar.expert/explorer/testnet/${op.cite === 'op' ? `op/${op.operationId}` : `tx/${op.transactionHash}`}`,
  ]),
  '',
].join('\n');

await writeFile(new URL('../web/sample-lesson.md', import.meta.url), sample);
await writeFile(
  new URL('../web/examples.json', import.meta.url),
  `${JSON.stringify({ network: Networks.TESTNET, createdAt: new Date().toISOString(), operations }, null, 2)}\n`,
);
console.table(operations.map(({ title, operationId }) => ({ title, operationId })));
console.log('Saved web/examples.json and web/sample-lesson.md. Check them with: npm run verify:examples');

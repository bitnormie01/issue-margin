// Second opinion on web/examples.json that shares no code with the app. It
// decodes each signed transaction envelope, re-hashes it, and works out from
// the XDR (not from Horizon's operation records) what each payment did. While
// public RPC still holds the transaction (about a week), it also compares with
// the network's own mint / transfer / burn event for that operation.

import { readFile } from 'node:fs/promises';
import { Networks, TransactionBuilder, scValToNative, xdr } from '@stellar/stellar-sdk';

const HORIZON = 'https://horizon-testnet.stellar.org';
const RPC = 'https://soroban-testnet.stellar.org';
const EVENT_NAMES = { created: 'mint', moved: 'transfer', retired: 'burn' };
const samples = JSON.parse(await readFile(new URL('../web/examples.json', import.meta.url), 'utf8'));

/** Event name the network recorded for one operation, or null if not retained. */
async function networkEvent(hash, index) {
  const response = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTransaction', params: { hash } }),
  });
  const { result } = await response.json();
  const first = result?.events?.contractEventsXdr?.[index]?.[0];
  if (!first) return null;
  return String(scValToNative(xdr.ContractEvent.fromXDR(first, 'base64').body.v0.topics[0]));
}

function kindOf(operation, transactionSource) {
  if (operation.type !== 'payment' || operation.asset.isNative()) return 'unverified';
  const from = operation.source ?? transactionSource;
  const issuer = operation.asset.getIssuer();
  if (from === operation.destination) return 'unverified';
  if (from === issuer) return 'created';
  return operation.destination === issuer ? 'retired' : 'moved';
}

let failures = 0;
for (const sample of samples.operations) {
  const response = await fetch(`${HORIZON}/transactions/${sample.transactionHash}`);
  if (!response.ok) {
    console.log(`FAIL ${sample.operationId}: transaction lookup returned HTTP ${response.status}`);
    failures += 1;
    continue;
  }
  const record = await response.json();
  const envelope = TransactionBuilder.fromXDR(record.envelope_xdr, Networks.TESTNET);
  const id = BigInt(sample.operationId);
  const index = Number(id & 0xfffn) - 1;
  const operation = envelope.operations[index];
  const event = EVENT_NAMES[sample.expected] ? await networkEvent(sample.transactionHash, index) : null;

  const checks = {
    'transaction succeeded': record.successful === true,
    'envelope hashes to the listed hash': Buffer.from(envelope.hash()).toString('hex') === sample.transactionHash,
    'operation ID is inside this transaction': ((id >> 12n) << 12n).toString() === record.paging_token,
    'payment kind matches': Boolean(operation) && kindOf(operation, envelope.source) === sample.expected,
    'network event matches': event === null || event === EVENT_NAMES[sample.expected],
  };
  const failed = Object.keys(checks).filter((name) => !checks[name]);
  if (failed.length) failures += 1;
  console.log(
    `${failed.length ? 'FAIL' : 'ok  '} ${sample.operationId}  ${sample.expected.padEnd(10)} ` +
      `${(event ? `event: ${event}` : 'no event check').padEnd(16)} ${sample.title}` +
      (failed.length ? `  [${failed.join('; ')}]` : ''),
  );
}

console.log(failures ? `${failures} sample(s) failed` : `All ${samples.operations.length} samples confirmed from signed XDR.`);
process.exitCode = failures ? 1 : 0;

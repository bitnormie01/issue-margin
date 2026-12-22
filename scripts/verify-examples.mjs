// Second opinion on web/examples.json that shares no code with the app. It
// re-hashes each signed transaction envelope and works out from the XDR (not
// from Horizon's operation records) what each operation did. While public RPC
// still holds a transaction (about a week), it also requires the network's own
// mint / transfer / burn / clawback events to agree.

import { readFile } from 'node:fs/promises';
import { Address, Networks, TransactionBuilder, scValToNative, xdr } from '@stellar/stellar-sdk';

const HORIZON = 'https://horizon-testnet.stellar.org';
const RPC = 'https://soroban-testnet.stellar.org';
const EVENT = { created: 'mint', moved: 'transfer', retired: 'burn', clawedback: 'clawback' };
const samples = JSON.parse(await readFile(new URL('../web/examples.json', import.meta.url), 'utf8'));

/** "name CODE" for each event of one operation, or null if not retained. */
async function networkEvents(hash, index) {
  const response = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTransaction', params: { hash } }),
  });
  const { result } = await response.json();
  const events = result?.events?.contractEventsXdr?.[index];
  if (!events) return null;
  return events.map((event) => {
    const topics = xdr.ContractEvent.fromXDR(event, 'base64').body.v0.topics.map((topic) => scValToNative(topic));
    return `${topics[0]} ${String(topics.at(-1)).split(':')[0]}`;
  });
}

const between = (from, to, asset) => {
  if (asset.isNative()) return [];
  const issuer = asset.getIssuer();
  return [`${from === issuer ? 'created' : to === issuer ? 'retired' : 'moved'} ${asset.getCode()}`];
};

function fromXdr(operation, transactionSource, samplesAssets) {
  const from = operation.source ?? transactionSource;
  switch (operation.type) {
    case 'payment':
      return between(from, operation.destination, operation.asset);
    case 'clawback':
      return [`clawedback ${operation.asset.getCode()}`];
    case 'createClaimableBalance':
      return [`${from === operation.asset.getIssuer() ? 'created' : 'moved'} ${operation.asset.getCode()}`];
    case 'pathPaymentStrictSend':
      // Valid for the sample, where the offer owner issues neither asset.
      return [
        ...between(from, operation.destination, operation.sendAsset).filter((m) => !m.startsWith('retired')),
        ...between(from, operation.destination, operation.destAsset).filter((m) => !m.startsWith('created')),
      ];
    case 'invokeHostFunction': {
      const call = operation.func.invokeContract;
      if (String(call.functionName) !== 'transfer') return [];
      const contract = Address.fromScAddress(call.contractAddress).toString();
      const asset = samplesAssets.find((a) => a.contractId(Networks.TESTNET) === contract);
      const [sender, receiver] = call.args.map((arg) => scValToNative(arg));
      return asset ? between(sender, receiver, asset) : [];
    }
    default:
      return [];
  }
}

const loaded = [];
for (const sample of samples.operations) {
  const response = await fetch(`${HORIZON}/transactions/${sample.transactionHash}`);
  if (!response.ok) {
    loaded.push({ sample, error: `transaction lookup returned HTTP ${response.status}` });
    continue;
  }
  const record = await response.json();
  loaded.push({ sample, record, envelope: TransactionBuilder.fromXDR(record.envelope_xdr, Networks.TESTNET) });
}
const assets = loaded.flatMap((item) => item.envelope?.operations.map((op) => op.asset).filter(Boolean) ?? []);

let failures = 0;
for (const { sample, record, envelope, error } of loaded) {
  if (error) {
    console.log(`FAIL ${sample.operationId}: ${error}`);
    failures += 1;
    continue;
  }
  const id = BigInt(sample.operationId);
  const index = Number(id & 0xfffn) - 1;
  const operation = envelope.operations[index];
  const events = await networkEvents(sample.transactionHash, index);
  const same = (a, b) => [...a].sort().join() === [...b].sort().join();

  const checks = {
    'transaction succeeded': record.successful === true,
    'envelope hashes to the listed hash': Buffer.from(envelope.hash()).toString('hex') === sample.transactionHash,
    'operation ID is inside this transaction': ((id >> 12n) << 12n).toString() === record.paging_token,
    'movements match the XDR': Boolean(operation) && same(fromXdr(operation, envelope.source, assets), sample.movements),
    'network events agree':
      events === null ||
      sample.movements.every((m) => {
        const [kind, code] = m.split(' ');
        return events.includes(`${EVENT[kind]} ${code}`);
      }),
  };
  const failed = Object.keys(checks).filter((name) => !checks[name]);
  if (failed.length) failures += 1;
  console.log(
    `${failed.length ? 'FAIL' : 'ok  '} ${sample.operationId}  ${(sample.movements.join(' + ') || 'none').padEnd(28)} ` +
      `${events ? 'XDR + events' : 'XDR only    '}  ${sample.title}` +
      (failed.length ? `  [${failed.join('; ')}]` : ''),
  );
}

console.log(failures ? `${failures} sample(s) failed` : `All ${samples.operations.length} samples confirmed from signed XDR.`);
process.exitCode = failures ? 1 : 0;

#!/usr/bin/env node
// Checks the Testnet citations in documents. Exit 1 if any claim is
// contradicted (and with --strict, if any could not be verified).

import { readFile } from 'node:fs/promises';
import { readCitations, verdictOf } from './web/lib/check.js';
import { createReader } from './web/lib/horizon.js';
import { findCitations } from './web/lib/refs.js';
import { LABELS, describeMovement, summary, tally } from './web/lib/report.js';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const files = args.filter((arg) => arg !== '--strict');

if (files.length === 0) {
  console.error('Usage: node cli.js [--strict] <document> [more documents]');
  process.exit(2);
}

const getJson = createReader();
let failed = false;
for (const file of files) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    console.error(`Cannot read ${file}`);
    process.exit(2);
  }
  const items = await readCitations(findCitations(text), { getJson, signal: AbortSignal.timeout(60_000) });
  for (const item of items) {
    const { status, reason } = verdictOf(item);
    console.log(`${file}:${item.line}  ${LABELS[status]}  ${item.record.movements.map(describeMovement).join('; ')}`);
    if (status !== 'supported') console.log(`    ${reason}`);
  }
  const count = tally(items);
  console.log(`${file}: ${items.length ? summary(count) : 'no Testnet citations found'}`);
  if (count.contradicted || (strict && count.unverified)) failed = true;
}
process.exitCode = failed ? 1 : 0;

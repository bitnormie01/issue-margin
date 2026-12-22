// Plain-text report of a check, shared by the page and the command line.

import { verdictOf } from './check.js';
import { CAPTIONS } from './verify.js';

export const LABELS = Object.freeze({
  supported: 'SUPPORTED',
  contradicted: 'CONTRADICTED',
  unverified: 'COULD NOT VERIFY',
  noclaim: 'NO CLAIM FOUND',
});

export const describeMovement = (m) => `${CAPTIONS[m.kind]}: ${m.amount} ${m.code}`;

export function tally(items) {
  const count = { supported: 0, contradicted: 0, unverified: 0, noclaim: 0 };
  for (const item of items) count[verdictOf(item).status] += 1;
  return count;
}

export const summary = (count) =>
  `${count.supported} supported, ${count.contradicted} contradicted, ` +
  `${count.unverified} could not be verified, ${count.noclaim} without a claim`;

export function markdownReport(items) {
  const lines = ['# Issue Margin report (Stellar Testnet)', '', summary(tally(items)), ''];
  for (const item of items) {
    const { status, reason } = verdictOf(item);
    lines.push(`## Line ${item.line}: ${LABELS[status]}`, '');
    if (item.text) lines.push(`> ${item.text}`, '');
    lines.push(`- Cited: ${item.ref.type} \`${item.ref.id}\``);
    lines.push(`- Claim: ${item.claim ? CAPTIONS[item.claim] : 'none'}`);
    for (const m of item.record.movements) lines.push(`- Record: ${describeMovement(m)}`);
    lines.push(`- Why: ${reason}`, `- Checked: ${item.record.checkedAt}`, '');
  }
  return lines.join('\n');
}

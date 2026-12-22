// Draws the page. Everything from the document or the network is inserted as text.

import { readCitations, verdictOf } from './lib/check.js';
import { HORIZON_URL, createReader } from './lib/horizon.js';
import { MAX_CITATIONS, findCitations } from './lib/refs.js';
import { describeMovement, markdownReport, summary, tally } from './lib/report.js';
import { CAPTIONS } from './lib/verify.js';

const BADGES = {
  supported: '✓ Claim supported',
  contradicted: '✕ Claim contradicted',
  unverified: '? Could not verify',
  noclaim: '– No claim found',
};

const $ = (selector) => document.querySelector(selector);
const getJson = createReader();
let items = [];
let generation = 0;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

const account = (label, address, issuer) =>
  address === null
    ? []
    : [
        el('dt', {}, label),
        el(
          'dd',
          {},
          el('code', {}, address),
          el('span', { class: address === issuer ? 'match is' : 'match' }, address === issuer ? 'is the issuer' : 'not the issuer'),
        ),
      ];

function movementNode(m) {
  return el(
    'div',
    { class: 'movement' },
    el('p', { class: 'headline' }, 'The record shows: ', el('strong', {}, describeMovement(m))),
    el(
      'dl',
      {},
      el('dt', {}, `${m.code} issuer`),
      el('dd', {}, el('code', {}, m.issuer)),
      ...account('From', m.from, m.issuer),
      ...account('To', m.to, m.issuer),
      el('dt', {}, 'Operation'),
      el('dd', {}, link(`${HORIZON_URL}/operations/${m.operationId}`, m.operationId), ` · ${m.type}`),
    ),
  );
}

function card(item) {
  const node = el('li', { class: 'row' });
  const select = el('select', {}, el('option', { value: '' }, 'No claim'));
  for (const [value, label] of Object.entries(CAPTIONS)) select.append(el('option', { value }, label));
  select.value = item.claim ?? '';
  const badge = el('p', { class: 'badge' });
  const why = el('p', { class: 'why' });
  const judgeAgain = () => {
    const { status, reason } = verdictOf(item);
    node.dataset.status = status;
    badge.textContent = BADGES[status];
    why.textContent = reason;
  };
  select.addEventListener('change', () => {
    item.claim = select.value || null;
    judgeAgain();
    showSummary();
  });

  const { record } = item;
  const source = record.hash
    ? el(
        'p',
        { class: 'note' },
        `Ledger ${record.ledger}, closed ${record.closedAt} · `,
        link(`https://stellar.expert/explorer/testnet/tx/${record.hash}`, 'stellar.expert'),
        ' · ',
        link(`${HORIZON_URL}/transactions/${record.hash}`, 'Horizon record'),
      )
    : '';
  node.append(
    el('p', { class: 'cite' }, el('strong', {}, `Line ${item.line}`), ` ${item.text || item.ref.id}`),
    el('div', { class: 'draft' }, badge, el('label', {}, 'Claim read from your text ', select)),
    why,
    ...record.movements.map(movementNode),
    ...(record.movements.length && record.unjudged.length
      ? [el('p', { class: 'note' }, `Not judged: ${[...new Set(record.unjudged.map((u) => u.reason))].join(' ')}`)]
      : []),
    source,
  );
  judgeAgain();
  return node;
}

function showSummary() {
  $('#status').textContent = `${summary(tally(items))}.`;
}

function clearResults(message = '') {
  generation += 1;
  items = [];
  $('#rows').replaceChildren();
  $('#export').hidden = true;
  $('#check').disabled = false;
  $('#status').textContent = message;
}

async function check() {
  const citations = findCitations($('#document').value);
  clearResults();
  if (citations.length === 0) {
    $('#status').textContent = 'No transaction hash, operation ID or explorer link found. Try the sample lesson.';
    return;
  }
  const mine = generation;
  $('#check').disabled = true;
  $('#status').textContent = `Reading ${citations.length} citation(s) from Testnet…`;
  const read = await readCitations(citations, { getJson, signal: AbortSignal.timeout(30_000) });
  if (mine !== generation) return;
  items = read;
  $('#check').disabled = false;
  $('#rows').replaceChildren(...items.map(card));
  $('#export').hidden = false;
  showSummary();
  if (citations.length === MAX_CITATIONS) $('#status').textContent += ` Only the first ${MAX_CITATIONS} citations are read.`;
}

$('#checker').addEventListener('submit', (event) => {
  event.preventDefault();
  check();
});
// A verdict is only shown next to the text it was computed for.
$('#document').addEventListener('input', () => clearResults());
$('#sample').addEventListener('click', async () => {
  try {
    const response = await fetch('sample-lesson.md', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    $('#document').value = await response.text();
  } catch {
    clearResults('The sample could not be loaded.');
    return;
  }
  check();
});
$('#file').addEventListener('change', async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  if (file.size > 500_000) return clearResults('That file is over 500 KB.');
  $('#document').value = await file.text();
  event.target.value = '';
  check();
});
$('#export').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([markdownReport(items)], { type: 'text/markdown' }));
  el('a', { href: url, download: 'issue-margin-report.md' }).click();
  URL.revokeObjectURL(url);
});

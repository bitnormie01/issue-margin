// Draws the worksheet. Everything from the network is inserted as text.

import { checkRows } from './lib/check.js';
import { HORIZON_URL, createReader } from './lib/horizon.js';
import { CAPTIONS, explain } from './lib/verify.js';
import { MAX_ROWS, createWorksheet } from './lib/worksheet.js';

const BADGES = {
  supported: '✓ Caption supported',
  contradicted: '✕ Caption contradicted',
  unverified: '? Could not verify',
};

const $ = (selector) => document.querySelector(selector);
const list = $('#rows');
const nodes = new Map();

const getJson = createReader();
const sheet = createWorksheet({
  check: (rows, { signal }) => checkRows(rows, { getJson, signal }),
  onChange: render,
});

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === 'class') node.className = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

function createRowNode(row) {
  const input = el('input', {
    id: `${row.key}-id`,
    type: 'text',
    inputmode: 'numeric',
    spellcheck: 'false',
    placeholder: 'e.g. 27381906865664002',
  });
  input.value = row.operationId;
  input.addEventListener('input', () => sheet.edit(row.key, { operationId: input.value }));

  const select = el('select', { id: `${row.key}-caption` });
  for (const [value, label] of Object.entries(CAPTIONS)) select.append(el('option', { value }, label));
  select.value = row.caption;
  select.addEventListener('change', () => sheet.edit(row.key, { caption: select.value }));

  const remove = el('button', { type: 'button', class: 'remove' }, 'Remove');
  remove.addEventListener('click', () => sheet.remove(row.key));

  const output = el('div', { class: 'result' });
  const node = el(
    'li',
    { class: 'row' },
    el(
      'div',
      { class: 'draft' },
      el('label', { for: input.id }, el('span', {}, 'Operation ID'), input),
      el('label', { for: select.id }, el('span', {}, 'Your caption'), select),
      remove,
    ),
    output,
  );
  return { node, output, remove, shown: undefined };
}

const account = (address, issuer) =>
  el(
    'dd',
    {},
    el('code', {}, address),
    el('span', { class: address === issuer ? 'match is' : 'match' }, address === issuer ? 'is the issuer' : 'not the issuer'),
  );

const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

function verdictNodes(result) {
  const badge = el('p', { class: 'badge' }, BADGES[result.status]);
  if (result.status === 'unverified') {
    return [badge, el('p', { class: 'why' }, result.reason), el('p', { class: 'note' }, 'Your caption was not judged.')];
  }

  const e = result.evidence;
  const headline = el(
    'p',
    { class: 'headline' },
    'The record shows: ',
    el('strong', {}, CAPTIONS[e.kind]),
    result.status === 'contradicted' ? `, not “${CAPTIONS[result.caption].toLowerCase()}”.` : '.',
  );
  const term = (name, ...values) => [el('dt', {}, name), ...values];
  const facts = el(
    'dl',
    {},
    ...term('Amount', el('dd', {}, `${e.amount} ${e.code}`)),
    ...term(`${e.code} issuer`, el('dd', {}, el('code', {}, e.issuer))),
    ...term('Sender', account(e.from, e.issuer)),
    ...term('Receiver', account(e.to, e.issuer)),
    ...term(
      'Operation',
      el('dd', {}, link(`${HORIZON_URL}/operations/${e.operationId}`, e.operationId), ' · Testnet'),
    ),
    ...term(
      'Transaction',
      el(
        'dd',
        {},
        el('code', {}, e.transactionHash),
        el(
          'span',
          { class: 'links' },
          link(`${HORIZON_URL}/transactions/${e.transactionHash}`, 'Horizon record'),
          link(`https://stellar.expert/explorer/testnet/tx/${e.transactionHash}`, 'stellar.expert'),
        ),
      ),
    ),
    ...term('Ledger', el('dd', {}, `${e.ledger}, closed ${e.closedAt}`)),
    ...term('Checked', el('dd', {}, result.checkedAt)),
  );
  return [badge, headline, el('p', { class: 'why' }, explain(e)), facts];
}

function render() {
  const keys = new Set(sheet.rows.map((row) => row.key));
  for (const [key, entry] of nodes) {
    if (!keys.has(key)) {
      entry.node.remove();
      nodes.delete(key);
    }
  }
  for (const row of sheet.rows) {
    let entry = nodes.get(row.key);
    if (!entry) {
      entry = createRowNode(row);
      nodes.set(row.key, entry);
      list.append(entry.node);
    }
    entry.remove.disabled = sheet.rows.length === 1;
    const state = row.pending ? 'checking' : row.result;
    if (entry.shown === state) continue;
    entry.shown = state;
    entry.node.dataset.status = row.pending ? 'checking' : (row.result?.status ?? 'draft');
    if (row.pending) entry.output.replaceChildren(el('p', { class: 'note' }, 'Reading Testnet…'));
    else entry.output.replaceChildren(...(row.result ? verdictNodes(row.result) : []));
  }
  $('#add').disabled = sheet.rows.length >= MAX_ROWS;
  $('#check').disabled = sheet.busy;
  $('#status').textContent = summary();
}

function summary() {
  if (sheet.busy) return 'Reading fresh records from Testnet…';
  const count = { supported: 0, contradicted: 0, unverified: 0 };
  for (const row of sheet.rows) if (row.result) count[row.result.status] += 1;
  if (count.supported + count.contradicted + count.unverified === 0) return '';
  return `${count.supported} supported · ${count.contradicted} contradicted · ${count.unverified} could not be verified`;
}

async function loadSamples(set) {
  try {
    const response = await fetch('examples.json', { cache: 'no-store' });
    const samples = await response.json();
    sheet.replace(samples[set]);
  } catch {
    $('#status').textContent = 'The sample list could not be loaded.';
  }
}

$('#worksheet').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!sheet.busy) sheet.check();
  if (sheet.rows.every((row) => row.operationId.trim() === '')) {
    $('#status').textContent = 'Enter an operation ID, or load a sample.';
  }
});
$('#add').addEventListener('click', () => sheet.add());
$('#sample-lesson').addEventListener('click', () => loadSamples('lesson'));
$('#sample-all').addEventListener('click', () => loadSamples('all'));

sheet.add();
sheet.add();

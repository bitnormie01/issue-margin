// Worksheet state. A verdict is only ever shown next to the exact draft it was
// computed for: editing a row clears it, and late answers are dropped.

export const MAX_ROWS = 8;
export const CHECK_TIMEOUT_MS = 10_000;

export function createWorksheet({ check, onChange = () => {}, timeoutMs = CHECK_TIMEOUT_MS }) {
  let nextKey = 1;
  let generation = 0;
  let controller = null;
  let busy = false;
  const rows = [];

  const blankRow = (operationId = '', caption = 'created') => ({
    key: `row-${nextKey++}`,
    operationId,
    caption,
    revision: 0,
    pending: false,
    result: null,
  });
  const find = (key) => rows.find((row) => row.key === key);
  const emit = () => onChange(api);

  function invalidate(row) {
    row.revision += 1;
    row.pending = false;
    row.result = null;
  }

  const api = {
    get rows() {
      return rows;
    },
    get busy() {
      return busy;
    },
    add(operationId, caption) {
      if (rows.length >= MAX_ROWS) return null;
      const row = blankRow(operationId, caption);
      rows.push(row);
      emit();
      return row;
    },
    remove(key) {
      const index = rows.findIndex((row) => row.key === key);
      if (index === -1 || rows.length === 1) return;
      rows.splice(index, 1);
      emit();
    },
    edit(key, patch) {
      const row = find(key);
      if (!row) return;
      if (patch.operationId !== undefined) row.operationId = patch.operationId;
      if (patch.caption !== undefined) row.caption = patch.caption;
      invalidate(row);
      emit();
    },
    replace(drafts) {
      controller?.abort();
      generation += 1;
      busy = false;
      rows.splice(0, rows.length, ...drafts.slice(0, MAX_ROWS).map((d) => blankRow(d.operationId, d.caption)));
      emit();
    },
    async check() {
      controller?.abort();
      controller = new AbortController();
      const mine = ++generation;

      const snapshot = [];
      for (const row of rows) {
        invalidate(row);
        if (row.operationId.trim() === '') continue;
        row.pending = true;
        snapshot.push({ key: row.key, operationId: row.operationId, caption: row.caption, revision: row.revision });
      }
      busy = snapshot.length > 0;
      emit();
      if (!busy) return;

      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]);
      let results;
      try {
        results = await check(snapshot, { signal });
      } catch {
        results = new Map();
      }
      if (mine !== generation) return;

      for (const sent of snapshot) {
        const row = find(sent.key);
        if (!row || row.revision !== sent.revision) continue;
        row.pending = false;
        row.result = results.get(sent.key) ?? { status: 'unverified', reason: 'The records could not be checked.' };
      }
      busy = false;
      emit();
    },
  };
  return api;
}

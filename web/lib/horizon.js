// The only place that talks to the network: read-only GETs to one fixed host.

export const HORIZON_URL = 'https://horizon-testnet.stellar.org';

export class ReadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ReadError';
  }
}

const STATUS_REASONS = {
  404: 'Testnet has no record at this ID. Check the number, the network, or whether Testnet was reset.',
  410: 'This ID is older than the history Testnet Horizon keeps.',
  429: 'Testnet Horizon is rate limiting requests. Wait a moment and check again.',
};

/** @returns {(path: string, signal?: AbortSignal) => Promise<any>} */
export function createReader(fetchImpl = globalThis.fetch.bind(globalThis)) {
  return async function getJson(path, signal) {
    let response;
    try {
      response = await fetchImpl(`${HORIZON_URL}${path}`, {
        signal,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new ReadError(signal?.aborted ? 'The check timed out.' : 'Could not reach Testnet Horizon.');
    }
    if (!response.ok) {
      throw new ReadError(STATUS_REASONS[response.status] ?? `Testnet Horizon answered with HTTP ${response.status}.`);
    }
    try {
      return await response.json();
    } catch {
      throw new ReadError(signal?.aborted ? 'The check timed out.' : 'Testnet Horizon sent an unreadable response.');
    }
  };
}

import { fetch, Agent } from 'undici';

export interface FetchJsonOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  tlsInsecure?: boolean;
}

export async function fetchJson(urlString: string, options: FetchJsonOptions = {}): Promise<unknown> {
  const { headers = {}, timeoutMs = 20000, tlsInsecure = false } = options;
  const dispatcher = tlsInsecure
    ? new Agent({ connect: { rejectUnauthorized: false } })
    : undefined;

  const res = await fetch(urlString, {
    method: 'GET',
    headers: { Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    dispatcher,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${String(text).slice(0, 240)}`);
  }

  return res.json();
}

import type { Logger } from 'pino';
import type { CollectorJobConfig } from '../../jobs/job-types.js';
import { fetchJson } from '../homewizard/fetch-json.js';
import { mapSolaredgeSiteResponseToTelemetry } from './map-overview.js';
import { SPEC_SLUG_SOLAREDGE, telemetryTopic } from '../../mqtt/spec-topics.js';
import type { MqttPublisher } from '../../mqtt/mqtt-publisher.js';

const DEFAULT_BASE = 'http://localhost:3045';
/** SolarEdge account/site daily API limits are low; do not poll faster than 5 minutes by default. */
const MIN_POLL_MS_SOLAREDGE = 300_000;

function formatSolaredgeDateTimeUtc(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

function buildPowerUrl({
  baseUrl,
  remoteSiteId,
  apiKey,
  end,
  start,
}: {
  baseUrl: string;
  remoteSiteId: string;
  apiKey: string;
  end: Date;
  start: Date;
}) {
  const base = (baseUrl || DEFAULT_BASE).replace(/\/$/, '');
  const id = String(remoteSiteId).trim();
  const key = String(apiKey).trim();
  const u = new URL(`${base}/site/${encodeURIComponent(id)}/power`);
  u.searchParams.set('startTime', formatSolaredgeDateTimeUtc(start));
  u.searchParams.set('endTime', formatSolaredgeDateTimeUtc(end));
  u.searchParams.set('api_key', key);
  return u.toString();
}

export function effectivePollMsSolaredge(job: CollectorJobConfig): number {
  const raw = job.pollIntervalMs;
  const ms = Number.isFinite(raw) && raw >= MIN_POLL_MS_SOLAREDGE ? raw : MIN_POLL_MS_SOLAREDGE;
  return ms;
}

export async function runSolaredgeJobOnce({
  job,
  publisher,
  logger,
}: {
  job: CollectorJobConfig;
  publisher: MqttPublisher;
  logger: Logger;
}): Promise<void> {
  const remoteSiteId = String(job.remoteSiteId || '').trim();
  if (!remoteSiteId) {
    logger.warn({ msg: 'solaredge_site job missing remoteSiteId', jobId: job.id });
    return;
  }

  const end = new Date();
  const start = new Date(end.getTime() - 25 * 60 * 60 * 1000);
  const url = buildPowerUrl({
    baseUrl: job.baseUrl,
    remoteSiteId,
    apiKey: (job.apiKey || '').trim() || (job.bearerToken || '').trim(),
    end,
    start,
  });

  const body = (await fetchJson(url, { timeoutMs: 20000, tlsInsecure: Boolean(job.tlsInsecure) })) as Record<
    string,
    unknown
  >;
  const payload = mapSolaredgeSiteResponseToTelemetry(body && typeof body === 'object' ? body : {});
  const topic = telemetryTopic(SPEC_SLUG_SOLAREDGE, job.instanceId);
  publisher.publishJson(topic, { ...payload } as Record<string, unknown>, 1);
}

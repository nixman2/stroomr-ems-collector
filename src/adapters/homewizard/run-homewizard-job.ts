import type { Logger } from 'pino';
import type { CollectorJobConfig } from '../../jobs/job-types.js';
import { fetchJson } from './fetch-json.js';
import { mapHomewizardMeasurementToMqttPayload } from './map-measurement.js';
import { mapHomewizardP1BatteriesToMqttPayload } from './map-batteries.js';
import { mapHomewizardPlugInBatteryMeasurementToMqttPayload } from './map-plug-in-battery.js';
import {
  SPEC_SLUG_HOMEWIZARD_P1,
  SPEC_SLUG_HOMEWIZARD_P1_BATTERIES,
  SPEC_SLUG_HOMEWIZARD_PLUG_IN_BATTERY,
  telemetryTopic,
} from '../../mqtt/spec-topics.js';
import type { MqttPublisher } from '../../mqtt/mqtt-publisher.js';

const MIN_POLL_MS = 5000;

function clampPollMs(ms: number): number {
  if (!Number.isFinite(ms) || ms < MIN_POLL_MS) return 30000;
  return ms;
}

function buildHwAuthHeaders(job: CollectorJobConfig): Record<string, string> {
  const headers: Record<string, string> = { 'X-Api-Version': '2' };
  const username = job.username?.trim();
  const password = job.password?.trim();
  if (username && password) {
    const basic = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
    headers.Authorization = `Basic ${basic}`;
    return headers;
  }
  const token = ((job.bearerToken || '').trim() || (job.apiKey || '').trim()).trim();
  headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function runHomewizardJobOnce({
  job,
  publisher,
  logger,
}: {
  job: CollectorJobConfig;
  publisher: MqttPublisher;
  logger: Logger;
}): Promise<void> {
  const base = job.baseUrl.replace(/\/$/, '');
  const headers = buildHwAuthHeaders(job);
  const tlsInsecure = Boolean(job.tlsInsecure);

  if (job.type === 'homewizard_p1') {
    const url = `${base}/api/measurement`;
    const body = (await fetchJson(url, { headers, timeoutMs: 15000, tlsInsecure })) as Record<
      string,
      unknown
    >;
    const payload = mapHomewizardMeasurementToMqttPayload(body && typeof body === 'object' ? body : {});
    const topic = telemetryTopic(SPEC_SLUG_HOMEWIZARD_P1, job.instanceId);
    publisher.publishJson(topic, payload, 1);
    return;
  }

  if (job.type === 'homewizard_p1_batteries') {
    const pathRaw = (job.batteriesPath || '/api/batteries').trim() || '/api/batteries';
    const pathNorm = pathRaw.startsWith('/') ? pathRaw : `/${pathRaw}`;
    const url = `${base}${pathNorm}`;
    const body = (await fetchJson(url, { headers, timeoutMs: 15000, tlsInsecure })) as Record<
      string,
      unknown
    >;
    const payload = mapHomewizardP1BatteriesToMqttPayload(body && typeof body === 'object' ? body : {});
    const topic = telemetryTopic(SPEC_SLUG_HOMEWIZARD_P1_BATTERIES, job.instanceId);
    publisher.publishJson(topic, payload, 1);
    return;
  }

  if (job.type === 'homewizard_plug_in_battery') {
    const url = `${base}/api/measurement`;
    const body = (await fetchJson(url, { headers, timeoutMs: 15000, tlsInsecure })) as Record<
      string,
      unknown
    >;
    const payload = mapHomewizardPlugInBatteryMeasurementToMqttPayload(
      body && typeof body === 'object' ? body : {},
    );
    const topic = telemetryTopic(SPEC_SLUG_HOMEWIZARD_PLUG_IN_BATTERY, job.instanceId);
    publisher.publishJson(topic, payload, 1);
    return;
  }

  logger.warn({ msg: 'Unknown job type', type: job.type, jobId: job.id });
}

export function effectivePollMs(job: CollectorJobConfig): number {
  return clampPollMs(job.pollIntervalMs);
}

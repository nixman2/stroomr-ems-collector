import type { CollectorJobConfig } from './job-types.js';
import type { CollectorRegistryIntegration } from '../integrations/registry.js';
import {
  getCollectorIntegrationByJobType,
  isCollectorJobType,
} from '../integrations/registry.js';

function trim(s: unknown): string {
  if (s == null) return '';
  return String(s).trim();
}

function integrationHasCredentialField(integration: CollectorRegistryIntegration, key: string): boolean {
  return integration.credentialFields.some((f) => f.key === key);
}

function collectValueKeys(integration: CollectorRegistryIntegration): Set<string> {
  const keys = new Set<string>();
  for (const f of integration.credentialFields) keys.add(f.key);
  if (integration.credentialAuth?.anyOf) {
    for (const mode of integration.credentialAuth.anyOf) for (const k of mode) keys.add(k);
  }
  return keys;
}

function initialValuesFromPayload(
  raw: Record<string, unknown>,
  integration: CollectorRegistryIntegration,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of collectValueKeys(integration)) {
    out[key] = trim(raw[key]);
  }
  return out;
}

function applyCredentialDefaults(
  values: Record<string, string>,
  integration: CollectorRegistryIntegration,
): void {
  if (!values.baseUrl && integration.defaults.baseUrl) {
    values.baseUrl = trim(integration.defaults.baseUrl);
  }
  if (
    integrationHasCredentialField(integration, 'batteriesPath') &&
    !values.batteriesPath &&
    integration.defaults.batteriesPath
  ) {
    values.batteriesPath = trim(integration.defaults.batteriesPath);
  }
}

function requiredCredentialFieldsOk(
  integration: CollectorRegistryIntegration,
  values: Record<string, string>,
): boolean {
  for (const field of integration.credentialFields) {
    if (!field.required) continue;
    let val = values[field.key];
    if (field.key === 'baseUrl' && !val && integration.defaults.baseUrl) {
      val = trim(integration.defaults.baseUrl);
    }
    if (!val) return false;
  }
  return true;
}

function credentialAuthOk(
  integration: CollectorRegistryIntegration,
  values: Record<string, string>,
): boolean {
  const auth = integration.credentialAuth;
  if (!auth?.anyOf?.length) return true;
  return auth.anyOf.some(
    (mode) => mode.length > 0 && mode.every((key) => Boolean(values[key])),
  );
}

export function rawSyncPayloadToCollectorJob(raw: unknown): CollectorJobConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = o.id != null ? String(o.id).trim() : '';
  if (!id || !isCollectorJobType(o.type)) return null;

  const type = o.type as CollectorJobConfig['type'];
  const integration = getCollectorIntegrationByJobType(type);
  if (!integration) return null;

  const values = initialValuesFromPayload(o, integration);
  applyCredentialDefaults(values, integration);

  if (!requiredCredentialFieldsOk(integration, values)) return null;
  if (!credentialAuthOk(integration, values)) return null;

  let pollMs = Number(o.pollIntervalMs);
  if (!Number.isFinite(pollMs)) pollMs = integration.defaults.pollIntervalMs;
  const minPoll = integration.defaults.minimumPollIntervalMs;
  if (Number.isFinite(minPoll) && pollMs < minPoll) pollMs = minPoll;

  const tlsInsecure = Boolean(o.tlsInsecure);
  const bearerToken = trim(o.bearerToken);
  const apiKey = trim(o.apiKey);
  const username = trim(o.username);
  const password = trim(o.password);

  const out: CollectorJobConfig = {
    id,
    type,
    instanceId: trim(o.instanceId) || 'default',
    baseUrl: values.baseUrl,
    bearerToken: bearerToken || undefined,
    username: username || undefined,
    password: password || undefined,
    apiKey: apiKey || undefined,
    pollIntervalMs: pollMs,
    tlsInsecure,
  };

  if (integrationHasCredentialField(integration, 'batteriesPath') && values.batteriesPath) {
    out.batteriesPath = values.batteriesPath;
  }
  if (integrationHasCredentialField(integration, 'remoteSiteId') && values.remoteSiteId) {
    out.remoteSiteId = values.remoteSiteId;
  }

  return out;
}

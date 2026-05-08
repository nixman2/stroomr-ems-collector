import registryData from '../generated/collector-registry.json' with { type: 'json' };

export interface CollectorRegistryCredentialField {
  key: string;
  label: string;
  required: boolean;
  type: 'text' | 'password' | 'number' | 'boolean';
  placeholder?: string;
  helpText?: string;
}

export interface CollectorRegistryCredentialAuth {
  anyOf: string[][];
  detail: string;
}

export interface CollectorRegistryIntegration {
  id: string;
  jobType: string;
  specSlug: string;
  vendor: string;
  displayName: string;
  description: string;
  documentationUrl: string;
  tags: string[];
  defaults: {
    baseUrl: string;
    pollIntervalMs: number;
    minimumPollIntervalMs: number;
    batteriesPath?: string;
  };
  credentialFields: CollectorRegistryCredentialField[];
  credentialAuth?: CollectorRegistryCredentialAuth;
}

interface CollectorRegistryDocument {
  integrations: CollectorRegistryIntegration[];
}

const registry = registryData as CollectorRegistryDocument;

export const collectorIntegrations = registry.integrations;
export const collectorJobTypes = new Set(collectorIntegrations.map((item) => item.jobType));

export function isCollectorJobType(value: unknown): value is string {
  return typeof value === 'string' && collectorJobTypes.has(value);
}

export function getCollectorIntegrationByJobType(jobType: string): CollectorRegistryIntegration | undefined {
  return collectorIntegrations.find((item) => item.jobType === jobType);
}

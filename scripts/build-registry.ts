import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import YAML from 'yaml';

interface RegistryCredentialField {
  key: string;
  label: string;
  required: boolean;
  type: 'text' | 'password' | 'number' | 'boolean';
  placeholder?: string;
  helpText?: string;
}

interface RegistryCredentialAuth {
  anyOf: string[][];
  detail: string;
}

interface RegistryIntegration {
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
  credentialFields: RegistryCredentialField[];
  credentialAuth?: RegistryCredentialAuth;
}

interface CollectorRegistry {
  integrations: RegistryIntegration[];
}

const rootDir = path.resolve(import.meta.dirname, '..');
const integrationsDir = path.join(rootDir, 'integrations');
const generatedDir = path.join(rootDir, 'src', 'generated');
const distDir = path.join(rootDir, 'dist');

async function readSchema(): Promise<Record<string, unknown>> {
  const schemaPath = path.join(integrationsDir, 'registry.schema.json');
  const schemaRaw = await readFile(schemaPath, 'utf-8');
  return JSON.parse(schemaRaw) as Record<string, unknown>;
}

async function readYamlRegistryParts(): Promise<CollectorRegistry> {
  const files = await readdir(integrationsDir);
  const yamlFiles = files.filter((file) => file.endsWith('.yaml') || file.endsWith('.yml')).sort();
  const integrations: RegistryIntegration[] = [];

  for (const file of yamlFiles) {
    const fullPath = path.join(integrationsDir, file);
    const raw = await readFile(fullPath, 'utf-8');
    const parsed = YAML.parse(raw) as { integrations?: RegistryIntegration[] } | null;
    if (!parsed?.integrations?.length) continue;
    integrations.push(...parsed.integrations);
  }

  return { integrations };
}

function validateUniqueJobTypes(registry: CollectorRegistry): void {
  const seen = new Set<string>();
  for (const integration of registry.integrations) {
    if (seen.has(integration.jobType)) {
      throw new Error(`Duplicate jobType in registry: ${integration.jobType}`);
    }
    seen.add(integration.jobType);
  }
}

async function writeOutputs(registry: CollectorRegistry): Promise<void> {
  const payload = `${JSON.stringify(registry, null, 2)}\n`;

  await mkdir(generatedDir, { recursive: true });
  await mkdir(distDir, { recursive: true });
  await writeFile(path.join(generatedDir, 'collector-registry.json'), payload, 'utf-8');
  await writeFile(path.join(distDir, 'collector-registry.json'), payload, 'utf-8');
  await writeFile(path.join(distDir, 'collector-registry.min.json'), `${JSON.stringify(registry)}\n`, 'utf-8');
}

async function main(): Promise<void> {
  const schema = await readSchema();
  const registry = await readYamlRegistryParts();

  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const validate = ajv.compile<CollectorRegistry>(schema);
  if (!validate(registry)) {
    const errors = validate.errors?.map((item) => `${item.instancePath} ${item.message}`).join('; ');
    throw new Error(`Registry schema validation failed: ${errors}`);
  }

  validateUniqueJobTypes(registry);
  await writeOutputs(registry);
  process.stdout.write(`Built collector registry with ${registry.integrations.length} integrations.\n`);
}

void main();

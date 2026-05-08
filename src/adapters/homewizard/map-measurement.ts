/** Flatten HomeWizard GET /api/measurement JSON for MQTT (keys match bundled DeviceSpec field_name). */

export function mapHomewizardMeasurementToMqttPayload(
  apiBody: Record<string, unknown>,
): Record<string, string | number | boolean> {
  if (!apiBody || typeof apiBody !== 'object') {
    return {};
  }

  const out: Record<string, string | number | boolean> = {};

  for (const [key, raw] of Object.entries(apiBody)) {
    if (raw === null || raw === undefined) continue;

    if (key === 'external') {
      if (Array.isArray(raw)) {
        out.external = JSON.stringify(raw);
      }
      continue;
    }

    const t = typeof raw;
    if (t === 'number' || t === 'boolean' || t === 'string') {
      out[key] = raw as string | number | boolean;
      continue;
    }

    if (t === 'object') continue;
  }

  return out;
}

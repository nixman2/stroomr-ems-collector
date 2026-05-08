/** Stable MQTT spec slugs — must match EMS discovery. */

export const SPEC_SLUG_HOMEWIZARD_P1 = 'homewizard_p1_api_v2';
export const SPEC_SLUG_HOMEWIZARD_P1_BATTERIES = 'homewizard_p1_batteries_api_v2';
export const SPEC_SLUG_HOMEWIZARD_PLUG_IN_BATTERY = 'homewizard_plug_in_battery_api_v2';
/** Matches bundled EMS DeviceSpec and discovery ingest; see backend bundledSpecsLoader solaredge_monitoring_v1 */
export const SPEC_SLUG_SOLAREDGE = 'solaredge_monitoring_v1';

export function telemetryTopic(specSlug: string, instanceId: string): string {
  const slug = String(specSlug || '').trim();
  const inst = String(instanceId || 'default').trim() || 'default';
  return `${slug}/${inst}/telemetry`;
}

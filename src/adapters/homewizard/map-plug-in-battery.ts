import { mapHomewizardMeasurementToMqttPayload } from './map-measurement.js';

/** HWE-BAT GET /api/measurement; adds battery_power_w from power_w. */

export function mapHomewizardPlugInBatteryMeasurementToMqttPayload(
  apiBody: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const out = mapHomewizardMeasurementToMqttPayload(apiBody);
  if (typeof out.power_w === 'number') {
    out.battery_power_w = out.power_w;
  }
  return out;
}

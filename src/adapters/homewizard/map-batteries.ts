/** HomeWizard P1/kWh meter GET /api/batteries (v2). */

export function mapHomewizardP1BatteriesToMqttPayload(
  apiBody: Record<string, unknown>,
): Record<string, string | number | boolean> {
  if (!apiBody || typeof apiBody !== 'object') {
    return {};
  }

  const out: Record<string, string | number | boolean> = {};

  if (typeof apiBody.mode === 'string') {
    out.control_mode = apiBody.mode;
  }

  if (Array.isArray(apiBody.permissions)) {
    out.permissions_json = JSON.stringify(apiBody.permissions);
  }

  if (typeof apiBody.battery_count === 'number') {
    out.battery_count = apiBody.battery_count;
  }

  if (typeof apiBody.power_w === 'number') {
    out.battery_power_w = apiBody.power_w;
  }

  if (typeof apiBody.target_power_w === 'number') {
    out.target_power_w = apiBody.target_power_w;
  }

  if (typeof apiBody.max_consumption_w === 'number') {
    out.max_consumption_w = apiBody.max_consumption_w;
  }

  if (typeof apiBody.max_production_w === 'number') {
    out.max_production_w = apiBody.max_production_w;
  }

  return out;
}

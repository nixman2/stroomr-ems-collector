/**
 * Map SolarEdge monitoring JSON to bundled spec `solaredge_monitoring_v1` telemetry fields.
 * Overview: energy values are Wh → kWh; `currentPower.power` is kW → W.
 * Power series: `power.values[].value` uses `power.unit` (W or kW); energy totals are not on this endpoint.
 * @see https://www.solaredge.com/sites/default/files/se_monitoring_api.pdf
 */
export interface SolaredgeOverviewTelemetry {
  site_power_w: number;
  lifetime_energy_kwh: number;
  last_year_energy_kwh: number;
  last_month_energy_kwh: number;
  last_day_energy_kwh: number;
  last_update_time: string;
}

function num(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function whToKwh(wh: unknown): number {
  const n = num(wh);
  if (n == null) return 0;
  return n / 1000;
}

function kwToW(kw: unknown): number {
  const n = num(kw);
  if (n == null) return 0;
  return n * 1000;
}

export function mapSolaredgeOverviewToTelemetry(overviewJson: Record<string, unknown>): SolaredgeOverviewTelemetry {
  const root = overviewJson && typeof overviewJson === 'object' ? overviewJson : {};
  const o = (root.overview as Record<string, unknown>) || {};

  return {
    site_power_w: kwToW((o.currentPower as Record<string, unknown> | undefined)?.power),
    lifetime_energy_kwh: whToKwh((o.lifeTimeData as Record<string, unknown> | undefined)?.energy),
    last_year_energy_kwh: whToKwh((o.lastYearData as Record<string, unknown> | undefined)?.energy),
    last_month_energy_kwh: whToKwh((o.lastMonthData as Record<string, unknown> | undefined)?.energy),
    last_day_energy_kwh: whToKwh((o.lastDayData as Record<string, unknown> | undefined)?.energy),
    last_update_time: o.lastUpdateTime != null ? String(o.lastUpdateTime) : '',
  };
}

/**
 * Map SolarEdge GET /site/{siteId}/power JSON (time series) to the same telemetry shape.
 * Energy totals are not present on this endpoint; they are filled with 0.
 */
export function mapSolaredgePowerToTelemetry(powerJson: Record<string, unknown>): SolaredgeOverviewTelemetry {
  const root = powerJson && typeof powerJson === 'object' ? powerJson : {};
  const block = (root.power as Record<string, unknown>) || {};
  const values = Array.isArray(block.values) ? (block.values as Record<string, unknown>[]) : [];
  const unit = String(block.unit || 'W').toUpperCase();

  let sitePowerW = 0;
  let lastUpdateTime = '';
  for (let i = values.length - 1; i >= 0; i--) {
    const row = values[i];
    if (!row) continue;
    const raw = row.value;
    if (raw == null) continue;
    const n = Number(raw);
    if (!Number.isFinite(n)) continue;
    let w = n;
    if (unit === 'KW') w = n * 1000;
    sitePowerW = w;
    lastUpdateTime = row.date != null ? String(row.date) : '';
    break;
  }

  return {
    site_power_w: sitePowerW,
    lifetime_energy_kwh: 0,
    last_year_energy_kwh: 0,
    last_month_energy_kwh: 0,
    last_day_energy_kwh: 0,
    last_update_time: lastUpdateTime,
  };
}

/** Use overview mapping when present; otherwise treat the body as /power series JSON. */
export function mapSolaredgeSiteResponseToTelemetry(json: Record<string, unknown>): SolaredgeOverviewTelemetry {
  const overview = json?.overview;
  if (overview && typeof overview === 'object') return mapSolaredgeOverviewToTelemetry(json);
  return mapSolaredgePowerToTelemetry(json);
}

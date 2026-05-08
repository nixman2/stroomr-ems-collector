import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  mapSolaredgeOverviewToTelemetry,
  mapSolaredgePowerToTelemetry,
  mapSolaredgeSiteResponseToTelemetry,
} from './map-overview.js';

describe('mapSolaredgeOverviewToTelemetry', () => {
  it('converts overview sample to spec kWh and W', () => {
    const out = mapSolaredgeOverviewToTelemetry({
      overview: {
        lastUpdateTime: '2013-10-01 02:37:47',
        lifeTimeData: { energy: 761985.75 },
        lastYearData: { energy: 761985.8 },
        lastMonthData: { energy: 492736.7 },
        lastDayData: { energy: 1000 },
        currentPower: { power: 3.5 },
      },
    });
    assert.equal(out.last_update_time, '2013-10-01 02:37:47');
    assert.equal(out.lifetime_energy_kwh, 761.98575);
    assert.equal(out.site_power_w, 3500);
    assert.equal(out.last_day_energy_kwh, 1);
  });
});

describe('mapSolaredgePowerToTelemetry', () => {
  it('uses last finite sample in W', () => {
    const out = mapSolaredgePowerToTelemetry({
      power: {
        unit: 'W',
        values: [
          { date: '2026-04-24 12:00:00', value: 100 },
          { date: '2026-04-24 12:15:00', value: null },
          { date: '2026-04-24 12:30:00', value: 2500 },
        ],
      },
    });
    assert.equal(out.site_power_w, 2500);
    assert.equal(out.last_update_time, '2026-04-24 12:30:00');
    assert.equal(out.lifetime_energy_kwh, 0);
  });

  it('converts kW unit to W', () => {
    const out = mapSolaredgePowerToTelemetry({
      power: { unit: 'kW', values: [{ date: '2026-04-25 10:00:00', value: 3.2 }] },
    });
    assert.equal(out.site_power_w, 3200);
  });
});

describe('mapSolaredgeSiteResponseToTelemetry', () => {
  it('prefers overview when present', () => {
    const out = mapSolaredgeSiteResponseToTelemetry({
      overview: { lastUpdateTime: 't', currentPower: { power: 1 }, lifeTimeData: { energy: 0 } },
    });
    assert.equal(out.site_power_w, 1000);
  });

  it('falls back to power series', () => {
    const out = mapSolaredgeSiteResponseToTelemetry({
      power: { unit: 'W', values: [{ date: 'd', value: 99 }] },
    });
    assert.equal(out.site_power_w, 99);
  });
});

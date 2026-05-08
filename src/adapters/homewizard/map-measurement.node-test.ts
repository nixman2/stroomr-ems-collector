import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mapHomewizardMeasurementToMqttPayload } from './map-measurement.js';

describe('mapHomewizardMeasurementToMqttPayload', () => {
  it('copies scalars and stringifies external', () => {
    const out = mapHomewizardMeasurementToMqttPayload({
      wifi_ssid: 'x',
      power_w: 123,
      external: [{ id: 1 }],
    });
    assert.equal(out.wifi_ssid, 'x');
    assert.equal(out.power_w, 123);
    assert.equal(out.external, '[{"id":1}]');
  });
});

# Collector telemetry contract

This document defines how the standalone **collector** relates to the EMS **MQTT discovery** and **bundled DeviceSpecs**.

## MQTT topics (must match EMS)

Publish JSON to:

`{spec_slug}/{instance_id}/telemetry`

Where `spec_slug` is one of the stable slugs used by the EMS (`homewizard_p1_api_v2`, etc.), mirrored in `backend/src/repositories/discoveryRepository.js` and `backend/src/services/mqttDiscoveryService.js`.

Examples:

| Job type | spec_slug |
|----------|-----------|
| HomeWizard P1 (local API v2 `/api/measurement`) | `homewizard_p1_api_v2` |
| HomeWizard P1 `/api/batteries` | `homewizard_p1_batteries_api_v2` |
| HomeWizard plug-in battery `/api/measurement` | `homewizard_plug_in_battery_api_v2` |

Helper: `telemetryTopic(specSlug, instanceId) => `${specSlug}/${instanceId}/telemetry``

## QoS

Publish with **QoS 1** to match prior `mqttJsonPublisher` behavior.

## JSON payload (MQTT DTO)

Field names and scalar rules match the legacy **HomeWizard-shaped** ingest mappers so `UnifiedTelemetryService` and bundled specs need no change:

- **P1 / measurement:** same flattening as `mapHomewizardMeasurementToMqttPayload` (scalars only; `external` array → JSON string).
- **P1 batteries:** same as `mapHomewizardP1BatteriesToMqttPayload`.
- **Plug-in battery:** same as `mapHomewizardPlugInBatteryMeasurementToMqttPayload` (includes `battery_power_w` from `power_w`).

## Internal normalized model (collector-only)

Before mapping to the MQTT DTO, adapters may use a small canonical shape, e.g.:

- `observedAt`: ISO-8601 UTC string
- `source`: vendor + endpoint hint
- `readings`: key-value scalars in vendor-neutral units where possible (W, kWh, %)

The **edge** of the collector always emits the **MQTT DTO** expected by the EMS.

## References

- HomeWizard API v2: https://api-documentation.homewizard.com/

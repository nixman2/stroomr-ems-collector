# Telemetry collector

Sidecar service that polls vendor HTTP APIs (HomeWizard first) and publishes JSON to the EMS MQTT topics (`{spec_slug}/{instanceId}/telemetry`).

## Environment

| Variable | Description |
|----------|-------------|
| `MQTT_HOST`, `MQTT_PORT`, `MQTT_USER`, `MQTT_PASS` | Same broker as the EMS backend |
| `COLLECTOR_ADMIN_TOKEN` | Bearer token for `POST /internal/jobs/sync` and for pulling jobs from EMS (must match backend `COLLECTOR_ADMIN_TOKEN`) |
| `COLLECTOR_BACKEND_BASE_URL` | Optional EMS backend base URL (e.g. `http://backend:3000` in Compose, `http://localhost:3000` locally). When set together with `COLLECTOR_ADMIN_TOKEN`, the collector loads enabled jobs from EMS on startup (retries until `COLLECTOR_BACKEND_PULL_TIMEOUT_MS`, default 120000). |
| `COLLECTOR_BACKEND_PULL_TIMEOUT_MS` | Max time (ms) to keep retrying the startup pull (default `120000`). |
| `COLLECTOR_PORT` | HTTP listen port (default `4050`) |
| `LOG_LEVEL` | e.g. `info`, `debug` |

## EMS integration

The backend stores jobs in Postgres (`collector_job`), encrypts tokens with `COLLECTOR_JOB_ENCRYPTION_KEY` (base64, 32 bytes), and pushes the working set to this service using `COLLECTOR_BASE_URL` + `COLLECTOR_ADMIN_TOKEN`. The collector can also **pull** the same job list on startup when `COLLECTOR_BACKEND_BASE_URL` is set (see `GET /api/internal/collector/jobs-sync` on the EMS API), so a collector restart reloads jobs without a manual POST.

Generate a key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Run locally

```bash
npm install
npm run build
COLLECTOR_ADMIN_TOKEN=devtoken MQTT_HOST=localhost npm start
```

## Docker Compose (with EMS backend)

Repo root [`docker-compose.yml`](../docker-compose.yml) builds this image and declares a healthcheck on `GET /health`. The backend service waits for collector health plus a successful job sync when `COLLECTOR_BASE_URL` / `COLLECTOR_ADMIN_TOKEN` are set (`COLLECTOR_REQUIRED` defaults to true unless set to `false`).

See [docs/TELEMETRY_CONTRACT.md](docs/TELEMETRY_CONTRACT.md) for MQTT topic and payload rules.

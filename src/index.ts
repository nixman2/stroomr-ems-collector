import 'dotenv/config';
import pino from 'pino';
import { MqttPublisher } from './mqtt/mqtt-publisher.js';
import { InMemoryJobRegistry } from './jobs/in-memory-job-registry.js';
import { PollScheduler } from './scheduler/poll-scheduler.js';
import { createApiServer } from './api/server.js';
import { pullJobsFromBackendOnStartup } from './sync/pull-jobs-from-backend.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const adminToken = String(process.env.COLLECTOR_ADMIN_TOKEN || '').trim();
if (!adminToken) {
  logger.warn({
    msg: 'COLLECTOR_ADMIN_TOKEN is empty — POST /internal/jobs/sync will reject all requests',
  });
}

const port = Number(process.env.COLLECTOR_PORT) || 4050;
const backendBaseUrl = String(process.env.COLLECTOR_BACKEND_BASE_URL || '').trim();
const pullTimeoutMs = Number(process.env.COLLECTOR_BACKEND_PULL_TIMEOUT_MS || 120_000);

async function main(): Promise<void> {
  const registry = new InMemoryJobRegistry();
  const publisher = new MqttPublisher({ logger });

  await publisher.connect();

  const scheduler = new PollScheduler({ logger, registry, publisher });
  const app = await createApiServer({ logger, registry, scheduler, adminToken });

  await app.listen({ port, host: '0.0.0.0' });
  logger.info({ msg: 'Collector listening', port });

  if (backendBaseUrl && adminToken) {
    await pullJobsFromBackendOnStartup({
      logger,
      registry,
      scheduler,
      backendBaseUrl,
      adminToken,
      timeoutMs: Number.isFinite(pullTimeoutMs) && pullTimeoutMs > 0 ? pullTimeoutMs : 120_000,
    });
  } else if (backendBaseUrl && !adminToken) {
    logger.warn({
      msg: 'COLLECTOR_BACKEND_BASE_URL is set but COLLECTOR_ADMIN_TOKEN is empty — cannot pull jobs from EMS',
    });
  }

  const shutdown = async (signal: string) => {
    logger.info({ msg: 'Shutting down', signal });
    scheduler.stop();
    await app.close();
    await publisher.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

main().catch((err) => {
  logger.error({ err, msg: 'Fatal' });
  process.exit(1);
});

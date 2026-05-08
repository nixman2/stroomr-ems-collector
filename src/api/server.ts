import Fastify from 'fastify';
import type { Logger } from 'pino';
import type { InMemoryJobRegistry } from '../jobs/in-memory-job-registry.js';
import type { PollScheduler } from '../scheduler/poll-scheduler.js';
import { applyJobSyncFromRawList } from '../jobs/apply-job-sync.js';

export async function createApiServer({
  logger,
  registry,
  scheduler,
  adminToken,
}: {
  logger: Logger;
  registry: InMemoryJobRegistry;
  scheduler: PollScheduler;
  adminToken: string;
}): Promise<ReturnType<typeof Fastify>> {
  const app = Fastify({ logger: false });

  app.get('/health', async () => ({ ok: true, service: 'stroomr-telemetry-collector' }));

  app.post('/internal/jobs/sync', async (request, reply) => {
    const auth = request.headers.authorization || '';
    const expected = `Bearer ${adminToken}`;
    if (!adminToken || auth !== expected) {
      return reply.code(401).send({ error: 'unauthorized' });
    }

    const body = request.body as { jobs?: unknown };
    const list = Array.isArray(body?.jobs) ? body.jobs : [];
    const { count } = applyJobSyncFromRawList({
      registry,
      scheduler,
      logger,
      rawList: list,
    });
    return { ok: true, count };
  });

  return app;
}

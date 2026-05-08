import type { Logger } from 'pino';
import type { InMemoryJobRegistry } from './in-memory-job-registry.js';
import type { CollectorJobConfig } from './job-types.js';
import type { PollScheduler } from '../scheduler/poll-scheduler.js';
import { rawSyncPayloadToCollectorJob } from './parse-sync-job.js';

export function applyJobSyncFromRawList({
  registry,
  scheduler,
  logger,
  rawList,
  source,
}: {
  registry: InMemoryJobRegistry;
  scheduler: PollScheduler;
  logger: Logger;
  rawList: unknown[];
  /** e.g. `post` (default) vs `ems-backend` for startup pull */
  source?: string;
}): { count: number } {
  const jobs: CollectorJobConfig[] = [];
  for (const item of rawList) {
    const j = rawSyncPayloadToCollectorJob(item);
    if (j) jobs.push(j);
  }
  registry.syncAll(jobs);
  scheduler.resyncFromRegistry();
  logger.info({
    msg: 'Jobs synced',
    count: jobs.length,
    ...(source ? { source } : {}),
  });
  return { count: jobs.length };
}

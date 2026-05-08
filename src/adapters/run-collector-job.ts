import type { Logger } from 'pino';
import type { CollectorJobConfig } from '../jobs/job-types.js';
import type { MqttPublisher } from '../mqtt/mqtt-publisher.js';
import { getCollectorAdapter } from './adapter-registry.js';

export async function runCollectorJobOnce({
  job,
  publisher,
  logger,
}: {
  job: CollectorJobConfig;
  publisher: MqttPublisher;
  logger: Logger;
}): Promise<void> {
  const adapter = getCollectorAdapter(job.type);
  if (adapter) return adapter.runOnce({ job, publisher, logger });
  logger.warn({ msg: 'Unknown job type', type: job.type, jobId: job.id });
}

export function effectivePollMs(job: CollectorJobConfig): number {
  const adapter = getCollectorAdapter(job.type);
  if (adapter) return adapter.effectivePollMs(job);
  return 30000;
}

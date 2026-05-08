import type { Logger } from 'pino';
import type { CollectorJobConfig } from '../jobs/job-types.js';
import type { InMemoryJobRegistry } from '../jobs/in-memory-job-registry.js';
import type { MqttPublisher } from '../mqtt/mqtt-publisher.js';
import { effectivePollMs, runCollectorJobOnce } from '../adapters/run-collector-job.js';

function jitterMs(max = 2000): number {
  return Math.floor(Math.random() * max);
}

interface JobTimer {
  cancel(): void;
}

function scheduleRepeating(
  fn: () => Promise<void>,
  pollMs: number,
  logger: Logger,
): JobTimer {
  let stopped = false;
  let timeout: ReturnType<typeof setTimeout> | null = null;

  async function loop() {
    if (stopped) return;
    try {
      await fn();
    } catch (e) {
      logger.debug({
        msg: 'Poll tick error',
        err: e instanceof Error ? e.message : String(e),
      });
    }
    if (stopped) return;
    const wait = Math.max(1000, pollMs + jitterMs(1500));
    timeout = setTimeout(loop, wait);
  }

  void loop();

  return {
    cancel() {
      stopped = true;
      if (timeout) clearTimeout(timeout);
      timeout = null;
    },
  };
}

export class PollScheduler {
  private timers = new Map<string, JobTimer>();
  private readonly logger: Logger;
  private readonly registry: InMemoryJobRegistry;
  private readonly publisher: MqttPublisher;

  constructor({
    logger,
    registry,
    publisher,
  }: {
    logger: Logger;
    registry: InMemoryJobRegistry;
    publisher: MqttPublisher;
  }) {
    this.logger = logger;
    this.registry = registry;
    this.publisher = publisher;
  }

  /** Replace scheduled jobs from current registry snapshot. */
  resyncFromRegistry(): void {
    for (const t of this.timers.values()) {
      t.cancel();
    }
    this.timers.clear();

    for (const job of this.registry.list()) {
      const pollMs = effectivePollMs(job);
      const jobId = String(job.id);
      const timer = scheduleRepeating(
        () => runCollectorJobOnce({ job, publisher: this.publisher, logger: this.logger }),
        pollMs,
        this.logger,
      );
      this.timers.set(jobId, timer);
      this.logger.info({ msg: 'Scheduled collector job', jobId, type: job.type, pollMs });
    }
  }

  stop(): void {
    for (const t of this.timers.values()) {
      t.cancel();
    }
    this.timers.clear();
  }
}

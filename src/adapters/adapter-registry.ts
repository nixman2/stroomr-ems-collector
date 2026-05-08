import type { Logger } from 'pino';
import type { CollectorJobConfig } from '../jobs/job-types.js';
import type { MqttPublisher } from '../mqtt/mqtt-publisher.js';
import {
  effectivePollMs as effectivePollMsHomewizard,
  runHomewizardJobOnce,
} from './homewizard/run-homewizard-job.js';
import { effectivePollMsSolaredge, runSolaredgeJobOnce } from './solaredge/run-solaredge-job.js';

export interface CollectorAdapter {
  runOnce(args: { job: CollectorJobConfig; publisher: MqttPublisher; logger: Logger }): Promise<void>;
  effectivePollMs(job: CollectorJobConfig): number;
}

const homewizardAdapter: CollectorAdapter = {
  async runOnce({ job, publisher, logger }) {
    await runHomewizardJobOnce({ job, publisher, logger });
  },
  effectivePollMs(job) {
    return effectivePollMsHomewizard(job);
  },
};

const solaredgeAdapter: CollectorAdapter = {
  async runOnce({ job, publisher, logger }) {
    await runSolaredgeJobOnce({ job, publisher, logger });
  },
  effectivePollMs(job) {
    return effectivePollMsSolaredge(job);
  },
};

const registry = new Map<string, CollectorAdapter>([
  ['homewizard_p1', homewizardAdapter],
  ['homewizard_p1_batteries', homewizardAdapter],
  ['homewizard_plug_in_battery', homewizardAdapter],
  ['solaredge_site', solaredgeAdapter],
]);

export function getCollectorAdapter(jobType: string): CollectorAdapter | undefined {
  return registry.get(jobType);
}

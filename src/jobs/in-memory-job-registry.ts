import type { CollectorJobConfig } from './job-types.js';

/** Working set of jobs; EMS is source of truth — full sync replaces all. */
export class InMemoryJobRegistry {
  private jobs = new Map<string, CollectorJobConfig>();

  syncAll(jobs: CollectorJobConfig[]): void {
    this.jobs.clear();
    for (const j of jobs) {
      if (j?.id) this.jobs.set(String(j.id), j);
    }
  }

  list(): CollectorJobConfig[] {
    return [...this.jobs.values()];
  }

  get(id: string): CollectorJobConfig | undefined {
    return this.jobs.get(String(id));
  }
}

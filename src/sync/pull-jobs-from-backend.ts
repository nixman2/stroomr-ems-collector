import type { Logger } from 'pino';
import type { InMemoryJobRegistry } from '../jobs/in-memory-job-registry.js';
import type { PollScheduler } from '../scheduler/poll-scheduler.js';
import { applyJobSyncFromRawList } from '../jobs/apply-job-sync.js';

export async function pullJobsFromBackendOnStartup({
  logger,
  registry,
  scheduler,
  backendBaseUrl,
  adminToken,
  timeoutMs = 120_000,
  retryMs = 2500,
}: {
  logger: Logger;
  registry: InMemoryJobRegistry;
  scheduler: PollScheduler;
  backendBaseUrl: string;
  adminToken: string;
  timeoutMs?: number;
  retryMs?: number;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string; count?: number }> {
  const base = backendBaseUrl.trim().replace(/\/$/, '');
  if (!base || !adminToken) {
    logger.info({
      msg: 'Backend job pull skipped (COLLECTOR_BACKEND_BASE_URL or COLLECTOR_ADMIN_TOKEN unset)',
    });
    return { ok: false, skipped: true };
  }

  const url = `${base}/api/internal/collector/jobs-sync`;
  const deadline = Date.now() + timeoutMs;
  let lastErr = '';

  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${adminToken}` },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const snippet = (await res.text()).slice(0, 200);
        throw new Error(`HTTP ${res.status}: ${snippet}`);
      }
      const body = (await res.json()) as { jobs?: unknown };
      const list = Array.isArray(body?.jobs) ? body.jobs : [];
      if (list.length === 0) {
        logger.warn({
          msg:
            'EMS jobs-sync returned an empty list — no enabled rows in collector_job. A direct POST to the collector only updates memory; persist jobs via the EMS API (POST /api/v1/collector/jobs) or the UI so startup pull can load them.',
        });
      }
      const { count } = applyJobSyncFromRawList({
        registry,
        scheduler,
        logger,
        rawList: list,
        source: 'ems-backend',
      });
      return { ok: true, count };
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      const cause = err.cause instanceof Error ? err.cause.message : err.cause != null ? String(err.cause) : '';
      lastErr = [err.message, cause].filter(Boolean).join(' — ');
      logger.warn({
        msg: 'Waiting for EMS backend to supply collector jobs',
        retryInMs: retryMs,
        error: { message: lastErr },
      });
      await new Promise((r) => {
        setTimeout(r, retryMs);
      });
    }
  }

  logger.error({
    msg: `Could not load jobs from backend after ${timeoutMs}ms; use POST /internal/jobs/sync or restart once EMS is reachable`,
    lastError: lastErr,
  });
  return { ok: false, error: lastErr };
}

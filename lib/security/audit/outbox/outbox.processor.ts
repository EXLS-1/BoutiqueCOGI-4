import 'server-only';

import { processAuditOutbox } from '@/server/service/audit-outbox-service';

/** Compatibility adapter for the cron route; the canonical worker lives in server/service. */
export async function processAuditOutboxBatch(workerId: string, batchSize = 25) {
  const result = await processAuditOutbox({ workerId, limit: batchSize });
  return {
    claimed: result.processed + result.failed,
    processed: result.processed,
    failed: result.failed,
    retried: result.retried,
    deadLettered: result.deadLettered,
  };
}

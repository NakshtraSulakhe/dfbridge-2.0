import type { BullQueueName } from '@dfbridge/shared-types';

export interface QueueWorkerConfig {
  name: BullQueueName;
  concurrency: number;
}

export const WORKER_QUEUE_CONFIGS: readonly QueueWorkerConfig[] = [
  { name: 'lead-imports', concurrency: 2 },
  { name: 'exports', concurrency: 3 },
  { name: 'notifications', concurrency: 10 },
  { name: 'reports', concurrency: 2 },
  { name: 'payroll', concurrency: 1 },
  { name: 'incentives', concurrency: 2 },
  { name: 'transcription', concurrency: 2 },
  { name: 'pdf-generation', concurrency: 4 },
  { name: 'reconciliation', concurrency: 1 },
] as const;

export function getRedisConnectionOptions() {
  return {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number(process.env.REDIS_DB || 0),
    maxRetriesPerRequest: null,
  };
}

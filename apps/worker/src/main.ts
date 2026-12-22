import { Worker, type Job } from 'bullmq';
import { closePool, getPool } from '@dfbridge/database';
import type { BullQueueName } from '@dfbridge/shared-types';
import { processHealthCheckJob } from './jobs/health-check.job';
import { getRedisConnectionOptions, WORKER_QUEUE_CONFIGS } from './queues.config';

export type QueueProcessor = (job: Job) => Promise<unknown>;

const defaultProcessor = (queueName: BullQueueName): QueueProcessor => {
  return async (job: Job) => {
    console.log(
      `[Worker:${queueName}] Processing job id=${job.id} name=${job.name} attempt=${job.attemptsMade + 1}`,
    );
    if (job.name === 'health-check') {
      return processHealthCheckJob(job);
    }
    return { status: 'processed', queue: queueName, jobId: job.id };
  };
};

async function startWorkers() {
  // Initialize shared MySQL pool
  getPool();
  const connection = getRedisConnectionOptions();
  const workers: Worker[] = [];

  for (const cfg of WORKER_QUEUE_CONFIGS) {
    const worker = new Worker(cfg.name, defaultProcessor(cfg.name), {
      connection,
      concurrency: cfg.concurrency,
    });

    worker.on('completed', (job) => {
      console.log(`[Worker:${cfg.name}] Completed job id=${job.id}`);
    });

    worker.on('failed', (job, err) => {
      console.error(
        `[Worker:${cfg.name}] Failed job id=${job?.id ?? 'unknown'} attempt=${job?.attemptsMade ?? 0}: ${err.message}`,
      );
    });

    workers.push(worker);
  }

  console.log(
    `DemandFlow Bridge 2.0 Worker started with ${workers.length} queues: ${WORKER_QUEUE_CONFIGS.map((q) => q.name).join(', ')}`,
  );

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down workers gracefully...`);
    await Promise.all(workers.map((w) => w.close()));
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

if (require.main === module) {
  startWorkers().catch((err) => {
    console.error('Worker bootstrap failed:', err);
    process.exit(1);
  });
}

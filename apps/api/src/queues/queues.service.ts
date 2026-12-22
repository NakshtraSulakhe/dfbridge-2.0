import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Queue, type JobsOptions } from 'bullmq';
import Redis from 'ioredis';
import type { BullQueueName } from '@dfbridge/shared-types';

export const BULL_QUEUES: readonly BullQueueName[] = [
  'lead-imports',
  'exports',
  'notifications',
  'reports',
  'payroll',
  'incentives',
  'transcription',
  'pdf-generation',
  'reconciliation',
] as const;

@Injectable()
export class QueuesService implements OnModuleDestroy {
  private readonly logger = new Logger(QueuesService.name);
  private readonly redis: Redis;
  private readonly queues = new Map<BullQueueName, Queue>();

  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || '127.0.0.1',
      port: Number(process.env.REDIS_PORT || 6379),
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number(process.env.REDIS_DB || 0),
      maxRetriesPerRequest: null,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    this.redis.on('error', (err) => {
      this.logger.warn(`Redis connection warning: ${err.message}`);
    });

    const connection = {
      host: process.env.REDIS_HOST || '127.0.0.1',
      port: Number(process.env.REDIS_PORT || 6379),
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number(process.env.REDIS_DB || 0),
    };

    for (const name of BULL_QUEUES) {
      this.queues.set(
        name,
        new Queue(name, {
          connection,
          defaultJobOptions: {
            attempts: 5,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: { count: 500, age: 86400 },
            removeOnFail: { count: 1000 },
          },
        }),
      );
    }
  }

  getQueue(name: BullQueueName): Queue {
    const q = this.queues.get(name);
    if (!q) throw new Error(`Unknown queue: ${name}`);
    return q;
  }

  async enqueue<T extends Record<string, unknown>>(
    queueName: BullQueueName,
    jobName: string,
    payload: T,
    idempotencyKey?: string,
    opts?: JobsOptions,
  ) {
    const queue = this.getQueue(queueName);
    const jobId = idempotencyKey ? `${jobName}:${idempotencyKey}` : undefined;
    return queue.add(jobName, payload, { ...opts, jobId });
  }

  async checkRedisHealth(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const start = Date.now();
    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }
      const pong = await this.redis.ping();
      return { ok: pong === 'PONG', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Redis unavailable',
      };
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(Array.from(this.queues.values()).map((q) => q.close()));
    this.redis.disconnect();
  }
}

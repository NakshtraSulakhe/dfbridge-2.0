import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WORKER_QUEUE_CONFIGS, getRedisConnectionOptions } from './queues.config';

describe('Worker Configuration', () => {
  it('registers all 9 required BullMQ queues', () => {
    const names = WORKER_QUEUE_CONFIGS.map((q) => q.name);
    assert.deepEqual(names, [
      'lead-imports',
      'exports',
      'notifications',
      'reports',
      'payroll',
      'incentives',
      'transcription',
      'pdf-generation',
      'reconciliation',
    ]);
  });

  it('provides Redis connection options with maxRetriesPerRequest=null for BullMQ', () => {
    const opts = getRedisConnectionOptions();
    assert.equal(opts.maxRetriesPerRequest, null);
    assert.equal(typeof opts.port, 'number');
  });
});

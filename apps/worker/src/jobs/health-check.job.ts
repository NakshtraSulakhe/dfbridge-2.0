import type { Job } from 'bullmq';

export interface HealthCheckJobPayload {
  requestedAt: string;
  source: string;
}

export async function processHealthCheckJob(job: Job<HealthCheckJobPayload>) {
  return {
    ok: true,
    jobId: job.id,
    queue: job.queueName,
    source: job.data?.source ?? 'unknown',
    processedAt: new Date().toISOString(),
  };
}

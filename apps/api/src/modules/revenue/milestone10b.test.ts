import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { closePool } from '@dfbridge/database';
import { RevenueService } from './revenue.service';

describe('Milestone 10B — Revenue Dashboard & Calculation Engine', () => {
  it('1. converts USD and INR using fx_rates.usd_inr with 2-decimal precision', () => {
    const service = new RevenueService();
    assert.equal(service.toUsd(100, 'USD', 83), 100);
    assert.equal(service.toUsd(8300, 'INR', 83), 100);
    assert.equal(service.toUsd(1000, 'INR', 83.5), 11.98);
  });

  it('2. enforces RBAC, sales ownership scoping, and returns allocated/generated/pending USD', async () => {
    const service = new RevenueService();

    await assert.rejects(
      () => service.getDashboard({ id: 10, role: 'agent' } as any, {}),
      ForbiddenException,
    );

    const adminDash = await service.getDashboard({ id: 1, role: 'admin' } as any, {});
    assert.ok(adminDash.fx_usd_inr > 0);
    assert.ok(typeof adminDash.totals.allocated_usd === 'number');
    assert.ok(typeof adminDash.totals.generated_usd === 'number');
    assert.ok(typeof adminDash.totals.pending_usd === 'number');
    assert.ok(Array.isArray(adminDash.campaigns));

    const unassignedSdr = await service.getDashboard({ id: 999999, role: 'sdr' } as any, {});
    assert.equal(unassignedSdr.campaigns.length, 0);
    assert.equal(unassignedSdr.totals.allocated_usd, 0);

    await closePool().catch(() => {});
  });
});

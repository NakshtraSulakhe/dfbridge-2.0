import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { closePool, getPool } from '@dfbridge/database';
import { RevenueCalculationService } from './revenue-calculation.service';
import { RevenueService } from './revenue.service';
import { SalesHierarchyService } from '../sales/hierarchy/sales-hierarchy.service';

describe('Milestone 10B — Revenue Dashboard & Calculation Engine', () => {
  const calc = new RevenueCalculationService();
  const service = new RevenueService(calc, new SalesHierarchyService());

  it('1. FX conversion & 2-decimal rounding parity (USD/INR, -0, half-away-from-zero)', () => {
    assert.equal(calc.toUsd(100, 'USD', 92.42), 100);
    assert.equal(calc.toUsd(9242, 'INR', 92.42), 100);
    assert.equal(calc.toUsd(1000, 'INR', 83.5), 11.98);
    assert.equal(calc.toInr(100, 'USD', 92.42), 9242);
    assert.equal(calc.toInr(500, 'INR', 92.42), 500);
    assert.equal(calc.round2(-0), 0);
    assert.equal(calc.round2(1.005), 1.01);
  });

  it('2. Legacy PHP vs NestJS numerical parity fixture (multi-campaign, multi-CPL, USD + INR)', () => {
    // Synthetic fixture mirroring PHP getSalesRevenueProgress() + revenue-dashboard.php:
    // FX: 1 USD = 90.00 INR
    // Camp A: CPL = $25 USD, total_leads = 100, approved (Qualified) = 30, rejected (Disqualified) = 10, accepted = 25
    // Camp B: CPL = ₹900 INR, total_leads = 50, approved = 60, rejected = 5, accepted = 40 (over-delivered!)
    // Camp C: CPL = $0 USD (zero CPL), total_leads = 20, approved = 10, rejected = 2, accepted = 5
    // Camp D: CPL = $-15 (negative guard), total_leads = 10, approved = 2, rejected = 0, accepted = 1
    const usdInr = 90.0;

    const campA = calc.computeCampaignCplMetrics(
      { cpl: 25, cplCurrency: 'USD', totalLeads: 100, approved: 30, rejected: 10, accepted: 25 },
      usdInr,
    );
    assert.equal(campA.allocated_usd, 2500);
    assert.equal(campA.generated_usd, 1000); // 25 * (30 + 10)
    assert.equal(campA.pending_usd, 1500);   // max(0, 2500 - 1000)
    assert.equal(campA.accepted_revenue_usd, 625);
    assert.equal(campA.accepted_revenue_inr, 56250);

    const campB = calc.computeCampaignCplMetrics(
      { cpl: 900, cplCurrency: 'INR', totalLeads: 50, approved: 60, rejected: 5, accepted: 40 },
      usdInr,
    );
    // PHP: allocated = 900 * 50 = 45000 INR -> 500 USD; generated = 900 * 65 = 58500 INR -> 650 USD; pending = max(0, 500 - 650) = 0
    assert.equal(campB.allocated_native, 45000);
    assert.equal(campB.generated_native, 58500);
    assert.equal(campB.allocated_usd, 500);
    assert.equal(campB.generated_usd, 650);
    assert.equal(campB.pending_usd, 0);
    assert.equal(campB.accepted_revenue_native, 36000);
    assert.equal(campB.accepted_revenue_usd, 400);

    const campC = calc.computeCampaignCplMetrics(
      { cpl: 0, cplCurrency: 'USD', totalLeads: 20, approved: 10, rejected: 2, accepted: 5 },
      usdInr,
    );
    assert.equal(campC.allocated_usd, 0);
    assert.equal(campC.generated_usd, 0);
    assert.equal(campC.pending_usd, 0);

    const campD = calc.computeCampaignCplMetrics(
      { cpl: -15, cplCurrency: 'USD', totalLeads: 10, approved: 2, rejected: 0, accepted: 1 },
      usdInr,
    );
    assert.equal(campD.cpl, 0);
    assert.equal(campD.allocated_usd, 0);
    assert.equal(campD.generated_usd, 0);
    assert.equal(campD.pending_usd, 0);
  });

  it('3. Date-range boundaries in America/New_York converted to UTC', () => {
    const winterDate = new Date('2026-01-15T15:00:00Z'); // EST (UTC-5)
    const today = calc.resolveDashboardRange({ rangePreset: 'today', now: winterDate });
    assert.equal(today.startDate, '2026-01-15');
    assert.equal(today.endDate, '2026-01-15');
    assert.equal(today.startUtc, '2026-01-15 05:00:00');
    assert.equal(today.endUtc, '2026-01-16 04:59:59');

    const summerDate = new Date('2026-07-15T15:00:00Z'); // EDT (UTC-4)
    const thisMonth = calc.resolveDashboardRange({ rangePreset: 'this_month', now: summerDate });
    assert.equal(thisMonth.startDate, '2026-07-01');
    assert.equal(thisMonth.endDate, '2026-07-31');
    assert.equal(thisMonth.startUtc, '2026-07-01 04:00:00');
    assert.equal(thisMonth.endUtc, '2026-08-01 03:59:59');

    const customSwapped = calc.resolveDashboardRange({
      rangePreset: 'custom',
      dateFrom: '2026-12-20',
      dateTo: '2026-12-01',
    });
    assert.equal(customSwapped.startDate, '2026-12-01');
    assert.equal(customSwapped.endDate, '2026-12-20');

    const overall = calc.resolveDashboardRange({ rangePreset: 'overall' });
    assert.equal(overall.startDate, '1970-01-01');
    assert.equal(overall.endDate, '2999-12-31');
  });

  it('4. Role authorization, sales ownership scoping, and cross-client / cross-vendor IDOR protection', async () => {
    // Denied roles
    for (const role of ['operations_agent', 'operations_manager', 'qa_agent', 'client_admin', 'vendor_user']) {
      await assert.rejects(
        () => service.getDashboard({ id: 10, role } as any, {}),
        ForbiddenException,
      );
    }

    // Global roles allowed
    const adminDash = await service.getDashboard(
      { id: 1, role: 'admin', permissions: ['*'] } as any,
      { rangePreset: 'overall', limit: 10 },
    );
    assert.equal(adminDash.scope, 'global');
    assert.ok(adminDash.fx_usd_inr > 0);
    assert.ok(typeof adminDash.totals.allocated_usd === 'number');
    assert.ok(typeof adminDash.totals.generated_usd === 'number');
    assert.ok(typeof adminDash.totals.pending_usd === 'number');
    assert.ok(Array.isArray(adminDash.campaigns));
    assert.ok(Array.isArray(adminDash.clients));

    // Unassigned SDR gets empty dataset & zero totals (and no payroll PII)
    const unassignedSdr = await service.getDashboard({ id: 999999, role: 'sdr' } as any, {});
    assert.equal(unassignedSdr.scope, 'sales_scoped');
    assert.equal(unassignedSdr.campaigns.length, 0);
    assert.equal(unassignedSdr.totals.allocated_usd, 0);
    assert.equal(unassignedSdr.payroll_summary.length, 0);

    // Cross-client IDOR blocked for SDR / Sales Manager
    await assert.rejects(
      () => service.getDashboard({ id: 999999, role: 'sdr' } as any, { clientId: 1 }),
      ForbiddenException,
    );

    // Agent ROI denied for SDR / operations_agent
    await assert.rejects(
      () => service.getAgentRoi({ id: 10, role: 'sdr' } as any, {}),
      ForbiddenException,
    );
    const adminRoi = await service.getAgentRoi({ id: 1, role: 'admin' } as any, { month: '2026-12' });
    assert.equal(adminRoi.month, '2026-12');
    assert.ok(Array.isArray(adminRoi.items));

    // Vendor Revenue: cross-vendor IDOR blocked
    await assert.rejects(
      () =>
        service.getVendorRevenue(
          { id: 50, role: 'vendor_admin', vendorId: 1 } as any,
          { vendorId: 2 },
        ),
      ForbiddenException,
    );
    const adminVendor = await service.getVendorRevenue({ id: 1, role: 'admin' } as any, {});
    assert.equal(adminVendor.billable_status, 'Accepted');
    assert.ok(Array.isArray(adminVendor.campaigns));

    await closePool().catch(() => {});
  });
});

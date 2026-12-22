'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Select,
  StatCard,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

function currentMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function fmtMoney(val: number | null | undefined, currency = 'USD'): string {
  const num = Number(val ?? 0);
  const sym = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : `${currency} `;
  return `${sym}${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function RevenueDashboardPage() {
  const { data: authData } = useAuthUser();
  const [rangePreset, setRangePreset] = useState('this_month');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [month, setMonth] = useState(currentMonthStr);
  const [currency, setCurrency] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('generated_usd');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const queryString = useMemo(() => {
    const qs = new URLSearchParams();
    qs.set('range_preset', rangePreset);
    if (rangePreset === 'custom') {
      if (dateFrom) qs.set('date_from', dateFrom);
      if (dateTo) qs.set('date_to', dateTo);
    }
    if (month) qs.set('month', month);
    if (currency !== 'ALL') qs.set('currency', currency);
    if (search.trim()) qs.set('q', search.trim());
    qs.set('sort_by', sortBy);
    qs.set('sort_dir', sortDir);
    qs.set('page', String(page));
    qs.set('limit', '15');
    return qs.toString();
  }, [rangePreset, dateFrom, dateTo, month, currency, search, sortBy, sortDir, page]);

  const { data, isLoading, isError, error } = useQuery<any>({
    queryKey: ['revenue-dashboard', queryString],
    queryFn: () => apiFetch(`/revenue/dashboard?${queryString}`),
    enabled: Boolean(authData?.user),
  });

  if (!authData?.user) {
    return <LoadingState label="Loading session..." />;
  }

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setRangePreset('this_month');
    setDateFrom('');
    setDateTo('');
    setMonth(currentMonthStr());
    setCurrency('ALL');
    setSearch('');
    setSortBy('generated_usd');
    setSortDir('desc');
    setPage(1);
  };

  const totals = data?.totals ?? {};
  const isGlobal = data?.scope === 'global';
  const pagination = data?.campaigns_pagination ?? { page: 1, total_pages: 1, total: 0 };
  const dailyTrends: any[] = data?.trends?.daily ?? [];
  const maxTrendUsd = Math.max(
    1,
    ...dailyTrends.map((d) => Math.max(Number(d.cpl_revenue_usd ?? 0), Number(d.accepted_revenue_usd ?? 0))),
  );

  return (
    <AppShell user={authData.user}>
      <div className="space-y-6">
        <PageHeader
          title="Revenue Dashboard"
          subtitle="Monitor CPL allocated/generated/pending revenue, accepted billable revenue, payroll cost, and ROI."
          actions={
            <div className="flex flex-wrap gap-2">
              <Link href="/revenue/agent-roi">
                <Button variant="secondary" size="sm">Agent ROI</Button>
              </Link>
              <Link href="/revenue/vendors">
                <Button variant="secondary" size="sm">Vendor Revenue</Button>
              </Link>
            </div>
          }
        />

        {/* Sub-navigation */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ft-border)] pb-3">
          <Link href="/revenue">
            <Badge variant="primary">Dashboard</Badge>
          </Link>
          <Link href="/revenue/agent-roi">
            <Badge variant="default">Agent ROI</Badge>
          </Link>
          <Link href="/revenue/vendors">
            <Badge variant="default">Vendor Revenue</Badge>
          </Link>
          {data?.range && (
            <span className="ml-auto text-xs text-[var(--ft-text-muted)]">
              Window: {data.range.start_date} to {data.range.end_date} ({data.range.timezone}) · FX 1 USD = ₹{data.fx_usd_inr}
            </span>
          )}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Range Preset</label>
                <Select
                  value={rangePreset}
                  onChange={(e) => {
                    setRangePreset(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="today">Today</option>
                  <option value="this_month">This Month</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="last_week">Last Week</option>
                  <option value="overall">Overall</option>
                  <option value="custom">Custom Range</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Start Date</label>
                <Input
                  type="date"
                  value={rangePreset === 'custom' ? dateFrom : (data?.range?.start_date ?? '')}
                  disabled={rangePreset !== 'custom'}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">End Date</label>
                <Input
                  type="date"
                  value={rangePreset === 'custom' ? dateTo : (data?.range?.end_date ?? '')}
                  disabled={rangePreset !== 'custom'}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Payroll Month</label>
                <Input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Currency</label>
                <Select
                  value={currency}
                  onChange={(e) => {
                    setCurrency(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="ALL">All Currencies</option>
                  <option value="USD">USD</option>
                  <option value="INR">INR</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--ft-text-muted)]">Search</label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Campaign / Client..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Reset
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <LoadingState label="Loading revenue analytics..." />
        ) : isError || !data ? (
          <ErrorState
            message={
              (error as Error)?.message ||
              'Failed to load revenue dashboard. Verify permissions or try again.'
            }
          />
        ) : (
          <>
            {/* CPL Revenue Progress KPIs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="CPL Allocated (USD)"
                value={fmtMoney(totals.allocated_usd, 'USD')}
                subtext="Campaign CPL × Target Leads"
              />
              <StatCard
                label="CPL Generated (USD)"
                value={fmtMoney(totals.generated_usd, 'USD')}
                subtext={`${Number(totals.total_approved ?? 0).toLocaleString()} Qualified + ${Number(totals.total_rejected ?? 0).toLocaleString()} Disqualified`}
              />
              <StatCard
                label="CPL Pending (USD)"
                value={fmtMoney(totals.pending_usd, 'USD')}
                subtext="max(0, Allocated − Generated)"
              />
              <StatCard
                label="Accepted Revenue"
                value={fmtMoney(totals.primary_value, totals.primary_currency || 'USD')}
                subtext={`${fmtMoney(totals.accepted_revenue_inr, 'INR')} · ${Number(totals.total_accepted ?? 0).toLocaleString()} Accepted`}
              />
            </div>

            {/* Global Cost & ROI KPIs */}
            {isGlobal && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Salary (Net)"
                  value={fmtMoney(totals.total_salary_net_inr, 'INR')}
                  subtext={`Payslips for ${data.month}`}
                />
                <StatCard
                  label="Total Incentives"
                  value={fmtMoney(totals.total_incentives_inr, 'INR')}
                  subtext="From HR Payslip earnings"
                />
                <StatCard
                  label="Manual Expenses"
                  value={fmtMoney(totals.manual_expenses_inr, 'INR')}
                  subtext="Within selected date window"
                />
                <StatCard
                  label="Overall ROI (Rev ÷ Payroll)"
                  value={totals.roi_overall_x !== null ? `${Number(totals.roi_overall_x).toFixed(2)}x` : '—'}
                  subtext={
                    totals.roi_overall_pct !== null
                      ? `${totals.roi_overall_pct >= 0 ? '+' : ''}${Number(totals.roi_overall_pct).toFixed(1)}% vs payroll`
                      : 'No payroll data for month'
                  }
                />
              </div>
            )}

            {/* Currency Breakdown & Revenue Trends */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Revenue by Currency</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(data.currency_breakdown ?? []).length === 0 ? (
                    <EmptyState title="No currency data" description="No campaigns matched the active filters." />
                  ) : (
                    (data.currency_breakdown ?? []).map((b: any) => (
                      <div
                        key={b.currency}
                        className="flex items-center justify-between rounded-lg border border-[var(--ft-border)] p-3"
                      >
                        <div>
                          <div className="font-semibold">{b.currency}</div>
                          <div className="text-xs text-[var(--ft-text-muted)]">
                            {Number(b.accepted_leads ?? 0).toLocaleString()} Accepted leads
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold">{fmtMoney(b.generated, b.currency)}</div>
                          <div className="text-xs text-[var(--ft-text-muted)]">
                            Accepted: {fmtMoney(b.accepted_revenue, b.currency)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Daily Revenue Trend (USD)</CardTitle>
                </CardHeader>
                <CardContent>
                  {dailyTrends.length === 0 ? (
                    <EmptyState title="No trend activity" description="No leads recorded in this date window." />
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {dailyTrends.slice(-14).map((t: any) => {
                        const cplPct = Math.min(100, Math.round((Number(t.cpl_revenue_usd ?? 0) / maxTrendUsd) * 100));
                        return (
                          <div key={t.date} className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span className="font-medium">{t.date}</span>
                              <span className="text-[var(--ft-text-muted)]">
                                CPL: {fmtMoney(t.cpl_revenue_usd, 'USD')} ({t.cpl_leads} leads) · Accepted: {fmtMoney(t.accepted_revenue_usd, 'USD')}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ft-surface-alt)]">
                              <div
                                className="h-full rounded-full bg-[var(--ft-primary)]"
                                style={{ width: `${cplPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Client-wise Revenue */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Client-wise Revenue</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {(data.clients ?? []).length === 0 ? (
                  <EmptyState title="No client revenue" description="No client records match the current scope and filters." />
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                        <th className="py-2 pr-3">Client</th>
                        <th className="py-2 pr-3">Currency</th>
                        <th className="py-2 pr-3 text-right">Qualified + Disqualified</th>
                        <th className="py-2 pr-3 text-right">Accepted</th>
                        <th className="py-2 pr-3 text-right">Allocated (USD)</th>
                        <th className="py-2 pr-3 text-right">Generated (USD)</th>
                        <th className="py-2 text-right">Pending (USD)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.clients ?? []).slice(0, 15).map((cl: any) => (
                        <tr key={`${cl.client_code}-${cl.currency}`} className="border-b border-[var(--ft-border)]">
                          <td className="py-2 pr-3 font-medium">
                            {cl.client_name}
                            {cl.client_code ? (
                              <span className="ml-2 text-xs text-[var(--ft-text-muted)]">({cl.client_code})</span>
                            ) : null}
                          </td>
                          <td className="py-2 pr-3"><Badge variant="default">{cl.currency}</Badge></td>
                          <td className="py-2 pr-3 text-right">{Number(cl.approved_rejected ?? 0).toLocaleString()}</td>
                          <td className="py-2 pr-3 text-right">{Number(cl.billable ?? 0).toLocaleString()}</td>
                          <td className="py-2 pr-3 text-right">{fmtMoney(cl.allocated_usd, 'USD')}</td>
                          <td className="py-2 pr-3 text-right font-semibold">{fmtMoney(cl.generated_usd, 'USD')}</td>
                          <td className="py-2 text-right">{fmtMoney(cl.pending_usd, 'USD')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            {/* Campaign-wise Revenue Breakdown */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Campaign Revenue Breakdown ({pagination.total} campaigns)
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {(data.campaigns ?? []).length === 0 ? (
                  <EmptyState title="No campaigns found" description="Try clearing search or date filters." />
                ) : (
                  <>
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                          <th className="cursor-pointer py-2 pr-3" onClick={() => toggleSort('campaign_name')}>
                            Campaign {sortBy === 'campaign_name' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                          </th>
                          <th className="py-2 pr-3">Client</th>
                          <th className="cursor-pointer py-2 pr-3 text-right" onClick={() => toggleSort('cpl')}>
                            CPL
                          </th>
                          <th className="cursor-pointer py-2 pr-3 text-right" onClick={() => toggleSort('total_leads')}>
                            Target
                          </th>
                          <th className="cursor-pointer py-2 pr-3 text-right" onClick={() => toggleSort('approved_count')}>
                            Qual + Disq
                          </th>
                          <th className="cursor-pointer py-2 pr-3 text-right" onClick={() => toggleSort('accepted_count')}>
                            Accepted
                          </th>
                          <th className="cursor-pointer py-2 pr-3 text-right" onClick={() => toggleSort('allocated_usd')}>
                            Allocated (USD)
                          </th>
                          <th className="cursor-pointer py-2 pr-3 text-right" onClick={() => toggleSort('generated_usd')}>
                            Generated (USD)
                          </th>
                          <th className="cursor-pointer py-2 text-right" onClick={() => toggleSort('pending_usd')}>
                            Pending (USD)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(data.campaigns ?? []).map((c: any) => (
                          <tr key={c.campaign_id} className="border-b border-[var(--ft-border)]">
                            <td className="py-2 pr-3 font-medium">
                              <div>{c.campaign_name}</div>
                              <div className="text-xs text-[var(--ft-text-muted)]">{c.campaign_code || '—'}</div>
                            </td>
                            <td className="py-2 pr-3">
                              <Badge variant="default">{c.client_code || '—'}</Badge>
                            </td>
                            <td className="py-2 pr-3 text-right">
                              {c.cpl} {c.cpl_currency}
                            </td>
                            <td className="py-2 pr-3 text-right">{Number(c.total_leads ?? 0).toLocaleString()}</td>
                            <td className="py-2 pr-3 text-right">
                              {Number((c.approved_count ?? 0) + (c.rejected_count ?? 0)).toLocaleString()}
                            </td>
                            <td className="py-2 pr-3 text-right">{Number(c.accepted_count ?? 0).toLocaleString()}</td>
                            <td className="py-2 pr-3 text-right">{fmtMoney(c.allocated_usd, 'USD')}</td>
                            <td className="py-2 pr-3 text-right font-semibold">{fmtMoney(c.generated_usd, 'USD')}</td>
                            <td className="py-2 text-right">{fmtMoney(c.pending_usd, 'USD')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ft-text-muted)]">
                      <span>
                        Page {pagination.page} of {pagination.total_pages}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={page >= pagination.total_pages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Payroll & Agent ROI Summary (Global roles only) */}
            {isGlobal && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Payroll Summary ({data.month})</CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    {(data.payroll_summary ?? []).length === 0 ? (
                      <EmptyState title="No payslips" description="No payslips generated for this month." />
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                            <th className="py-2 pr-3">Employee</th>
                            <th className="py-2 pr-3 text-right">Net</th>
                            <th className="py-2 text-right">Incentives</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(data.payroll_summary ?? []).slice(0, 10).map((p: any) => (
                            <tr key={p.user_id} className="border-b border-[var(--ft-border)]">
                              <td className="py-2 pr-3">
                                <div className="font-medium">{p.full_name}</div>
                                <div className="text-xs text-[var(--ft-text-muted)]">{p.job_title}</div>
                              </td>
                              <td className="py-2 pr-3 text-right">{fmtMoney(p.net_inr, 'INR')}</td>
                              <td className="py-2 text-right">{fmtMoney(p.incentives_inr, 'INR')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-base">Agent ROI Summary</CardTitle>
                    <Link href="/revenue/agent-roi">
                      <Button variant="secondary" size="sm">Open Details</Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    {(data.agent_roi_summary ?? []).length === 0 ? (
                      <EmptyState title="No agent ROI rows" description="No accepted leads in this date window." />
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--ft-border)] text-xs text-[var(--ft-text-muted)]">
                            <th className="py-2 pr-3">Agent</th>
                            <th className="py-2 pr-3 text-right">Accepted</th>
                            <th className="py-2 pr-3 text-right">Rev (INR)</th>
                            <th className="py-2 text-right">ROI</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(data.agent_roi_summary ?? []).map((a: any) => (
                            <tr key={a.agent_id} className="border-b border-[var(--ft-border)]">
                              <td className="py-2 pr-3 font-medium">{a.agent_name}</td>
                              <td className="py-2 pr-3 text-right">{a.billable}</td>
                              <td className="py-2 pr-3 text-right">{fmtMoney(a.revenue_inr, 'INR')}</td>
                              <td className="py-2 text-right">
                                {a.roi_x !== null ? (
                                  <Badge variant={a.roi_x >= 1 ? 'success' : 'warning'}>{a.roi_x.toFixed(2)}x</Badge>
                                ) : (
                                  '—'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

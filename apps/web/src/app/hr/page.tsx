'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Network,
  PieChart,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DatePicker,
  PageHeader,
  StatCard,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';
import { hrmsService } from '@/services/hrms.service';

type DateRangePreset = 'today' | 'yesterday' | 'monthly' | 'custom';

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default function HrmsOverviewPage() {
  const auth = useAuthUser();
  const enabled = !!auth.data?.user;

  const todayStr = useMemo(() => toIsoDate(new Date()), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toIsoDate(d);
  }, []);
  const monthStartStr = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    return toIsoDate(d);
  }, []);

  const [preset, setPreset] = useState<DateRangePreset>('today');
  const [customFrom, setCustomFrom] = useState(monthStartStr);
  const [customTo, setCustomTo] = useState(todayStr);

  const { targetDate, fromDate, toDate, rangeLabel } = useMemo(() => {
    if (preset === 'yesterday') {
      return {
        targetDate: yesterdayStr,
        fromDate: yesterdayStr,
        toDate: yesterdayStr,
        rangeLabel: `Yesterday (${yesterdayStr})`,
      };
    }
    if (preset === 'monthly') {
      return {
        targetDate: todayStr,
        fromDate: monthStartStr,
        toDate: todayStr,
        rangeLabel: `This Month (${monthStartStr} → ${todayStr})`,
      };
    }
    if (preset === 'custom') {
      const f = customFrom || todayStr;
      const t = customTo || todayStr;
      return {
        targetDate: t,
        fromDate: f,
        toDate: t,
        rangeLabel: `Custom (${f} → ${t})`,
      };
    }
    return {
      targetDate: todayStr,
      fromDate: todayStr,
      toDate: todayStr,
      rangeLabel: `Today (${todayStr})`,
    };
  }, [preset, todayStr, yesterdayStr, monthStartStr, customFrom, customTo]);

  const allEmpQuery = useQuery({
    queryKey: ['hrms', 'employees', 'analytics'],
    queryFn: () => hrmsService.listEmployees({ page: 1, perPage: 100 }),
    enabled,
  });

  const activeEmpQuery = useQuery({
    queryKey: ['hrms', 'employees', 'active'],
    queryFn: () => hrmsService.listEmployees({ page: 1, perPage: 1, status: 'active' }),
    enabled,
  });

  const attendanceSummaryQuery = useQuery({
    queryKey: ['hrms', 'attendance', 'summary', targetDate, fromDate, toDate],
    queryFn: () =>
      apiFetch<Record<string, unknown>>(
        `/hrms/attendance/summary?date=${encodeURIComponent(targetDate)}&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`,
      ).catch(() => ({})),
    enabled,
  });

  const deptQuery = useQuery({
    queryKey: ['hrms', 'departments'],
    queryFn: () => hrmsService.listDepartments(),
    enabled,
  });

  const teamsQuery = useQuery({
    queryKey: ['hrms', 'teams'],
    queryFn: () => hrmsService.listTeams(),
    enabled,
  });

  const leavesQuery = useQuery({
    queryKey: ['hrms', 'leaves', 'overview'],
    queryFn: () =>
      apiFetch<Array<Record<string, unknown>>>('/hrms/leaves').catch(() => []),
    enabled,
  });

  const holidaysQuery = useQuery({
    queryKey: ['hrms', 'holidays', 'overview'],
    queryFn: () =>
      apiFetch<Array<Record<string, unknown>>>('/hrms/holidays').catch(() => []),
    enabled,
  });

  if (auth.isLoading) return <LoadingState label="Loading HRMS..." />;
  if (!auth.data?.user) return null;

  const summary = (attendanceSummaryQuery.data || {}) as Record<string, unknown>;
  const presentCount = Number(summary.present ?? summary.presentCount ?? 0);
  const absentCount = Number(summary.absent ?? summary.absentCount ?? 0);
  const lateCount = Number(summary.late ?? summary.lateCount ?? 0);
  const onLeaveCount = Number(summary.onLeave ?? summary.leave ?? 0);

  const pendingLeaves = (leavesQuery.data || []).filter(
    (l) => String(l.status || '').toLowerCase() === 'pending',
  ).length;

  const upcomingHolidays = (holidaysQuery.data || [])
    .filter((h) => String(h.holiday_date || h.date || '') >= todayStr)
    .slice(0, 5);

  const totalEmployees = allEmpQuery.data?.meta.total ?? 0;
  const activeEmployees = activeEmpQuery.data?.meta.total ?? 0;
  const inactiveEmployees = Math.max(0, totalEmployees - activeEmployees);
  const activePct = totalEmployees > 0 ? Math.round((activeEmployees / totalEmployees) * 100) : 0;

  // Compute real department headcounts from employee list
  const deptCountsMap = new Map<string, number>();
  for (const emp of allEmpQuery.data?.items || []) {
    const deptName = (emp.department || 'Unassigned').trim() || 'Unassigned';
    deptCountsMap.set(deptName, (deptCountsMap.get(deptName) || 0) + 1);
  }
  const deptStats = (deptQuery.data || [])
    .map((d) => ({
      id: d.id,
      name: d.name,
      count: deptCountsMap.get(d.name) || 0,
    }))
    .sort((a, b) => b.count - a.count);

  const maxDeptCount = Math.max(1, ...deptStats.map((d) => d.count));

  const ringRadius = 42;
  const ringCirc = 2 * Math.PI * ringRadius;
  const activeStroke = (activePct / 100) * ringCirc;

  return (
    <AppShell user={auth.data.user}>
      <div className="w-full space-y-6">
        <div className="ft-animate-fade-up">
          <PageHeader
            title="HRMS Executive Analytics"
            subtitle={`Workforce, attendance & payroll snapshot — ${rangeLabel}`}
            actions={
              <div className="flex flex-wrap gap-2">
                <Link href="/hr/employees">
                  <Button variant="primary" size="sm">
                    Employee Directory
                  </Button>
                </Link>
                <Link href="/hr/organization">
                  <Button variant="outline" size="sm">
                    Org Structure
                  </Button>
                </Link>
              </div>
            }
          />
        </div>

        {/* Date Filter Bar */}
        <Card className="w-full min-w-0 ft-animate-fade-up ft-stagger-1">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="sm"
                  variant={preset === opt.id ? 'primary' : 'outline'}
                  onClick={() => setPreset(opt.id)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            {preset === 'custom' ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40">
                  <DatePicker
                    value={customFrom}
                    onChange={(v) => setCustomFrom(v)}
                    clearable={false}
                  />
                </div>
                <span className="text-xs text-[var(--ft-text-muted)]">to</span>
                <div className="w-40">
                  <DatePicker
                    value={customTo}
                    onChange={(v) => setCustomTo(v)}
                    clearable={false}
                  />
                </div>
              </div>
            ) : (
              <Badge variant="info">{rangeLabel}</Badge>
            )}
          </CardContent>
        </Card>

        {(allEmpQuery.isError || deptQuery.isError) && (
          <ErrorState message="Failed to load HRMS overview metrics." />
        )}

        {/* Primary KPI Row */}
        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Link href="/hr/employees" className="block min-w-0 ft-animate-fade-up ft-stagger-1">
            <div className="ft-card-interactive rounded-[var(--ft-radius)]">
              <StatCard
                label="Total Employees"
                value={totalEmployees || '—'}
                accentColor="primary"
                icon={<Users className="h-5 w-5" />}
              />
            </div>
          </Link>

          <Link href="/hr/employees?status=active" className="block min-w-0 ft-animate-fade-up ft-stagger-2">
            <div className="ft-card-interactive rounded-[var(--ft-radius)]">
              <StatCard
                label="Active Employees"
                value={activeEmployees || '—'}
                accentColor="accent"
                icon={<UserCheck className="h-5 w-5" />}
              />
            </div>
          </Link>

          <Link href="/hr/attendance" className="block min-w-0 ft-animate-fade-up ft-stagger-3">
            <div className="ft-card-interactive rounded-[var(--ft-radius)]">
              <StatCard
                label="Present"
                value={presentCount}
                accentColor="accent"
                icon={<CheckCircle2 className="h-5 w-5" />}
              />
            </div>
          </Link>

          <Link href="/hr/attendance" className="block min-w-0 ft-animate-fade-up ft-stagger-4">
            <div className="ft-card-interactive rounded-[var(--ft-radius)]">
              <StatCard
                label="Absent"
                value={absentCount}
                accentColor="secondary"
                icon={<UserX className="h-5 w-5" />}
              />
            </div>
          </Link>

          <Link href="/hr/attendance" className="block min-w-0 ft-animate-fade-up ft-stagger-3">
            <div className="ft-card-interactive rounded-[var(--ft-radius)]">
              <StatCard
                label="Late / On Leave"
                value={`${lateCount} / ${onLeaveCount}`}
                accentColor="secondary"
                icon={<Clock className="h-5 w-5" />}
              />
            </div>
          </Link>

          <Link href="/hr/leaves" className="block min-w-0 ft-animate-fade-up ft-stagger-4">
            <div className="ft-card-interactive rounded-[var(--ft-radius)]">
              <StatCard
                label="Pending Leaves"
                value={pendingLeaves}
                accentColor="primary"
                icon={<Calendar className="h-5 w-5" />}
              />
            </div>
          </Link>
        </div>

        {/* Analytics Row: Department Headcount + Workforce Donut */}
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="w-full min-w-0 lg:col-span-7 ft-animate-fade-up ft-stagger-2">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[var(--ft-accent)]" />
                  Department Headcount Distribution
                </span>
                <Badge variant="info">{deptStats.length} Departments</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {deptStats.length === 0 ? (
                <div className="text-xs text-[var(--ft-text-muted)]">
                  No department records available.
                </div>
              ) : (
                deptStats.slice(0, 7).map((dept, idx) => {
                  const pct = Math.max(4, Math.round((dept.count / maxDeptCount) * 100));
                  const barColors = [
                    'bg-[var(--ft-accent)]',
                    'bg-[var(--ft-primary)]',
                    'bg-[var(--ft-secondary)]',
                  ];
                  const barColor = barColors[idx % barColors.length];
                  return (
                    <div key={dept.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--ft-text)]">{dept.name}</span>
                        <span className="font-mono text-[11px] font-semibold text-[var(--ft-text-muted)]">
                          {dept.count} {dept.count === 1 ? 'member' : 'members'}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ft-surface)] shadow-[var(--ft-inset-shadow)]">
                        <div
                          className={`h-full rounded-full ft-bar-fill ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="w-full min-w-0 lg:col-span-5 ft-animate-fade-up ft-stagger-3">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-[var(--ft-primary)]" />
                  Workforce Activity Ratio
                </span>
                <Badge variant="success">{activePct}% Active</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center gap-5 sm:flex-row">
              <div className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full bg-[var(--ft-surface)] shadow-[var(--ft-card-shadow)]">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--ft-border-color)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--ft-accent)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${activeStroke} ${ringCirc}`}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute text-center">
                  <div className="text-lg font-bold text-[var(--ft-text)]">{activePct}%</div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--ft-text-muted)]">
                    Active
                  </div>
                </div>
              </div>

              <div className="w-full space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-[var(--ft-radius-sm)] bg-[var(--ft-surface)] px-3 py-2 shadow-[var(--ft-inset-shadow)]">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--ft-accent)]" />
                    Active Workforce
                  </span>
                  <span className="font-bold">{activeEmployees}</span>
                </div>
                <div className="flex items-center justify-between rounded-[var(--ft-radius-sm)] bg-[var(--ft-surface)] px-3 py-2 shadow-[var(--ft-inset-shadow)]">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--ft-secondary)]" />
                    Inactive / Offboarded
                  </span>
                  <span className="font-bold">{inactiveEmployees}</span>
                </div>
                <div className="flex items-center justify-between rounded-[var(--ft-radius-sm)] bg-[var(--ft-surface)] px-3 py-2 shadow-[var(--ft-inset-shadow)]">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--ft-primary)]" />
                    Configured Teams
                  </span>
                  <span className="font-bold">{teamsQuery.data?.length ?? 0}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Bottom Row: Upcoming Holidays + Quick HR Modules */}
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="w-full min-w-0 lg:col-span-5 ft-animate-fade-up ft-stagger-3">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--ft-secondary)]" />
                  Upcoming Holidays
                </span>
                <Badge variant="warning">{upcomingHolidays.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {upcomingHolidays.length === 0 ? (
                <div className="rounded-[var(--ft-radius-sm)] bg-[var(--ft-surface)] p-3 text-xs text-[var(--ft-text-muted)] shadow-[var(--ft-inset-shadow)]">
                  No upcoming holidays scheduled.
                </div>
              ) : (
                upcomingHolidays.map((h, i) => (
                  <div
                    key={String(h.id ?? i)}
                    className="flex items-center justify-between gap-2 rounded-[var(--ft-radius-sm)] bg-[var(--ft-surface)] px-3 py-2 text-xs shadow-[var(--ft-inset-shadow)]"
                  >
                    <span className="truncate font-medium text-[var(--ft-text)]">
                      {String(h.name || h.title || 'Holiday')}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--ft-secondary)]">
                      {String(h.holiday_date || h.date || '').slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
              <Link href="/hr/leaves" className="block pt-1">
                <Button variant="outline" size="sm" className="w-full">
                  View Holiday Calendar
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="w-full min-w-0 lg:col-span-7 ft-animate-fade-up ft-stagger-4">
            <CardHeader>
              <CardTitle className="text-base">Quick HR Modules</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  href: '/hr/attendance/my-attendance',
                  title: 'Attendance & Shifts',
                  desc: 'Manual punch, biometric sync & shift rules',
                  icon: CalendarClock,
                  tint: 'bg-[var(--ft-accent-soft)] text-[var(--ft-accent)]',
                },
                {
                  href: '/hr/leaves',
                  title: 'Leaves & Approvals',
                  desc: `${pendingLeaves} pending leave request(s)`,
                  icon: Users,
                  tint: 'bg-[var(--ft-secondary-soft)] text-[var(--ft-secondary)]',
                },
                {
                  href: '/hr/payroll',
                  title: 'Payroll & Payslips',
                  desc: 'Salary setup, bonuses, loans & monthly runs',
                  icon: CreditCard,
                  tint: 'bg-[var(--ft-primary-soft)] text-[var(--ft-primary)]',
                },
                {
                  href: '/hr/teams',
                  title: 'Teams & Hierarchy',
                  desc: 'Reporting lines & team assignments',
                  icon: Network,
                  tint: 'bg-[var(--ft-info-soft)] text-[var(--ft-info)]',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="ft-card-interactive flex items-center justify-between gap-3 rounded-[var(--ft-radius)] border border-[var(--ft-border-color)] bg-[var(--ft-surface)] p-3.5 shadow-[var(--ft-card-shadow)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--ft-radius-sm)] shadow-[var(--ft-inset-shadow)] ${item.tint}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--ft-text)]">
                          {item.title}
                        </div>
                        <div className="truncate text-[11px] text-[var(--ft-text-muted)]">
                          {item.desc}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ft-text-muted)]" />
                  </Link>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

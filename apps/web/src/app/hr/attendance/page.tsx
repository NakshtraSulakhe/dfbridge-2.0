'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, DatePicker, Input, PageHeader, StatCard } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function AttendanceDashboardPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [department, setDepartment] = useState('');

  const summaryQuery = useQuery({
    queryKey: ['hrms', 'attendance', 'summary', date],
    queryFn: () => apiFetch<Record<string, unknown>>(`/hrms/attendance/summary?date=${date}`),
    enabled: !!user,
  });

  const dirQuery = useQuery({
    queryKey: ['hrms', 'attendance', 'dir', date, department],
    queryFn: () =>
      apiFetch<{ items: Array<Record<string, unknown>> }>(
        `/hrms/attendance?date=${date}${department ? `&department=${encodeURIComponent(department)}` : ''}`,
      ),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState label="Loading attendance..." />;
  if (!user) return null;

  const s = summaryQuery.data;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Attendance Dashboard"
          subtitle="Unified Manual & Hikvision Biometric attendance tracking"
          actions={
            <>
              <div className="w-44">
                <DatePicker
                  value={date}
                  onChange={(v) => setDate(v)}
                  clearable={false}
                />
              </div>
              <Link href="/hr/attendance/my-attendance">
                <Button variant="primary" size="sm">
                  My Punch Screen
                </Button>
              </Link>
            </>
          }
        />

        {s && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Total Employees" value={Number(s.totalEmployees ?? 0)} accentColor="primary" />
            <StatCard label="Present" value={Number(s.presentToday ?? 0)} accentColor="accent" />
            <StatCard label="Absent" value={Number(s.absentToday ?? 0)} accentColor="secondary" />
            <StatCard label="Currently Working" value={Number(s.currentlyWorking ?? 0)} accentColor="accent" />
            <StatCard label="Late Arrivals" value={Number(s.lateArrivals ?? 0)} accentColor="secondary" />
            <StatCard label="On Leave" value={Number(s.onLeave ?? 0)} accentColor="primary" />
          </div>
        )}

        <div className="w-full sm:w-64">
          <Input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Filter by department..."
          />
        </div>

        {dirQuery.isLoading ? (
          <LoadingState />
        ) : dirQuery.isError ? (
          <ErrorState message="Failed to load attendance directory." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Emp ID</th>
                    <th>Employee</th>
                    <th>Shift</th>
                    <th>First IN</th>
                    <th>Last OUT</th>
                    <th>Work (min)</th>
                    <th>Late (min)</th>
                    <th>Source</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dirQuery.data?.items.map((r) => (
                    <tr key={String(r.userId)}>
                      <td className="font-mono text-[11px]">{String(r.employeeId || '—')}</td>
                      <td className="font-semibold">{String(r.fullName)}</td>
                      <td>{String(r.shiftName || '—')}</td>
                      <td className="font-mono text-[11px]">
                        {r.punchIn ? String(r.punchIn).slice(11, 19) : '—'}
                      </td>
                      <td className="font-mono text-[11px]">
                        {r.punchOut ? String(r.punchOut).slice(11, 19) : '—'}
                      </td>
                      <td className="font-mono">{String(r.workingMinutes ?? 0)}</td>
                      <td className="font-mono">{String(r.lateMinutes ?? 0)}</td>
                      <td className="font-mono text-[11px]">{String(r.sources || '—')}</td>
                      <td>
                        <Badge
                          variant={
                            r.status === 'Present'
                              ? 'success'
                              : r.status === 'Absent'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {String(r.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

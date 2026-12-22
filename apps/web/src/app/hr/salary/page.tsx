'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardContent, DatePicker, Input, PageHeader, Select } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function SalarySetupPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [selectedUserId, setSelectedUserId] = useState<number>(0);
  const [totalSalary, setTotalSalary] = useState<number>(30000);
  const [structureType, setStructureType] = useState('Standard');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));

  const listQuery = useQuery({
    queryKey: ['hrms', 'salary', 'employees'],
    queryFn: () => apiFetch<Array<Record<string, unknown>>>('/hrms/salary/employees'),
    enabled: !!user,
  });

  const assignMut = useMutation({
    mutationFn: () =>
      apiFetch(`/hrms/salary/employees/${selectedUserId}`, {
        method: 'POST',
        body: JSON.stringify({ effectiveDate, totalSalary, structureType }),
      }),
    onSuccess: () => {
      setSelectedUserId(0);
      qc.invalidateQueries({ queryKey: ['hrms', 'salary'] });
    },
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <PageHeader
          title="Salary Setup & Revisions"
          subtitle="Effective-dated salary structures (Standard, High Take-Home, Compliance Heavy)"
        />

        {selectedUserId > 0 && (
          <Card className="border border-[var(--ft-accent)]/50">
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  assignMut.mutate();
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <div className="flex items-center text-xs font-bold text-[var(--ft-accent)] pb-2">
                  Revise User #{selectedUserId}
                </div>
                <DatePicker
                  label="Effective Date"
                  value={effectiveDate}
                  clearable={false}
                  onChange={(v) => setEffectiveDate(v)}
                />
                <Input
                  label="Monthly Salary"
                  type="number"
                  min={0}
                  value={totalSalary}
                  onChange={(e) => setTotalSalary(Number(e.target.value))}
                />
                <Select
                  label="Structure Type"
                  value={structureType}
                  onChange={(e) => setStructureType(e.target.value)}
                >
                  <option value="Standard">Standard</option>
                  <option value="High Take-Home">High Take-Home</option>
                  <option value="Compliance Heavy">Compliance Heavy</option>
                </Select>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={assignMut.isPending}>
                    Save Revision
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedUserId(0)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {listQuery.isLoading ? (
          <LoadingState />
        ) : listQuery.isError ? (
          <ErrorState message="Failed to load salary structures." />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Emp ID</th>
                    <th>Employee</th>
                    <th>Structure</th>
                    <th>Effective</th>
                    <th>Monthly Gross</th>
                    <th>PF</th>
                    <th>TDS</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {listQuery.data?.map((r) => (
                    <tr key={String(r.userId)}>
                      <td className="font-mono text-[11px]">{String(r.employeeId || '—')}</td>
                      <td className="font-semibold">{String(r.fullName)}</td>
                      <td>
                        <Badge variant={r.structureType ? 'accent' : 'default'}>
                          {String(r.structureType || 'Not Set')}
                        </Badge>
                      </td>
                      <td className="font-mono">{String(r.effectiveDate || '—')}</td>
                      <td className="font-mono">{r.totalSalary ? `₹${r.totalSalary}` : '—'}</td>
                      <td className="font-mono">{r.pf ? `₹${r.pf}` : '—'}</td>
                      <td className="font-mono">{r.tds ? `₹${r.tds}` : '—'}</td>
                      <td>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedUserId(Number(r.userId));
                            setTotalSalary(Number(r.totalSalary || 30000));
                          }}
                        >
                          {r.salaryId ? 'Revise' : 'Assign'}
                        </Button>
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

'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Button, PageHeader } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { apiFetch } from '@/lib/api-client';

export default function PayslipsPage() {
  const auth = useAuthUser();
  const user = auth.data?.user;

  const query = useQuery({
    queryKey: ['hrms', 'payslips', user?.id],
    queryFn: () =>
      apiFetch<Array<Record<string, unknown>>>(`/hrms/payroll/employees/${user!.id}/payslips`),
    enabled: !!user,
  });

  if (auth.isLoading) return <LoadingState />;
  if (!user) return null;

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="My Payslips"
          subtitle="Historical monthly payslips and PDF downloads"
        />

        {query.isLoading ? (
          <LoadingState />
        ) : !query.data?.length ? (
          <EmptyState
            title="No payslips available"
            description="Generated payslips for your account will appear here."
          />
        ) : (
          <div className="ft-table-wrap">
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Gross</th>
                    <th>Deductions</th>
                    <th>Net Salary</th>
                    <th>PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.map((p) => {
                    const sd = (p.salaryData || {}) as Record<string, Record<string, unknown> & number>;
                    return (
                      <tr key={String(p.id)}>
                        <td className="font-mono">{`${p.year}-${String(p.month).padStart(2, '0')}`}</td>
                        <td className="font-mono">₹{String(sd.earnings?.gross ?? 0)}</td>
                        <td className="font-mono">₹{String(sd.deductions?.total ?? 0)}</td>
                        <td className="font-mono font-semibold text-[var(--ft-accent)]">
                          ₹{String(sd.net_salary ?? 0)}
                        </td>
                        <td>
                          <a
                            href={`${apiBase}/hrms/payroll/employees/${user.id}/payslips/${p.year}/${p.month}/pdf`}
                          >
                            <Button type="button" variant="outline" size="sm">
                              <Download className="h-3.5 w-3.5" />
                              PDF
                            </Button>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

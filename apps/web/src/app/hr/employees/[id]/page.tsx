'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  AtSign,
  Briefcase,
  Building2,
  Cake,
  CalendarDays,
  GitBranch,
  IdCard,
  Mail,
  Phone,
  Shield,
  UserRound,
  Users,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

export default function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const empId = Number(params?.id || 0);
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const profileQuery = useQuery({
    queryKey: ['hrms', 'employee', empId],
    queryFn: () => hrmsService.getEmployee(empId),
    enabled: !!user && empId > 0,
  });

  const statusMutation = useMutation({
    mutationFn: (isActive: boolean) => hrmsService.updateEmployeeStatus(empId, isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hrms', 'employee', empId] }),
  });

  if (auth.isLoading) return <LoadingState label="Loading profile..." />;
  if (!user) return null;

  const p = profileQuery.data as Record<string, unknown> | undefined;
  const canManage =
    user.permissions.includes('*') ||
    user.permissions.includes('users.internal.manage') ||
    user.permissions.includes('admin.settings');

  const str = (v: unknown) => (v ? String(v) : '—');
  const audit = Array.isArray(p?.auditHistory)
    ? (p!.auditHistory as Array<Record<string, unknown>>)
    : [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <Link
          href="/hr/employees"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ft-text-muted)] transition-colors hover:text-[var(--ft-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Directory
        </Link>

        {profileQuery.isLoading ? (
          <LoadingState label="Loading employee profile..." />
        ) : profileQuery.isError || !p ? (
          <ErrorState message="Unable to load employee profile." />
        ) : (
          <>
            {/* Profile hero */}
            <Card className="relative overflow-hidden ft-animate-fade-up">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24"
                style={{
                  background:
                    'linear-gradient(120deg, var(--ft-primary-soft), var(--ft-accent-soft) 55%, var(--ft-secondary-soft))',
                }}
              />
              <CardContent className="relative pt-14">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex items-end gap-4">
                    <div className="-mt-10 rounded-full ring-4 ring-[var(--ft-surface)]">
                      <Avatar
                        name={String(p.fullName)}
                        src={typeof p.profilePic === 'string' ? p.profilePic : null}
                        size={72}
                        status={p.isActive ? 'active' : 'inactive'}
                      />
                    </div>
                    <div className="min-w-0 pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1
                          style={{ fontFamily: 'var(--ft-font-heading)' }}
                          className="text-xl font-bold tracking-tight text-[var(--ft-text)]"
                        >
                          {String(p.fullName)}
                        </h1>
                        <Badge variant={p.isActive ? 'success' : 'default'}>
                          {p.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        <Badge variant="accent" className="font-mono">
                          {str(p.role)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ft-text-muted)]">
                        {str(p.designation)} · {str(p.department)}
                        {p.employeeId ? ` · ID ${String(p.employeeId)}` : ''}
                      </p>
                    </div>
                  </div>
                  {canManage && user.id !== empId && (
                    <Button
                      type="button"
                      variant={p.isActive ? 'danger' : 'accent'}
                      size="sm"
                      onClick={() => statusMutation.mutate(!p.isActive)}
                      disabled={statusMutation.isPending}
                    >
                      {p.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  )}
                </div>

                {/* Quick contact strip */}
                <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[var(--ft-border-color)]/70 pt-4 text-xs sm:grid-cols-3">
                  <div className="flex min-w-0 items-center gap-2 text-[var(--ft-text-muted)]">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--ft-accent)]" />
                    <span className="truncate">{str(p.email)}</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2 text-[var(--ft-text-muted)]">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--ft-secondary)]" />
                    <span className="truncate">{str(p.phoneNumber)}</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2 text-[var(--ft-text-muted)]">
                    <AtSign className="h-3.5 w-3.5 shrink-0 text-[var(--ft-primary)]" />
                    <span className="truncate font-mono">{str(p.username)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              {/* Left: details */}
              <div className="space-y-5 xl:col-span-2">
                <Card className="ft-animate-fade-up ft-stagger-1">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Briefcase className="h-4 w-4 text-[var(--ft-accent)]" />
                      Employment & Organization
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <InfoField icon={<IdCard className="h-3.5 w-3.5" />} label="Employee ID" value={p.employeeId} mono />
                      <InfoField icon={<Building2 className="h-3.5 w-3.5" />} label="Department" value={p.department} />
                      <InfoField icon={<Briefcase className="h-3.5 w-3.5" />} label="Designation" value={p.designation} />
                      <InfoField icon={<GitBranch className="h-3.5 w-3.5" />} label="Job Function" value={p.jobFunctionName} />
                      <InfoField icon={<Users className="h-3.5 w-3.5" />} label="Team" value={p.teamName} />
                      <InfoField icon={<UserRound className="h-3.5 w-3.5" />} label="Reporting Manager" value={p.reportingManagerName} />
                      <InfoField icon={<CalendarDays className="h-3.5 w-3.5" />} label="Date of Joining" value={p.dateOfJoining} />
                      <InfoField icon={<Briefcase className="h-3.5 w-3.5" />} label="Employment Type" value={p.employmentType} />
                    </div>
                  </CardContent>
                </Card>

                <Card className="ft-animate-fade-up ft-stagger-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <UserRound className="h-4 w-4 text-[var(--ft-secondary)]" />
                      Contact & Personal
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <InfoField icon={<AtSign className="h-3.5 w-3.5" />} label="Username" value={p.username} mono />
                      <InfoField icon={<Shield className="h-3.5 w-3.5" />} label="CRM Role" value={p.role} />
                      <InfoField icon={<Mail className="h-3.5 w-3.5" />} label="Official Email" value={p.email} />
                      <InfoField icon={<Mail className="h-3.5 w-3.5" />} label="Personal Email" value={p.personalEmail} />
                      <InfoField icon={<Phone className="h-3.5 w-3.5" />} label="Phone" value={p.phoneNumber} />
                      <InfoField icon={<Phone className="h-3.5 w-3.5" />} label="Emergency Contact" value={p.emergencyContact} />
                      <InfoField icon={<Cake className="h-3.5 w-3.5" />} label="Date of Birth" value={p.dateOfBirth} />
                      <InfoField icon={<CalendarDays className="h-3.5 w-3.5" />} label="Status" value={p.isActive ? 'Active' : 'Inactive'} />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right: audit timeline */}
              <Card className="ft-animate-fade-up ft-stagger-3 h-fit">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <GitBranch className="h-4 w-4 text-[var(--ft-primary)]" />
                    Audit & Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {audit.length > 0 ? (
                    <ol className="relative ml-2 space-y-4 border-l border-[var(--ft-border-color)] pl-4">
                      {audit.map((a) => (
                        <li key={String(a.id)} className="relative">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--ft-surface)] bg-[var(--ft-accent)]" />
                          <div className="text-xs font-semibold text-[var(--ft-text)]">
                            <span className="font-mono text-[var(--ft-accent)]">
                              {String(a.action)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--ft-text-muted)]">
                            by {String(a.actorName || `User #${a.actorUserId}`)}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[var(--ft-text-muted)]">
                            {String(a.createdAt)}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-[var(--ft-text-muted)]">No audit events recorded yet.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function InfoField({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: unknown;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-[var(--ft-radius-sm)] bg-[var(--ft-input-bg)] px-3 py-2">
      <span className="mt-0.5 shrink-0 text-[var(--ft-text-muted)]">{icon}</span>
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ft-text-muted)]">
          {label}
        </div>
        <div
          className={`mt-0.5 truncate text-xs font-semibold text-[var(--ft-text)] ${
            mono ? 'font-mono' : ''
          }`}
        >
          {value ? String(value) : '—'}
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Mail, MapPin, Phone, Plus, Search, UserRound } from 'lucide-react';
import { CANONICAL_ROLES, ROLE_LABELS } from '@dfbridge/permissions';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  DatePicker,
  Input,
  Modal,
  PageHeader,
  Select,
} from '@dfbridge/ui';
import { AppShell } from '@/components/app-shell';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui-states';
import { useAuthUser } from '@/hooks/use-auth-user';
import { hrmsService } from '@/services/hrms.service';

export default function EmployeesDirectoryPage() {
  const auth = useAuthUser();
  const qc = useQueryClient();
  const user = auth.data?.user;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active');
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    employeeId: '',
    username: '',
    password: '',
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    dateOfJoining: '',
    department: '',
    designation: '',
    role: 'operations_agent',
    employmentType: 'Full-Time',
  });

  const empQuery = useQuery({
    queryKey: ['hrms', 'employees', { page, search, department, designation, status }],
    queryFn: () =>
      hrmsService.listEmployees({
        page,
        perPage: 20,
        search,
        department,
        designation,
        status,
      }),
    enabled: !!user,
  });

  const deptQuery = useQuery({
    queryKey: ['hrms', 'departments'],
    queryFn: () => hrmsService.listDepartments(),
    enabled: !!user,
  });

  const desigQuery = useQuery({
    queryKey: ['hrms', 'designations'],
    queryFn: () => hrmsService.listDesignations(),
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => hrmsService.createEmployee(payload),
    onSuccess: () => {
      setShowCreate(false);
      setFormError(null);
      qc.invalidateQueries({ queryKey: ['hrms', 'employees'] });
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  if (auth.isLoading) return <LoadingState label="Loading directory..." />;
  if (!user) return null;

  const canManage =
    user.permissions.includes('*') ||
    user.permissions.includes('users.internal.manage') ||
    user.permissions.includes('admin.settings');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <PageHeader
          title="Employee Directory"
          subtitle={`${empQuery.data?.meta.total ?? 0} total employees`}
          actions={
            canManage ? (
              <>
                <a href={`${apiBase}/hrms/employees/export/csv?status=${status}`}>
                  <Button variant="outline" size="sm" type="button">
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                </a>
                <Button variant="primary" size="sm" type="button" onClick={() => setShowCreate(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Employee
                </Button>
              </>
            ) : undefined
          }
        />

        {/* Filters */}
        <Card>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, ID..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />

            <Select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Departments</option>
              {deptQuery.data?.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </Select>

            <Select
              value={designation}
              onChange={(e) => {
                setDesignation(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Designations</option>
              {desigQuery.data?.map((g) => (
                <option key={g.id} value={g.name}>
                  {g.name}
                </option>
              ))}
            </Select>

            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
            >
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
              <option value="all">All Statuses</option>
            </Select>
          </CardContent>
        </Card>

        {/* Table */}
        {empQuery.isLoading ? (
          <LoadingState label="Loading employees..." />
        ) : empQuery.isError ? (
          <ErrorState message="Failed to load employees." onRetry={() => empQuery.refetch()} />
        ) : !empQuery.data?.items.length ? (
          <EmptyState title="No employees found" description="Try adjusting your search or filter criteria." />
        ) : (
          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--ft-text-muted)]">
                  Showing {empQuery.data.items.length} of {empQuery.data.meta.total} employees
                </p>
                <Badge variant="info">{empQuery.data.meta.totalPages} pages</Badge>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {empQuery.data.items.map((emp, idx) => (
                  <Link
                    key={emp.id}
                    href={`/hr/employees/${emp.id}`}
                    className={`group ft-card ft-card-interactive ft-animate-fade-up block p-4 ${
                      idx % 3 === 1 ? 'ft-stagger-2' : idx % 3 === 2 ? 'ft-stagger-3' : 'ft-stagger-1'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar
                        name={emp.fullName}
                        src={emp.profilePic}
                        size={46}
                        status={emp.isActive ? 'active' : 'inactive'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[var(--ft-text)] transition-colors group-hover:text-[var(--ft-accent)]">
                              {emp.fullName}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--ft-text-muted)]">
                              {emp.employeeId || 'No ID'} · @{emp.username}
                            </div>
                          </div>
                          <Badge variant={emp.isActive ? 'success' : 'default'}>
                            {emp.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center gap-2 text-[var(--ft-text)]">
                        <UserRound className="h-3.5 w-3.5 shrink-0 text-[var(--ft-accent)]" />
                        <span className="truncate font-medium">
                          {emp.designation || '—'}
                          {emp.department ? ` · ${emp.department}` : ''}
                        </span>
                      </div>
                      {emp.teamName && (
                        <div className="flex items-center gap-2 text-[var(--ft-text-muted)]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ft-secondary)]" />
                          <span className="truncate">{emp.teamName}</span>
                        </div>
                      )}
                      {emp.reportingManagerName && (
                        <div className="flex items-center gap-2 text-[var(--ft-text-muted)]">
                          <UserRound className="h-3.5 w-3.5 shrink-0 text-[var(--ft-primary)]" />
                          <span className="truncate">Reports to {emp.reportingManagerName}</span>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Badge variant="default" className="font-mono text-[10px]">
                          {emp.role}
                        </Badge>
                        {emp.employmentType && emp.employmentType !== 'Full-Time' && (
                          <Badge variant="secondary" className="text-[10px]">
                            {emp.employmentType}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[var(--ft-border-color)]/70 pt-2.5 text-[11px] text-[var(--ft-text-muted)]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">{emp.email}</span>
                      </span>
                      {emp.phoneNumber && (
                        <span className="inline-flex shrink-0 items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {emp.phoneNumber}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ft-border-color)] px-5 py-3 text-xs text-[var(--ft-text-muted)]">
              <span>
                Page {empQuery.data.meta.page} of {empQuery.data.meta.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= empQuery.data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Create Employee Modal */}
        <Modal
          open={showCreate}
          onClose={() => setShowCreate(false)}
          title="Add Employee"
          description="Create a new employee identity in HRMS."
        >
          {formError && (
            <div
              style={{ borderRadius: 'var(--ft-radius-sm)' }}
              className="mb-3 border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--ft-danger)]"
            >
              {formError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <Input
              required
              label="First Name *"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
            <Input
              required
              label="Last Name *"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
            <Input
              required
              label="Username *"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
            <Input
              required
              type="email"
              label="Official Email *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="Employee ID (auto if blank)"
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            />
            <Input
              type="password"
              label="Initial Password (min 6)"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Input
              required
              label="Department *"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
            <Input
              required
              label="Designation *"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            />
            <DatePicker
              label="Date of Joining"
              value={form.dateOfJoining}
              clearable={false}
              onChange={(v) => setForm({ ...form, dateOfJoining: v })}
            />
            <Select
              label="CRM Role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              {CANONICAL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>

            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Employee'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}

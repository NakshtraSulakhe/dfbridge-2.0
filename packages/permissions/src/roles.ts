import type { AccessScope, CanonicalRole } from '@dfbridge/shared-types';

export const CANONICAL_ROLES: readonly CanonicalRole[] = [
  'admin',
  'director',
  'manager_director',
  'operations_director',
  'operations_manager',
  'operations_agent',
  'email_marketing_director',
  'email_marketing_manager',
  'email_marketing_agent',
  'qa_director',
  'qa_manager',
  'qa_agent',
  'sales_director',
  'sales_manager',
  'sdr',
  'client_admin',
  'client_sdr',
  'vendor_admin',
  'vendor_user',
] as const;

export const ROLE_ALIAS_MAP: Record<string, CanonicalRole> = {
  agent: 'operations_agent',
  email_marketing_executive: 'email_marketing_agent',
  form_filler: 'email_marketing_agent',
  qa: 'qa_agent',
};

export const ROLE_LABELS: Record<CanonicalRole, string> = {
  admin: 'System – Admin',
  client_admin: 'Client – Admin',
  client_sdr: 'Client – SDR',
  vendor_admin: 'Vendor – Admin',
  vendor_user: 'Vendor – User',
  director: 'Management – Director',
  manager_director: 'Management – Manager Director',
  operations_director: 'Operations – Director',
  operations_manager: 'Operations – Manager',
  operations_agent: 'Operations – Agent',
  email_marketing_director: 'Email Marketing – Director',
  email_marketing_manager: 'Email Marketing – Manager',
  email_marketing_agent: 'Email Marketing – Agent',
  qa_director: 'Quality Assurance – Director',
  qa_manager: 'Quality Assurance – Manager',
  qa_agent: 'Quality Assurance – Agent',
  sales_director: 'Sales – Director',
  sales_manager: 'Sales – Manager',
  sdr: 'Sales – SDR',
};

export function normalizeRole(role: string): string {
  const clean = (role || '').trim().toLowerCase();
  return ROLE_ALIAS_MAP[clean] ?? clean;
}

export function getRoleScope(role: string, clientId?: number | null, vendorId?: number | null): AccessScope {
  const norm = normalizeRole(role);
  if (norm.startsWith('client_') || (clientId ?? 0) > 0) return 'client';
  if (norm.startsWith('vendor_') || (vendorId ?? 0) > 0) return 'vendor';
  return 'internal';
}

export function getDefaultDashboardRoute(role: string, clientId?: number | null, vendorId?: number | null): string {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'admin':
    case 'director':
    case 'manager_director':
      return '/dashboard/admin';
    case 'operations_director':
    case 'operations_manager':
    case 'operations_agent':
      return '/dashboard/operations';
    case 'qa_director':
    case 'qa_manager':
    case 'qa_agent':
      return '/dashboard/qa';
    case 'email_marketing_director':
    case 'email_marketing_manager':
    case 'email_marketing_agent':
      return '/dashboard/marketing';
    case 'sales_director':
    case 'sales_manager':
    case 'sdr':
      return '/dashboard/sales';
    case 'vendor_admin':
    case 'vendor_user':
      return '/dashboard/vendor';
    case 'client_admin':
    case 'client_sdr':
      return '/dashboard/client';
    default:
      if ((vendorId ?? 0) > 0) return '/dashboard/vendor';
      if ((clientId ?? 0) > 0) return '/dashboard/client';
      return '/dashboard/admin';
  }
}

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ['*'],
  director: [
    'dashboard.admin', 'notifications.access', 'chat.access', 'admin.settings', 'admin.analytics',
    'users.internal.manage', 'clients.users.manage', 'vendors.users.manage',
    'leads.manage', 'leads.export', 'campaigns.manage', 'campaigns.export', 'forms.manage',
    'qa.access', 'qa.assignments', 'sales.access', 'clients.access', 'vendors.access', 'revenue.access',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips', 'hr.attendance_admin', 'hr.shifts', 'hr.payroll',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.override', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.admin', 'funneltrack360.targets', 'funneltrack360.reports',
    'dbms.access', 'dbms.upload', 'dbms.explorer', 'dbms.assignment', 'dbms.my', 'dbms.export', 'dbms.reports',
  ],
  manager_director: [
    'dashboard.admin', 'notifications.access', 'chat.access', 'admin.analytics',
    'users.internal.manage', 'clients.users.manage', 'vendors.users.manage',
    'leads.manage', 'leads.export', 'campaigns.manage', 'campaigns.export', 'forms.manage',
    'qa.access', 'qa.assignments', 'sales.access', 'clients.access', 'vendors.access', 'revenue.access',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips', 'hr.attendance_admin', 'hr.shifts', 'hr.payroll',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.override', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.admin', 'funneltrack360.targets', 'funneltrack360.reports',
    'dbms.access', 'dbms.upload', 'dbms.explorer', 'dbms.assignment', 'dbms.my', 'dbms.export', 'dbms.reports',
  ],
  operations_director: [
    'dashboard.operations', 'notifications.access', 'chat.access',
    'leads.manage', 'leads.export', 'leads.entry', 'leads.bulk_upload', 'leads.tracking',
    'campaigns.view', 'campaigns.export', 'clients.access', 'vendors.access',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports',
    'dbms.access', 'dbms.upload', 'dbms.explorer', 'dbms.assignment', 'dbms.my', 'dbms.export', 'dbms.reports',
  ],
  operations_manager: [
    'dashboard.operations', 'notifications.access', 'chat.access',
    'leads.manage', 'leads.export', 'leads.entry', 'leads.bulk_upload', 'leads.tracking',
    'campaigns.view', 'campaigns.export', 'clients.access', 'vendors.access',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports',
    'dbms.access', 'dbms.upload', 'dbms.explorer', 'dbms.assignment', 'dbms.my', 'dbms.export', 'dbms.reports',
  ],
  operations_agent: [
    'dashboard.operations', 'notifications.access', 'chat.access',
    'leads.manage', 'leads.entry', 'leads.my', 'campaigns.view',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'funneltrack360.access', 'dbms.my',
  ],
  email_marketing_director: [
    'dashboard.marketing', 'notifications.access', 'chat.access',
    'leads.manage', 'leads.entry', 'leads.marketing', 'leads.email', 'campaigns.view', 'campaigns.export',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports', 'dbms.my',
  ],
  email_marketing_manager: [
    'dashboard.marketing', 'notifications.access', 'chat.access',
    'leads.manage', 'leads.entry', 'leads.marketing', 'leads.email', 'campaigns.view', 'campaigns.export',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports', 'dbms.my',
  ],
  email_marketing_agent: [
    'dashboard.marketing', 'notifications.access', 'chat.access',
    'leads.manage', 'leads.entry', 'leads.marketing', 'leads.email', 'campaigns.view',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'funneltrack360.access', 'dbms.my',
  ],
  qa_director: [
    'dashboard.qa', 'notifications.access', 'chat.access', 'qa.access', 'qa.assignments',
    'leads.view', 'leads.export', 'campaigns.view',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports',
  ],
  qa_manager: [
    'dashboard.qa', 'notifications.access', 'chat.access', 'qa.access', 'qa.assignments',
    'leads.view', 'campaigns.view',
    'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports',
  ],
  qa_agent: [
    'dashboard.qa', 'notifications.access', 'chat.access', 'qa.access',
    'leads.view', 'campaigns.view', 'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'funneltrack360.access',
  ],
  sales_director: [
    'dashboard.sales', 'notifications.access', 'chat.access', 'sales.access',
    'campaigns.view', 'leads.view', 'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports', 'dbms.my',
  ],
  sales_manager: [
    'dashboard.sales', 'notifications.access', 'chat.access', 'sales.access',
    'campaigns.view', 'leads.view', 'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'tasks.create', 'tasks.manage', 'tasks.assign', 'tasks.reports',
    'funneltrack360.access', 'funneltrack360.team', 'funneltrack360.reports', 'dbms.my',
  ],
  sdr: [
    'dashboard.sales', 'notifications.access', 'chat.access', 'sales.access',
    'leads.view', 'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips',
    'tasks.access', 'funneltrack360.access', 'dbms.my',
  ],
  client_admin: ['dashboard.client', 'notifications.access', 'leads.view', 'campaigns.view', 'clients.users.manage'],
  client_sdr: ['dashboard.client', 'notifications.access', 'leads.view', 'campaigns.view'],
  vendor_admin: [
    'dashboard.vendor', 'notifications.access', 'leads.view', 'leads.entry', 'leads.bulk_upload', 'leads.my',
    'campaigns.view', 'vendors.users.manage', 'vendors.access', 'revenue.access',
  ],
  vendor_user: [
    'dashboard.vendor', 'notifications.access', 'leads.view', 'leads.entry', 'leads.bulk_upload', 'leads.my',
    'campaigns.view',
  ],
};

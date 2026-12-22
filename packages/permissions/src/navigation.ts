import type { AccessScope } from '@dfbridge/shared-types';

export interface NavItemConfig {
  key: string;
  label: string;
  href: string;
  group?: string;
  permissionsAny: string[];
  scope?: AccessScope;
}

export interface NavMenuConfig {
  key: string;
  label: string;
  icon: string;
  href?: string;
  scope: AccessScope;
  permissionsAny: string[];
  items: NavItemConfig[];
}

export const NAVIGATION_TREE: NavMenuConfig[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: 'LayoutDashboard',
    href: '/dashboard',
    scope: 'any',
    permissionsAny: [
      'dashboard.admin', 'dashboard.operations', 'dashboard.qa', 'dashboard.sales',
      'dashboard.client', 'dashboard.vendor', 'dashboard.marketing', 'dashboard.access', 'dbms.access',
    ],
    items: [],
  },
  {
    key: 'hr',
    label: 'HRMS & Payroll',
    icon: 'Users',
    scope: 'internal',
    permissionsAny: [
      'hr.access', 'hr.attendance', 'hr.leaves', 'hr.payslips', 'hr.attendance_admin',
      'hr.shifts', 'hr.payroll', 'hr.break_automation',
    ],
    items: [
      { key: 'dashboard', label: 'HRMS Overview', href: '/hr', group: 'Core & Organization', permissionsAny: ['hr.dashboard.page', 'hr.access'] },
      { key: 'employees', label: 'Employees', href: '/hr/employees', group: 'Core & Organization', permissionsAny: ['hr.access', 'users.internal.manage'] },
      { key: 'organization', label: 'Organization Structure', href: '/hr/organization', group: 'Core & Organization', permissionsAny: ['hr.access', 'users.internal.manage'] },
      { key: 'departments', label: 'Departments', href: '/hr/departments', group: 'Core & Organization', permissionsAny: ['hr.access', 'users.internal.manage'] },
      { key: 'designations', label: 'Designations', href: '/hr/designations', group: 'Core & Organization', permissionsAny: ['hr.access', 'users.internal.manage'] },
      { key: 'job_functions', label: 'Job Functions', href: '/hr/job-functions', group: 'Core & Organization', permissionsAny: ['hr.access', 'users.internal.manage'] },
      { key: 'teams', label: 'Teams', href: '/hr/teams', group: 'Core & Organization', permissionsAny: ['hr.access', 'users.internal.manage'] },
      { key: 'my_attendance', label: 'My Attendance', href: '/hr/attendance/my-attendance', group: 'Attendance & Shifts', permissionsAny: ['hr.attendance.page', 'hr.attendance', 'hr.access'] },
      { key: 'attendance_admin', label: 'Attendance Admin', href: '/hr/attendance', group: 'Attendance & Shifts', permissionsAny: ['hr.attendance_admin.page', 'hr.attendance_admin'] },
      { key: 'corrections', label: 'Corrections', href: '/hr/attendance/corrections', group: 'Attendance & Shifts', permissionsAny: ['hr.attendance', 'hr.attendance_admin', 'hr.access'] },
      { key: 'biometric_devices', label: 'Biometric Devices', href: '/hr/biometric-devices', group: 'Attendance & Shifts', permissionsAny: ['hr.attendance_admin', 'admin.settings'] },
      { key: 'shifts', label: 'Shifts', href: '/hr/shifts', group: 'Attendance & Shifts', permissionsAny: ['hr.shifts.page', 'hr.shifts'] },
      { key: 'break_automation', label: 'Break Automation', href: '/hr/break-automation', group: 'Attendance & Shifts', permissionsAny: ['hr.break_automation', 'hr.break_automation.page'] },
      { key: 'leaves', label: 'Leaves & Holidays', href: '/hr/leaves', group: 'Leaves', permissionsAny: ['hr.leaves.page', 'hr.leaves', 'hr.access'] },
      { key: 'salary_setup', label: 'Salary Setup', href: '/hr/salary', group: 'Payroll & Compensation', permissionsAny: ['hr.salary_setup.page', 'hr.payroll'] },
      { key: 'bonus_loans', label: 'Bonus & Loans', href: '/hr/loans', group: 'Payroll & Compensation', permissionsAny: ['hr.bonus_loans.page', 'hr.payroll'] },
      { key: 'payroll', label: 'Payroll', href: '/hr/payroll', group: 'Payroll & Compensation', permissionsAny: ['hr.payroll.page', 'hr.payroll'] },
      { key: 'payslips', label: 'Payslips', href: '/hr/payslips', group: 'Payroll & Compensation', permissionsAny: ['hr.payslips.page', 'hr.payslips', 'hr.access'] },
    ],
  },
  {
    key: 'sales',
    label: 'Sales CRM',
    icon: 'Briefcase',
    scope: 'internal',
    permissionsAny: ['sales.access', 'sales.dashboard.page', 'sales.leads.page', 'sales.targets.page'],
    items: [
      { key: 'dashboard', label: 'Sales Dashboard', href: '/sales', permissionsAny: ['sales.dashboard.page', 'sales.access'] },
      { key: 'prospects', label: 'Prospects', href: '/sales/prospects', permissionsAny: ['sales.leads.page', 'sales.access'] },
      { key: 'targets', label: 'Targets', href: '/sales/targets', permissionsAny: ['sales.targets.page', 'sales.access'] },
      { key: 'accounts', label: 'Accounts', href: '/sales/accounts', permissionsAny: ['sales.accounts.page', 'sales.access'] },
      { key: 'map', label: 'Manager Map', href: '/sales/manager-map', permissionsAny: ['sales.map.page', 'sales.access'] },
    ],
  },
  {
    key: 'directories',
    label: 'Directories',
    icon: 'Building2',
    scope: 'internal',
    permissionsAny: ['clients.access', 'vendors.access', 'clients.directory.page', 'vendors.directory.page'],
    items: [
      { key: 'clients', label: 'Clients', href: '/clients', permissionsAny: ['clients.directory.page', 'clients.access'] },
      { key: 'vendors', label: 'Vendors', href: '/vendors', permissionsAny: ['vendors.directory.page', 'vendors.access'] },
    ],
  },
  {
    key: 'campaigns',
    label: 'Campaigns',
    icon: 'Megaphone',
    scope: 'internal',
    permissionsAny: ['campaigns.view', 'campaigns.manage', 'forms.manage'],
    items: [
      { key: 'dashboard', label: 'Campaign Dashboard', href: '/campaigns', permissionsAny: ['campaigns.dashboard.page', 'campaigns.dashboard'] },
      { key: 'list', label: 'All Campaigns', href: '/campaigns/list', permissionsAny: ['campaigns.list.page', 'campaigns.view', 'campaigns.manage'] },
      { key: 'allocation', label: 'Allocation', href: '/campaigns/allocation', permissionsAny: ['campaigns.allocation.page', 'campaigns.manage'] },
      { key: 'forms', label: 'Form Builder', href: '/forms', permissionsAny: ['forms.manage.page', 'forms.manage'] },
    ],
  },
  {
    key: 'leads',
    label: 'Leads',
    icon: 'Target',
    scope: 'internal',
    permissionsAny: ['leads.view', 'leads.manage', 'leads.entry', 'leads.my'],
    items: [
      { key: 'entry', label: 'Lead Entry', href: '/leads/entry', permissionsAny: ['leads.entry.page', 'leads.entry'] },
      { key: 'my', label: 'My Leads', href: '/leads/my', permissionsAny: ['leads.my.page', 'leads.my'] },
      { key: 'bulk', label: 'Bulk Upload', href: '/leads/bulk-upload', permissionsAny: ['leads.bulk.page', 'leads.bulk_upload'] },
      { key: 'manage', label: 'Manage Leads', href: '/leads', permissionsAny: ['leads.list.page', 'leads.manage'] },
    ],
  },
  {
    key: 'qa',
    label: 'QA & Audits',
    icon: 'ShieldCheck',
    scope: 'internal',
    permissionsAny: ['qa.access', 'qa.assignments'],
    items: [
      { key: 'dashboard', label: 'QA Dashboard', href: '/qa', permissionsAny: ['qa.dashboard.page', 'qa.access'] },
      { key: 'audit', label: 'Audit Queue', href: '/qa/audit', permissionsAny: ['qa.audit.page', 'qa.access'] },
      { key: 'assignments', label: 'Assignments', href: '/qa/assignments', permissionsAny: ['qa.assignments.page', 'qa.assignments'] },
    ],
  },
  {
    key: 'performance',
    label: 'Performance',
    icon: 'TrendingUp',
    scope: 'internal',
    permissionsAny: ['funneltrack360.access', 'funneltrack360.team', 'funneltrack360.admin', 'funneltrack360.reports'],
    items: [
      { key: 'dashboard', label: 'My Performance', href: '/performance', permissionsAny: ['funneltrack360.dashboard.page', 'funneltrack360.access'] },
      { key: 'team', label: 'Team View', href: '/performance/team', permissionsAny: ['funneltrack360.team.page', 'funneltrack360.team'] },
      { key: 'reports', label: 'Reports', href: '/performance/reports', permissionsAny: ['funneltrack360.reports.page', 'funneltrack360.reports'] },
      { key: 'admin', label: 'Incentive Config', href: '/performance/admin', permissionsAny: ['funneltrack360.admin.page', 'funneltrack360.admin', 'funneltrack360.targets'] },
    ],
  },
  {
    key: 'revenue',
    label: 'Revenue',
    icon: 'DollarSign',
    scope: 'internal',
    permissionsAny: ['revenue.access'],
    items: [
      { key: 'dashboard', label: 'Revenue Dashboard', href: '/revenue', permissionsAny: ['revenue.dashboard.page', 'revenue.access'] },
      { key: 'invoices', label: 'Invoices', href: '/revenue/invoices', permissionsAny: ['revenue.invoices.page', 'revenue.access'] },
      { key: 'expenses', label: 'Expenses', href: '/revenue/expenses', permissionsAny: ['revenue.expenses.page', 'revenue.access'] },
      { key: 'billto', label: 'Bill To Templates', href: '/revenue/billto', permissionsAny: ['revenue.billto.page', 'revenue.access'] },
    ],
  },
  {
    key: 'dbms',
    label: 'DBMS',
    icon: 'Database',
    scope: 'internal',
    permissionsAny: ['dbms.access', 'dbms.upload', 'dbms.explorer', 'dbms.my'],
    items: [
      { key: 'dashboard', label: 'DBMS Dashboard', href: '/dbms', permissionsAny: ['dbms.dashboard.page', 'dbms.access'] },
      { key: 'explorer', label: 'Explorer', href: '/dbms/explorer', permissionsAny: ['dbms.explorer.page', 'dbms.explorer'] },
      { key: 'my', label: 'My Records', href: '/dbms/my', permissionsAny: ['dbms.my.page', 'dbms.my'] },
    ],
  },
  {
    key: 'tasks',
    label: 'Tasks',
    icon: 'CheckSquare',
    scope: 'internal',
    permissionsAny: ['tasks.access', 'tasks.create', 'tasks.manage', 'tasks.reports'],
    items: [
      { key: 'dashboard', label: 'Task Board', href: '/tasks', permissionsAny: ['tasks.dashboard.page', 'tasks.access'] },
      { key: 'reports', label: 'Task Reports', href: '/tasks/reports', permissionsAny: ['tasks.reports.page', 'tasks.reports'] },
    ],
  },
  {
    key: 'communication',
    label: 'Chat',
    icon: 'MessageSquare',
    href: '/chat',
    scope: 'internal',
    permissionsAny: ['chat.access'],
    items: [],
  },
  {
    key: 'client_portal',
    label: 'Client Portal',
    icon: 'Building2',
    scope: 'client',
    permissionsAny: ['dashboard.client', 'campaigns.view', 'leads.view'],
    items: [
      { key: 'dashboard', label: 'Overview', href: '/portal/client', permissionsAny: ['dashboard.client'] },
      { key: 'campaigns', label: 'Campaigns', href: '/portal/client/campaigns', permissionsAny: ['campaigns.view'] },
      { key: 'leads', label: 'Leads', href: '/portal/client/leads', permissionsAny: ['leads.view'] },
    ],
  },
  {
    key: 'vendor_portal',
    label: 'Vendor Portal',
    icon: 'Truck',
    scope: 'vendor',
    permissionsAny: ['dashboard.vendor', 'vendors.access', 'leads.entry', 'leads.my'],
    items: [
      { key: 'dashboard', label: 'Overview', href: '/portal/vendor', permissionsAny: ['dashboard.vendor'] },
      { key: 'my_leads', label: 'My Leads', href: '/portal/vendor/leads', permissionsAny: ['leads.my', 'leads.view'] },
    ],
  },
  {
    key: 'system',
    label: 'Administration',
    icon: 'Settings',
    scope: 'internal',
    permissionsAny: ['users.internal.manage', 'admin.settings', 'admin.analytics'],
    items: [
      { key: 'internal_users', label: 'Employees & Users', href: '/admin/users', permissionsAny: ['users.manage.page', 'users.internal.manage'] },
      { key: 'teams', label: 'Teams', href: '/admin/teams', permissionsAny: ['admin.team_management.page', 'admin.settings'] },
      { key: 'access_management', label: 'Access Management', href: '/admin/access', permissionsAny: ['admin.access_management.page', 'admin.settings'] },
      { key: 'settings', label: 'System Settings', href: '/admin/settings', permissionsAny: ['admin.settings.page', 'admin.settings'] },
    ],
  },
];

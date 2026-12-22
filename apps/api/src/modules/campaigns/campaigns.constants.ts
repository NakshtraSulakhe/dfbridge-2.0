export const CAMPAIGN_STATUSES = ['Draft', 'Active', 'Live', 'Pause', 'Complete'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CAMPAIGN_TYPES = [
  'Email Marketing',
  'MQL',
  'SQL',
  'HQL',
  'BANT',
  'Call Back',
  'Webinar - Live',
  'Webinar - OnDemand',
  'Appointment Generation',
  'ABM Lead',
] as const;

export const PACING_TYPES = ['Daily', 'Weekly', 'Monthly'] as const;

export const DELIVERY_FORMATS = ['Internal CRM', 'Client CRM', 'CSV', 'XLSX', 'Other'] as const;

export const CPL_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'] as const;

export const CAMPAIGN_MANAGER_ROLES = [
  'admin',
  'director',
  'manager_director',
  'sales_director',
  'sales_manager',
  'operations_director',
  'operations_manager',
];

export const FINANCIAL_VIEW_ROLES = [
  'admin',
  'director',
  'manager_director',
  'sales_director',
  'sales_manager',
];

export const FINANCIAL_EDIT_ROLES = [
  'admin',
  'director',
  'manager_director',
  'sales_director',
];

export type CanonicalRole =
  | 'admin'
  | 'director'
  | 'manager_director'
  | 'operations_director'
  | 'operations_manager'
  | 'operations_agent'
  | 'email_marketing_director'
  | 'email_marketing_manager'
  | 'email_marketing_agent'
  | 'qa_director'
  | 'qa_manager'
  | 'qa_agent'
  | 'sales_director'
  | 'sales_manager'
  | 'sdr'
  | 'client_admin'
  | 'client_sdr'
  | 'vendor_admin'
  | 'vendor_user';

export type AccessScope = 'any' | 'internal' | 'client' | 'vendor';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: CanonicalRole | string;
  rawRole: string;
  employeeId: string | null;
  department: string | null;
  designation: string | null;
  jobTitle: string | null;
  clientId: number | null;
  vendorId: number | null;
  profilePic: string | null;
  permissions: string[];
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errorCode?: string;
  requestId?: string;
  timestamp: string;
  meta?: {
    page?: number;
    perPage?: number;
    total?: number;
    totalPages?: number;
  };
}

export type BullQueueName =
  | 'lead-imports'
  | 'exports'
  | 'notifications'
  | 'reports'
  | 'payroll'
  | 'incentives'
  | 'transcription'
  | 'pdf-generation'
  | 'reconciliation';

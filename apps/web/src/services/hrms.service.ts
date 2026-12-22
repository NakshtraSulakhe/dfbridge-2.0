import { apiFetch } from '@/lib/api-client';

export interface EmployeeItem {
  id: number;
  employeeId: string | null;
  username: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  profilePic: string | null;
  role: string;
  department: string | null;
  designation: string | null;
  jobFunctionId: number | null;
  jobFunctionName: string | null;
  teamId: number | null;
  teamName: string | null;
  reportingManagerId: number | null;
  reportingManagerName: string | null;
  dateOfJoining: string | null;
  employmentType: string;
  isActive: boolean;
}

export interface EmployeeListResponse {
  items: EmployeeItem[];
  meta: { page: number; perPage: number; total: number; totalPages: number };
}

export interface DepartmentItem {
  id: number;
  name: string;
  headUserId: number | null;
  headName: string | null;
  isActive: number | boolean;
  employeeCount: number;
}

export interface DesignationItem {
  id: number;
  name: string;
  departmentId: number | null;
  departmentName: string | null;
  isActive: number | boolean;
  employeeCount: number;
}

export interface JobFunctionItem {
  id: number;
  name: string;
  code: string;
  description: string | null;
  isActive: number | boolean;
  employeeCount: number;
}

export interface TeamItem {
  id: number;
  teamName: string;
  managerUserId: number;
  managerName: string | null;
  departmentId: number | null;
  departmentName: string | null;
  isActive: boolean;
  memberCount: number;
  members: Array<{
    userId: number;
    fullName: string;
    employeeId: string | null;
    designation: string | null;
    memberRole: string;
  }>;
}

export const hrmsService = {
  listEmployees(params: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
      else if (k === 'status' && v === 'all') qs.set(k, 'all');
    }
    return apiFetch<EmployeeListResponse>(`/hrms/employees?${qs.toString()}`);
  },
  getEmployee(id: number) {
    return apiFetch<EmployeeItem & Record<string, unknown>>(`/hrms/employees/${id}`);
  },
  createEmployee(body: Record<string, unknown>) {
    return apiFetch<EmployeeItem>('/hrms/employees', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  updateEmployee(id: number, body: Record<string, unknown>) {
    return apiFetch<EmployeeItem>(`/hrms/employees/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  updateEmployeeStatus(id: number, isActive: boolean, reason?: string) {
    return apiFetch<{ id: number; isActive: boolean }>(`/hrms/employees/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, reason }),
    });
  },
  listDepartments: () => apiFetch<DepartmentItem[]>('/hrms/departments'),
  createDepartment: (body: Record<string, unknown>) =>
    apiFetch('/hrms/departments', { method: 'POST', body: JSON.stringify(body) }),
  listDesignations: () => apiFetch<DesignationItem[]>('/hrms/designations'),
  createDesignation: (body: Record<string, unknown>) =>
    apiFetch('/hrms/designations', { method: 'POST', body: JSON.stringify(body) }),
  listJobFunctions: () => apiFetch<JobFunctionItem[]>('/hrms/job-functions'),
  listTeams: () => apiFetch<TeamItem[]>('/hrms/teams'),
  createTeam: (body: Record<string, unknown>) =>
    apiFetch('/hrms/teams', { method: 'POST', body: JSON.stringify(body) }),
  getOrgTree: () =>
    apiFetch<{
      departments: DepartmentItem[];
      teams: TeamItem[];
      employees: Array<{
        id: number;
        employeeId: string | null;
        fullName: string;
        role: string;
        department: string | null;
        designation: string | null;
        reportingManagerId: number | null;
      }>;
    }>('/hrms/organization/tree'),
};

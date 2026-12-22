import { z } from '@dfbridge/validation';

export const employeeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(150).optional(),
  department: z.string().trim().max(100).optional(),
  designation: z.string().trim().max(120).optional(),
  teamId: z.coerce.number().int().positive().optional(),
  managerId: z.coerce.number().int().positive().optional(),
  status: z.enum(['active', 'inactive', 'all']).default('all'),
  sortBy: z
    .enum(['fullName', 'employeeId', 'department', 'designation', 'dateOfJoining', 'createdAt'])
    .default('fullName'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const createEmployeeSchema = z.object({
  employeeId: z.string().trim().max(50).optional(),
  username: z.string().trim().min(2).max(50),
  password: z.string().min(6).max(128).optional(),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  email: z.string().trim().email().max(100),
  personalEmail: z.string().trim().email().max(190).optional().or(z.literal('')),
  phoneNumber: z.string().trim().max(20).optional(),
  alternateContact: z.string().trim().max(40).optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  gender: z.string().trim().max(24).optional(),
  dateOfJoining: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  department: z.string().trim().min(1).max(100),
  designation: z.string().trim().min(1).max(100),
  jobFunctionId: z.coerce.number().int().positive().optional().nullable(),
  teamId: z.coerce.number().int().positive().optional().nullable(),
  reportingManagerId: z.coerce.number().int().positive().optional().nullable(),
  employmentType: z.string().trim().max(40).default('Full-Time'),
  isActive: z.boolean().default(true),
  role: z.string().trim().min(1).max(50),
  workLocation: z.string().trim().max(120).optional(),
  address: z.string().trim().max(1000).optional(),
  emergencyContact: z.string().trim().max(100).optional(),
  onboardingNotes: z.string().trim().max(2000).optional(),
});

export const updateEmployeeSchema = createEmployeeSchema
  .omit({ username: true, password: true })
  .partial();

export const updateEmployeeStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

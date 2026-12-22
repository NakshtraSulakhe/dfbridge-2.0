import { z } from '@dfbridge/validation';

export const departmentUpsertSchema = z.object({
  name: z.string().trim().min(1).max(100),
  headUserId: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const designationUpsertSchema = z.object({
  name: z.string().trim().min(1).max(120),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const teamUpsertSchema = z.object({
  teamName: z.string().trim().min(1).max(120),
  managerUserId: z.coerce.number().int().positive(),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const teamMemberSchema = z.object({
  userId: z.coerce.number().int().positive(),
  memberRole: z.enum(['member', 'lead']).default('member'),
});

export const reportingUpdateSchema = z.object({
  reportingManagerId: z.coerce.number().int().positive().nullable(),
});

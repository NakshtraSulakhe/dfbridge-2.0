import { z } from 'zod';
export { z };

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(120),
  password: z.string().min(1, 'Password is required').max(255),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(200).default(25),
  search: z.string().trim().max(200).optional(),
});

export const ipPolicyUpdateSchema = z.object({
  mode: z.enum(['open', 'static']),
  allowedIps: z.array(z.string().trim().min(1)).default([]),
});

export const rolePermissionsUpdateSchema = z.record(
  z.string().trim().min(1),
  z.array(z.string().trim().min(1)),
);

export type LoginInput = z.infer<typeof loginSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type IpPolicyUpdateInput = z.infer<typeof ipPolicyUpdateSchema>;

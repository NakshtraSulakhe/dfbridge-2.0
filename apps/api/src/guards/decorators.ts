import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';
export const REQUIRED_ROLES_KEY = 'requiredRoles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const RequirePermission = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
export const RequireRole = (...roles: string[]) => SetMetadata(REQUIRED_ROLES_KEY, roles);

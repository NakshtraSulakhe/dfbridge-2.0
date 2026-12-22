import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { normalizeRole } from '@dfbridge/permissions';
import { REQUIRED_PERMISSIONS_KEY, REQUIRED_ROLES_KEY } from './decorators';
import type { AuthenticatedRequest } from './auth.guard';
import { PermissionService } from '../access/permission.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionService: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPerms = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if ((!requiredPerms || requiredPerms.length === 0) && (!requiredRoles || requiredRoles.length === 0)) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;
    if (!user) {
      throw new ForbiddenException({
        message: 'Access denied',
        errorCode: 'PERMISSION_DENIED',
      });
    }

    if (requiredRoles && requiredRoles.length > 0) {
      const userRole = normalizeRole(user.role);
      const allowedRoles = requiredRoles.map((r) => normalizeRole(r));
      if (!allowedRoles.includes(userRole) && userRole !== 'admin') {
        throw new ForbiddenException({
          message: 'You do not have the required role for this resource',
          errorCode: 'ROLE_DENIED',
        });
      }
    }

    if (requiredPerms && requiredPerms.length > 0) {
      const hasAny = await this.permissionService.userHasAnyPermission(user, requiredPerms);
      if (!hasAny) {
        throw new ForbiddenException({
          message: 'You are not authorized to perform this action',
          errorCode: 'PERMISSION_DENIED',
        });
      }
    }

    return true;
  }
}

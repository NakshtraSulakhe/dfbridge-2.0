import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from './auth.guard';
import { PermissionsGuard } from './permissions.guard';
import type { PermissionService } from '../access/permission.service';

describe('AuthGuard & PermissionsGuard', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const reflector = new Reflector();
    const jwt = new JwtService({});
    const guard = new AuthGuard(reflector, jwt);
    const mockCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ headers: {}, cookies: {}, method: 'GET' }),
      }),
    } as never;

    await assert.rejects(() => guard.canActivate(mockCtx), UnauthorizedException);
  });

  it('rejects unauthorized permissions with 403', async () => {
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === 'requiredPermissions' ? ['hr.payroll'] : undefined,
    } as unknown as Reflector;
    const permSvc = {
      userHasAnyPermission: async () => false,
    } as unknown as PermissionService;

    const guard = new PermissionsGuard(reflector, permSvc);
    const mockCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 2, role: 'operations_agent', clientId: null, vendorId: null },
        }),
      }),
    } as never;

    await assert.rejects(() => guard.canActivate(mockCtx), ForbiddenException);
  });
});

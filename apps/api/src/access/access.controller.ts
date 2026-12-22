import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../guards/auth.guard';
import { RequirePermission } from '../guards/decorators';
import { PermissionService } from './permission.service';

@ApiTags('Access Management')
@Controller('access')
export class AccessController {
  constructor(private readonly permissionService: PermissionService) {}

  @Get('navigation')
  @ApiOperation({ summary: 'Get permission-filtered navigation tree for current user' })
  async getNavigation(@Req() req: AuthenticatedRequest) {
    const user = req.user!;
    return this.permissionService.getNavigationForUser(user);
  }

  @Get('check')
  @ApiOperation({ summary: 'Check if current user has a specific permission or route access' })
  async checkPermission(
    @Req() req: AuthenticatedRequest,
    @Query('permission') permission?: string,
    @Query('route') route?: string,
  ) {
    const user = req.user!;
    if (permission) {
      return {
        permission,
        allowed: await this.permissionService.userHasPermission(user, permission),
      };
    }
    if (route) {
      const matched = this.permissionService.matchRoute(route);
      if (!matched) return { route, matched: null, allowed: false };
      return {
        route,
        matched: matched.key,
        allowed: await this.permissionService.userHasPermission(user, matched.key),
      };
    }
    return { allowed: false };
  }

  @RequirePermission('admin.settings', 'admin.access_management.page')
  @Get('manifest')
  @ApiOperation({ summary: 'Get full permission manifest and role matrix (Admin only)' })
  async getManifest() {
    const manifest = this.permissionService.getManifestSummary();
    const rolePermissions = await this.permissionService.getRolePermissionsMap();
    return { ...manifest, rolePermissions };
  }
}

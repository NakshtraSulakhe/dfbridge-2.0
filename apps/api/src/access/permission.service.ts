import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@dfbridge/database';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_MANIFEST,
  ROUTE_REGISTRY,
  getRoleScope,
  getVisibleNavigationForUser,
  matchLegacyRoute,
  normalizeRole,
  roleHasPermission,
} from '@dfbridge/permissions';
import type { AuthUser } from '@dfbridge/shared-types';

interface AppSettingRow {
  setting_value: string | null;
}

@Injectable()
export class PermissionService extends BaseRepository {
  private cachedRoleMap: Record<string, string[]> | null = null;
  private cacheLoadedAt = 0;
  private readonly cacheTtlMs = 30_000;

  async getRolePermissionsMap(): Promise<Record<string, string[]>> {
    const now = Date.now();
    if (this.cachedRoleMap && now - this.cacheLoadedAt < this.cacheTtlMs) {
      return this.cachedRoleMap;
    }

    try {
      const row = await this.findOne<AppSettingRow>(
        'SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1',
        ['access.role_permissions'],
      );
      if (row?.setting_value) {
        const parsed = JSON.parse(row.setting_value) as Record<string, string[]>;
        if (parsed && typeof parsed === 'object') {
          this.cachedRoleMap = { ...DEFAULT_ROLE_PERMISSIONS, ...parsed, admin: ['*'] };
          this.cacheLoadedAt = now;
          return this.cachedRoleMap;
        }
      }
    } catch {
      // Fall back safely to default role permissions if app_settings is unavailable
    }

    this.cachedRoleMap = DEFAULT_ROLE_PERMISSIONS;
    this.cacheLoadedAt = now;
    return this.cachedRoleMap;
  }

  invalidateCache(): void {
    this.cachedRoleMap = null;
    this.cacheLoadedAt = 0;
  }

  async userHasPermission(user: AuthUser, permission: string): Promise<boolean> {
    const scope = getRoleScope(user.role, user.clientId, user.vendorId);
    const map = await this.getRolePermissionsMap();
    return roleHasPermission(user.role, permission, map, scope);
  }

  async userHasAnyPermission(user: AuthUser, permissions: string[]): Promise<boolean> {
    for (const p of permissions) {
      if (await this.userHasPermission(user, p)) return true;
    }
    return false;
  }

  async getEffectivePermissionsForUser(
    role: string,
    clientId?: number | null,
    vendorId?: number | null,
  ): Promise<string[]> {
    const norm = normalizeRole(role);
    if (norm === 'admin') return ['*'];
    const scope = getRoleScope(role, clientId, vendorId);
    const map = await this.getRolePermissionsMap();
    const raw = map[norm] ?? DEFAULT_ROLE_PERMISSIONS[norm] ?? [];
    if (scope !== 'internal') {
      return raw.filter((p) => !p.startsWith('hr.'));
    }
    return raw;
  }

  async getNavigationForUser(user: AuthUser) {
    const map = await this.getRolePermissionsMap();
    return getVisibleNavigationForUser(user.role, user.clientId, user.vendorId, map);
  }

  getManifestSummary() {
    return {
      permissions: PERMISSION_MANIFEST,
      routes: ROUTE_REGISTRY.map((r) => ({
        key: r.key,
        label: r.label,
        group: r.group,
        legacyPermissions: r.legacyPermissions,
        ui: r.ui,
        resourceType: r.resourceType,
      })),
    };
  }

  matchRoute(path: string) {
    return matchLegacyRoute(path);
  }
}

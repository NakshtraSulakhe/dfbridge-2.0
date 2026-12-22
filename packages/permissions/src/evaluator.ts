import type { AccessScope } from '@dfbridge/shared-types';
import { PERMISSION_MANIFEST, ROUTE_REGISTRY, type RouteDefinition } from './manifest';
import { NAVIGATION_TREE, type NavMenuConfig } from './navigation';
import { DEFAULT_ROLE_PERMISSIONS, getRoleScope, normalizeRole } from './roles';

export function resolvePermissionAliases(permission: string): string[] {
  const clean = (permission || '').trim();
  if (!clean) return [];
  const aliases = new Set<string>([clean]);

  const def = PERMISSION_MANIFEST[clean];
  if (def?.aliases) {
    for (const a of def.aliases) aliases.add(a);
  }

  const routeDef = ROUTE_REGISTRY.find((r) => r.key === clean);
  if (routeDef?.legacyPermissions) {
    for (const lp of routeDef.legacyPermissions) aliases.add(lp);
  }

  if (clean === 'users.manage') {
    aliases.add('users.internal.manage');
    aliases.add('clients.users.manage');
    aliases.add('vendors.users.manage');
  }
  if (clean === 'hr.attendance' || clean === 'hr.leaves' || clean === 'hr.payslips') {
    aliases.add('hr.access');
  }

  return Array.from(aliases);
}

export function roleHasPermission(
  role: string,
  permission: string,
  rolePermissionsMap: Record<string, string[]> = DEFAULT_ROLE_PERMISSIONS,
  scope: AccessScope = 'internal',
): boolean {
  const normRole = normalizeRole(role);
  if (!normRole) return false;
  if (normRole === 'admin') return true;

  // Hardcoded guardrail: external client/vendor users never get hr.* permissions
  if (scope !== 'internal' && permission.startsWith('hr.')) {
    return false;
  }

  const granted = rolePermissionsMap[normRole] ?? DEFAULT_ROLE_PERMISSIONS[normRole] ?? [];
  if (!Array.isArray(granted) || granted.length === 0) return false;

  const requestedAliases = resolvePermissionAliases(permission);
  for (const g of granted) {
    const perm = (g || '').trim();
    if (!perm) continue;
    if (perm === '*') return true;
    for (const req of requestedAliases) {
      if (perm === req) return true;
      if (perm.endsWith('.*')) {
        const prefix = perm.slice(0, -1); // includes trailing '.'
        if (req.startsWith(prefix)) return true;
      }
    }
  }
  return false;
}

export function matchLegacyRoute(path: string): RouteDefinition | null {
  const clean = (path || '').replace(/^\/+|\/+$/g, '').toLowerCase();
  const withoutModules = clean.startsWith('modules/') ? clean.slice(8) : clean;
  if (!withoutModules) return null;
  for (const route of ROUTE_REGISTRY) {
    if (route.match.test(withoutModules)) return route;
  }
  return null;
}

export function getVisibleNavigationForUser(
  role: string,
  clientId?: number | null,
  vendorId?: number | null,
  rolePermissionsMap: Record<string, string[]> = DEFAULT_ROLE_PERMISSIONS,
): NavMenuConfig[] {
  const userScope = getRoleScope(role, clientId, vendorId);
  const visibleMenus: NavMenuConfig[] = [];

  for (const menu of NAVIGATION_TREE) {
    if (menu.scope !== 'any' && menu.scope !== userScope) continue;

    const visibleItems = menu.items.filter((item) => {
      const itemScope = item.scope ?? menu.scope;
      if (itemScope !== 'any' && itemScope !== userScope) return false;
      if (item.permissionsAny.length === 0) return true;
      return item.permissionsAny.some((p) =>
        roleHasPermission(role, p, rolePermissionsMap, userScope),
      );
    });

    const menuAllowed =
      menu.permissionsAny.length === 0 ||
      menu.permissionsAny.some((p) =>
        roleHasPermission(role, p, rolePermissionsMap, userScope),
      );

    if (menu.items.length === 0 && menuAllowed) {
      visibleMenus.push({ ...menu, items: [] });
    } else if (visibleItems.length > 0) {
      visibleMenus.push({ ...menu, items: visibleItems });
    }
  }

  return visibleMenus;
}

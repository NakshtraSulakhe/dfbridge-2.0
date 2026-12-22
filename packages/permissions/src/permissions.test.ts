import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_ROLES,
  PERMISSION_MANIFEST,
  ROUTE_REGISTRY,
  normalizeRole,
  roleHasPermission,
  matchLegacyRoute,
  getVisibleNavigationForUser,
} from './index';

describe('Permissions Package', () => {
  it('preserves all 19 canonical roles, 67 permission keys, and 125 route matchers', () => {
    assert.equal(CANONICAL_ROLES.length, 19);
    assert.equal(Object.keys(PERMISSION_MANIFEST).length, 67);
    assert.equal(ROUTE_REGISTRY.length, 125);
  });

  it('normalizes legacy role aliases accurately', () => {
    assert.equal(normalizeRole('agent'), 'operations_agent');
    assert.equal(normalizeRole('form_filler'), 'email_marketing_agent');
    assert.equal(normalizeRole('email_marketing_executive'), 'email_marketing_agent');
    assert.equal(normalizeRole('qa'), 'qa_agent');
  });

  it('enforces wildcard and alias permission checks', () => {
    assert.equal(roleHasPermission('admin', 'hr.payroll'), true);
    assert.equal(roleHasPermission('agent', 'leads.entry'), true);
    assert.equal(roleHasPermission('agent', 'hr.payroll'), false);
    assert.equal(roleHasPermission('qa_agent', 'qa.audit.page'), true);
  });

  it('blocks external client and vendor roles from hr.* permissions', () => {
    const customMap = { client_admin: ['hr.access', 'hr.payroll', 'dashboard.client'] };
    assert.equal(roleHasPermission('client_admin', 'hr.access', customMap, 'client'), false);
    assert.equal(roleHasPermission('client_admin', 'dashboard.client', customMap, 'client'), true);
  });

  it('matches legacy PHP routes to canonical route keys', () => {
    const match = matchLegacyRoute('/modules/hr/payroll.php');
    assert.equal(match?.key, 'hr.payroll.page');
    const qaMatch = matchLegacyRoute('modules/qa/audit');
    assert.equal(qaMatch?.key, 'qa.audit.page');
  });

  it('filters navigation tree by role and scope', () => {
    const clientNav = getVisibleNavigationForUser('client_admin', 10, null);
    assert.ok(clientNav.some((m) => m.key === 'client_portal'));
    assert.ok(!clientNav.some((m) => m.key === 'hr'));
    assert.ok(!clientNav.some((m) => m.key === 'system'));
  });
});

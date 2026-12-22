import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleNavigationForUser } from '@dfbridge/permissions';

describe('Frontend Navigation & Role Scoping', () => {
  it('shows HR and System menus for admin, hides client/vendor portals', () => {
    const nav = getVisibleNavigationForUser('admin', null, null);
    const keys = nav.map((m) => m.key);
    assert.ok(keys.includes('hr'));
    assert.ok(keys.includes('system'));
    assert.ok(!keys.includes('client_portal'));
    assert.ok(!keys.includes('vendor_portal'));
  });

  it('shows only client portal + dashboard for client_admin', () => {
    const nav = getVisibleNavigationForUser('client_admin', 12, null);
    const keys = nav.map((m) => m.key);
    assert.deepEqual(keys, ['dashboard', 'client_portal']);
  });
});

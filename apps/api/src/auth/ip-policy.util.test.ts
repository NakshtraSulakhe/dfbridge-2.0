import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalizeIp, ipMatchesCidr, ipMatchesWildcard, isIpAllowedByPolicy } from './ip-policy.util';

describe('IP Policy Utilities', () => {
  it('canonicalizes IPv4-mapped IPv6 addresses', () => {
    assert.equal(canonicalizeIp('::ffff:192.168.1.50'), '192.168.1.50');
    assert.equal(canonicalizeIp('invalid-ip'), null);
  });

  it('matches CIDR and wildcard rules accurately', () => {
    assert.equal(ipMatchesCidr('10.20.30.40', '10.20.0.0/16'), true);
    assert.equal(ipMatchesCidr('10.21.30.40', '10.20.0.0/16'), false);
    assert.equal(ipMatchesWildcard('192.168.1.45', '192.168.1.*'), true);
    assert.equal(isIpAllowedByPolicy('203.0.113.10', ['10.0.0.0/8', '203.0.113.10']), true);
    assert.equal(isIpAllowedByPolicy('203.0.113.11', ['10.0.0.0/8', '203.0.113.10']), false);
  });
});

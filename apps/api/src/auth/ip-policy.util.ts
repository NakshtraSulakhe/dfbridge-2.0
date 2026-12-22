import net from 'node:net';

export function canonicalizeIp(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;
  // Strip IPv4-mapped IPv6 prefix ::ffff:
  const cleaned = s.startsWith('::ffff:') ? s.slice(7) : s;
  return net.isIP(cleaned) ? cleaned : null;
}

function ipv4ToInt(ip: string): number | null {
  if (!net.isIPv4(ip)) return null;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

export function ipMatchesCidr(ip: string, cidr: string): boolean {
  const [netAddr, prefixStr] = cidr.split('/');
  const prefix = Number(prefixStr);
  if (!netAddr || Number.isNaN(prefix)) return false;

  const ipInt = ipv4ToInt(ip);
  const netInt = ipv4ToInt(netAddr.trim());
  if (ipInt === null || netInt === null || prefix < 0 || prefix > 32) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (netInt & mask);
}

export function ipMatchesWildcard(ip: string, pattern: string): boolean {
  const escaped = pattern
    .trim()
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(ip);
}

export function isIpAllowedByPolicy(ip: string, allowedRules: string[]): boolean {
  const canon = canonicalizeIp(ip);
  if (!canon) return false;
  for (const rawRule of allowedRules) {
    const rule = (rawRule || '').trim();
    if (!rule) continue;
    if (rule.includes('/') && ipMatchesCidr(canon, rule)) return true;
    if (rule.includes('*') && ipMatchesWildcard(canon, rule)) return true;
    if (canonicalizeIp(rule) === canon) return true;
  }
  return false;
}

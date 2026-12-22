import { randomBytes } from 'node:crypto';

export const SALES_STATUSES = [
  'New',
  'Contacted',
  'Follow-up Required',
  'Meeting Scheduled',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;

export const SALES_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const;

export const SALES_SOURCES = [
  'Manual Outreach',
  'LinkedIn',
  'Referral',
  'Event',
  'Website',
  'Other',
] as const;

export const SALES_DUE_FILTERS = [
  'All',
  'Overdue',
  'Due Today',
  'Due 7 Days',
  'No Follow-up',
] as const;

export const OUTREACH_PRESETS: Record<
  string,
  { label: string; status: (typeof SALES_STATUSES)[number]; hoursOffset: number; note: string }
> = {
  called: {
    label: 'Called',
    status: 'Contacted',
    hoursOffset: 48,
    note: 'Completed discovery call; scheduled follow-up.',
  },
  emailed: {
    label: 'Emailed',
    status: 'Contacted',
    hoursOffset: 48,
    note: 'Sent introductory outreach email.',
  },
  linkedin: {
    label: 'LinkedIn',
    status: 'Contacted',
    hoursOffset: 72,
    note: 'Sent LinkedIn connection & message.',
  },
  voicemail: {
    label: 'No Answer',
    status: 'Follow-up Required',
    hoursOffset: 24,
    note: 'No answer / left voicemail; retry tomorrow.',
  },
  meeting: {
    label: 'Meeting',
    status: 'Meeting Scheduled',
    hoursOffset: 24,
    note: 'Discovery meeting scheduled with stakeholder.',
  },
};

export function extractDomain(input?: string | null): string | null {
  const raw = (input || '').trim().toLowerCase();
  if (!raw) return null;
  if (raw.includes('@') && !raw.includes('://')) {
    const parts = raw.split('@');
    return parts[1]?.trim() || null;
  }
  const withScheme = raw.includes('://') ? raw : `https://${raw}`;
  try {
    const host = new URL(withScheme).hostname.replace(/^www\./, '');
    return host || null;
  } catch {
    return raw.replace(/^www\./, '').split('/')[0] || null;
  }
}

export function buildClientCodeCandidate(companyName: string, randomDigits?: string): string {
  const letters = (companyName || '').toUpperCase().replace(/[^A-Z]/g, '');
  const base = letters.slice(0, 3) || 'CL';
  const rand = randomDigits ?? String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `DFB-${base}-${rand}`;
}

export function buildFallbackClientCode(): string {
  return `DFB-CL-${randomBytes(2).toString('hex')}`;
}

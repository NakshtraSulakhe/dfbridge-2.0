export interface HikvisionAcsEventItem {
  serialNo?: number;
  employeeNoString?: string;
  time?: string;
  attendanceStatus?: string;
  currentVerifyMode?: string;
  major?: number;
  minor?: number;
  name?: string;
}

export interface ParsedBiometricEvent {
  externalEventId: string;
  deviceUserId: string;
  eventTime: string;
  direction: 'IN' | 'OUT' | 'UNKNOWN';
  verifyMode: string;
  rawPayload: Record<string, unknown>;
}

export function mapHikvisionAttendanceStatus(status?: string): 'IN' | 'OUT' | 'UNKNOWN' {
  const s = (status || '').trim().toLowerCase();
  if (s === 'checkin' || s === 'check_in' || s === 'in' || s === 'breakin') return 'IN';
  if (s === 'checkout' || s === 'check_out' || s === 'out' || s === 'breakout') return 'OUT';
  return 'UNKNOWN';
}

export function parseHikvisionAcsEvents(
  items: HikvisionAcsEventItem[],
): ParsedBiometricEvent[] {
  const out: ParsedBiometricEvent[] = [];
  for (const item of items) {
    const empNo = (item.employeeNoString || '').trim();
    const time = (item.time || '').trim();
    if (!empNo || !time) continue;

    const serial = item.serialNo !== undefined ? String(item.serialNo) : `${empNo}_${time}`;
    out.push({
      externalEventId: serial,
      deviceUserId: empNo,
      eventTime: time,
      direction: mapHikvisionAttendanceStatus(item.attendanceStatus),
      verifyMode: (item.currentVerifyMode || 'face').trim(),
      rawPayload: item as unknown as Record<string, unknown>,
    });
  }
  return out;
}

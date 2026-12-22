export interface ShiftDefinition {
  id: number;
  name: string;
  startTime: string; // HH:mm:ss
  endTime: string; // HH:mm:ss
  graceMinutes: number;
  isOvernight: boolean;
  lateThresholdMinutes: number;
  earlyDepartureThresholdMinutes: number;
  workingHoursMinutes: number;
}

export interface AttendanceEventRecord {
  eventType: 'IN' | 'OUT';
  eventTime: Date;
  source: 'MANUAL' | 'BIOMETRIC' | 'CORRECTION';
}

export interface AttendanceCalculationInput {
  workDate: string; // YYYY-MM-DD
  shift: ShiftDefinition | null;
  events: AttendanceEventRecord[];
  breakMinutes: number;
  existingStatus?: string | null;
  halfDayThresholdMinutes?: number; // legacy default: 240 (4h)
  fullDayThresholdMinutes?: number; // legacy default: 465 (7h 45m)
}

export interface AttendanceCalculationResult {
  firstIn: Date | null;
  lastOut: Date | null;
  grossMinutes: number;
  breakMinutes: number;
  workingMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  overtimeMinutes: number;
  missingPunch: boolean;
  status: string;
}

const PRESERVED_LEAVE_STATUSES = new Set([
  'Paid Leave',
  'Unpaid Leave',
  'NCNS',
  'paid_leave',
  'unpaid_leave',
  'ncns',
]);

export function parseTimeToSeconds(hhmmss: string): number {
  const parts = hhmmss.split(':').map(Number);
  return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
}

/**
 * Resolves the effective workDate (YYYY-MM-DD in business timezone) for a punch timestamp.
 * Preserves legacy overnight shift rule from punchIn() (functions.php lines 1736-1744):
 * if shift is overnight (end_time <= start_time) and punch time is before end_time,
 * the punch belongs to the previous calendar day.
 */
export function resolveWorkDateForPunch(
  localDateYmd: string,
  localTimeHms: string,
  prevDateYmd: string,
  shiftToday: ShiftDefinition | null,
  shiftYesterday: ShiftDefinition | null,
): string {
  const punchSec = parseTimeToSeconds(localTimeHms);
  const belongsToYesterday = (s: ShiftDefinition | null) => {
    if (!s) return false;
    const startSec = parseTimeToSeconds(s.startTime);
    const endSec = parseTimeToSeconds(s.endTime);
    return endSec <= startSec && punchSec < endSec;
  };
  if (belongsToYesterday(shiftToday) || belongsToYesterday(shiftYesterday)) {
    return prevDateYmd;
  }
  return localDateYmd;
}

export function calculateAttendanceSummary(
  input: AttendanceCalculationInput,
): AttendanceCalculationResult {
  const sorted = [...input.events].sort((a, b) => a.eventTime.getTime() - b.eventTime.getTime());
  const inEvents = sorted.filter((e) => e.eventType === 'IN');
  const outEvents = sorted.filter((e) => e.eventType === 'OUT');

  const firstIn = inEvents[0]?.eventTime ?? null;
  const lastOut = outEvents.length > 0 ? outEvents[outEvents.length - 1].eventTime : null;

  const existing = (input.existingStatus || '').trim();
  const isLeave = PRESERVED_LEAVE_STATUSES.has(existing);

  if (!firstIn) {
    return {
      firstIn: null,
      lastOut: null,
      grossMinutes: 0,
      breakMinutes: 0,
      workingMinutes: 0,
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      overtimeMinutes: 0,
      missingPunch: outEvents.length > 0,
      status: isLeave ? normalizeLeaveStatusLabel(existing) : 'Absent',
    };
  }

  // Pair IN/OUT events to handle multiple punches per day cleanly
  let grossMinutes = 0;
  let openIn: Date | null = null;
  for (const ev of sorted) {
    if (ev.eventType === 'IN') {
      if (!openIn) openIn = ev.eventTime;
    } else if (ev.eventType === 'OUT' && openIn) {
      const diffMin = Math.floor((ev.eventTime.getTime() - openIn.getTime()) / 60_000);
      if (diffMin > 0) grossMinutes += diffMin;
      openIn = null;
    }
  }

  const missingPunch = openIn !== null;
  const breakMinutes = Math.max(0, input.breakMinutes);
  const workingMinutes = Math.max(0, grossMinutes - breakMinutes);

  let lateMinutes = 0;
  let earlyDepartureMinutes = 0;
  let overtimeMinutes = 0;

  if (input.shift) {
    const grace = Math.min(120, Math.max(0, input.shift.graceMinutes ?? 10));
    const shiftStart = new Date(`${input.workDate}T${input.shift.startTime}Z`);
    let shiftEnd = new Date(`${input.workDate}T${input.shift.endTime}Z`);
    if (shiftEnd <= shiftStart) {
      shiftEnd = new Date(shiftEnd.getTime() + 86_400_000);
    }

    const allowedStart = new Date(shiftStart.getTime() + grace * 60_000);
    if (firstIn > allowedStart) {
      lateMinutes = Math.floor((firstIn.getTime() - allowedStart.getTime()) / 60_000);
    }

    if (lastOut && lastOut < shiftEnd) {
      const earlyDiff = Math.floor((shiftEnd.getTime() - lastOut.getTime()) / 60_000);
      if (earlyDiff >= (input.shift.earlyDepartureThresholdMinutes ?? 15)) {
        earlyDepartureMinutes = earlyDiff;
      }
    }

    const targetWork = input.shift.workingHoursMinutes || (input.fullDayThresholdMinutes ?? 465);
    if (workingMinutes > targetWork) {
      overtimeMinutes = workingMinutes - targetWork;
    }
  }

  const halfMin = input.halfDayThresholdMinutes ?? 240;
  const fullMin = input.fullDayThresholdMinutes ?? 465;

  let status = 'In Progress';
  if (isLeave) {
    status = normalizeLeaveStatusLabel(existing);
  } else if (lastOut && !missingPunch) {
    if (workingMinutes < halfMin) status = 'Absent';
    else if (workingMinutes < fullMin) status = 'Half Day';
    else status = 'Full Day';
  }

  return {
    firstIn,
    lastOut,
    grossMinutes,
    breakMinutes,
    workingMinutes,
    lateMinutes,
    earlyDepartureMinutes,
    overtimeMinutes,
    missingPunch,
    status,
  };
}

function normalizeLeaveStatusLabel(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === 'paid_leave' || lower === 'paid leave') return 'Paid Leave';
  if (lower === 'unpaid_leave' || lower === 'unpaid leave') return 'Unpaid Leave';
  if (lower === 'ncns') return 'NCNS';
  return raw;
}

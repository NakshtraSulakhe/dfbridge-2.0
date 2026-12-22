import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { checkDatabaseHealth, closePool } from '@dfbridge/database';
import {
  calculateAttendanceSummary,
  resolveWorkDateForPunch,
  type ShiftDefinition,
} from './attendance/attendance.calculator';
import { decryptDevicePassword, encryptDevicePassword } from './biometric/biometric.crypto';
import { computePaidLeaveEligibility, type LeavePolicyConfig } from './leaves/leaves.service';
import { ShiftsService } from './shifts/shifts.service';

const morningShift: ShiftDefinition = {
  id: 5,
  name: 'Morning',
  startTime: '09:00:00',
  endTime: '18:00:00',
  graceMinutes: 10,
  isOvernight: false,
  lateThresholdMinutes: 10,
  earlyDepartureThresholdMinutes: 15,
  workingHoursMinutes: 465,
};

const nightShift: ShiftDefinition = {
  id: 2,
  name: 'Night - US',
  startTime: '18:30:00',
  endTime: '03:30:00',
  graceMinutes: 2,
  isOvernight: true,
  lateThresholdMinutes: 2,
  earlyDepartureThresholdMinutes: 15,
  workingHoursMinutes: 465,
};

describe('Milestone 2B — Attendance, Shifts, Biometric & Leaves', () => {
  after(async () => {
    await closePool();
  });

  it('calculates Full Day, Half Day, Absent, Late, Break, and Overtime accurately', () => {
    // Full Day: 09:20 -> 18:30 (550m gross - 60m break = 490m net >= 465m, 10m late after 10m grace, 25m OT)
    const full = calculateAttendanceSummary({
      workDate: '2026-12-18',
      shift: morningShift,
      events: [
        { eventType: 'IN', eventTime: new Date('2026-12-18T09:20:00Z'), source: 'MANUAL' },
        { eventType: 'OUT', eventTime: new Date('2026-12-18T18:30:00Z'), source: 'BIOMETRIC' },
      ],
      breakMinutes: 60,
    });
    assert.equal(full.status, 'Full Day');
    assert.equal(full.workingMinutes, 490);
    assert.equal(full.lateMinutes, 10);
    assert.equal(full.overtimeMinutes, 25);
    assert.equal(full.missingPunch, false);

    // Half Day: 09:00 -> 14:00 (300m >= 240m and < 465m)
    const half = calculateAttendanceSummary({
      workDate: '2026-12-18',
      shift: morningShift,
      events: [
        { eventType: 'IN', eventTime: new Date('2026-12-18T09:00:00Z'), source: 'MANUAL' },
        { eventType: 'OUT', eventTime: new Date('2026-12-18T14:00:00Z'), source: 'MANUAL' },
      ],
      breakMinutes: 0,
    });
    assert.equal(half.status, 'Half Day');
    assert.equal(half.earlyDepartureMinutes, 240);

    // Absent: < 240m
    const absent = calculateAttendanceSummary({
      workDate: '2026-12-18',
      shift: morningShift,
      events: [
        { eventType: 'IN', eventTime: new Date('2026-12-18T09:00:00Z'), source: 'MANUAL' },
        { eventType: 'OUT', eventTime: new Date('2026-12-18T11:00:00Z'), source: 'MANUAL' },
      ],
      breakMinutes: 0,
    });
    assert.equal(absent.status, 'Absent');
  });

  it('handles overnight shift workDate resolution and multiple IN/OUT pairs', () => {
    const wd = resolveWorkDateForPunch(
      '2026-12-19',
      '01:15:00',
      '2026-12-18',
      nightShift,
      nightShift,
    );
    assert.equal(wd, '2026-12-18');

    const multi = calculateAttendanceSummary({
      workDate: '2026-12-18',
      shift: nightShift,
      events: [
        { eventType: 'IN', eventTime: new Date('2026-12-18T18:30:00Z'), source: 'BIOMETRIC' },
        { eventType: 'OUT', eventTime: new Date('2026-12-18T22:30:00Z'), source: 'BIOMETRIC' },
        { eventType: 'IN', eventTime: new Date('2026-12-18T23:00:00Z'), source: 'MANUAL' },
        { eventType: 'OUT', eventTime: new Date('2026-12-19T03:30:00Z'), source: 'MANUAL' },
      ],
      breakMinutes: 0,
    });
    assert.equal(multi.grossMinutes, 510);
    assert.equal(multi.status, 'Full Day');
  });

  it('detects missing punch when last event is IN', () => {
    const open = calculateAttendanceSummary({
      workDate: '2026-12-18',
      shift: morningShift,
      events: [{ eventType: 'IN', eventTime: new Date('2026-12-18T09:05:00Z'), source: 'MANUAL' }],
      breakMinutes: 0,
    });
    assert.equal(open.missingPunch, true);
    assert.equal(open.status, 'In Progress');
  });

  it('encrypts and decrypts biometric device passwords with AES-256-GCM', () => {
    const cipher = encryptDevicePassword('HikvisionSecret!99');
    assert.ok(!cipher.includes('HikvisionSecret'));
    assert.equal(decryptDevicePassword(cipher), 'HikvisionSecret!99');
  });

  it('computes configurable joining-month paid leave eligibility accurately', () => {
    const policy: LeavePolicyConfig = {
      id: 1,
      name: 'Default',
      joiningMinWorkingDays: 10,
      policyEffectiveFrom: '2026-06-01',
      monthlyAccrualDays: 1,
      allowHalfDay: false,
      holidayCountryCode: 'US',
    };
    const emptyHolidays = new Set<string>();
    // Joined 2026-07-02 -> >10 working days left -> eligible in July
    const early = computePaidLeaveEligibility('2026-07-02', policy, emptyHolidays);
    assert.equal(early.eligibleInJoiningMonth, true);
    assert.equal(early.periodStart, '2026-07-02');

    // Joined 2026-07-25 -> <=10 working days left -> starts 2026-08-01
    const late = computePaidLeaveEligibility('2026-07-25', policy, emptyHolidays);
    assert.equal(late.eligibleInJoiningMonth, false);
    assert.equal(late.periodStart, '2026-08-01');
  });

  it('reads existing shifts from MySQL (read-only)', async () => {
    const health = await checkDatabaseHealth();
    if (!health.ok) return;
    const svc = new ShiftsService();
    const shifts = await svc.listShifts();
    assert.ok(shifts.length >= 3);
  });
});

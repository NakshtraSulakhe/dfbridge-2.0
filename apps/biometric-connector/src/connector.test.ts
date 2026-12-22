import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapHikvisionAttendanceStatus, parseHikvisionAcsEvents } from './devices/hikvision/hikvision.parser';

describe('Hikvision DS-K1T343EFWX ISAPI Parser', () => {
  it('maps Hikvision attendanceStatus values accurately', () => {
    assert.equal(mapHikvisionAttendanceStatus('checkIn'), 'IN');
    assert.equal(mapHikvisionAttendanceStatus('checkOut'), 'OUT');
    assert.equal(mapHikvisionAttendanceStatus(undefined), 'UNKNOWN');
  });

  it('parses ISAPI AcsEvent InfoList and skips incomplete records', () => {
    const parsed = parseHikvisionAcsEvents([
      {
        serialNo: 1001,
        employeeNoString: 'TGS-104',
        time: '2026-12-18T09:02:11+05:30',
        attendanceStatus: 'checkIn',
        currentVerifyMode: 'face',
      },
      {
        serialNo: 1002,
        employeeNoString: '',
        time: '2026-12-18T09:05:00+05:30',
      },
    ]);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].externalEventId, '1001');
    assert.equal(parsed[0].deviceUserId, 'TGS-104');
    assert.equal(parsed[0].direction, 'IN');
  });
});

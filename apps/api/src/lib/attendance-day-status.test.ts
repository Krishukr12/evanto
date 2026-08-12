import { describe, expect, it } from 'vitest';
import {
  attendanceDayWeight,
  classifyAttendanceDay,
} from '../lib/attendance-day-status';

describe('classifyAttendanceDay', () => {
  it('marks PRESENT at 8h+', () => {
    expect(classifyAttendanceDay(8)).toBe('PRESENT');
    expect(classifyAttendanceDay(9.5)).toBe('PRESENT');
  });

  it('marks PARTIAL between 5h and 8h', () => {
    expect(classifyAttendanceDay(5)).toBe('PARTIAL');
    expect(classifyAttendanceDay(7.99)).toBe('PARTIAL');
  });

  it('marks ABSENT below 5h', () => {
    expect(classifyAttendanceDay(4.99)).toBe('ABSENT');
    expect(classifyAttendanceDay(0)).toBe('ABSENT');
  });

  it('weights days for attendance %', () => {
    expect(attendanceDayWeight('PRESENT')).toBe(1);
    expect(attendanceDayWeight('PARTIAL')).toBe(0.5);
    expect(attendanceDayWeight('ABSENT')).toBe(0);
  });
});

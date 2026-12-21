import { describe, it, expect } from 'vitest';
import {
  formatDate,
  formatTime,
  formatDateTime,
  isSameDay,
  isToday,
  isPast,
  getMonthMatrix,
  getWeekDays,
} from '../lib/date-utils';

describe('Web date-utils', () => {
  it('handles empty inputs gracefully', () => {
    expect(formatDate('')).toBe('');
    expect(formatTime('')).toBe('');
  });

  it('formats dates, times, and combined datetimes cleanly', () => {
    const sample = new Date('2026-06-15T14:30:00.000Z');
    const dateStr = formatDate(sample);
    const timeStr = formatTime(sample);
    const combined = formatDateTime(sample);

    expect(dateStr.length).toBeGreaterThan(0);
    expect(timeStr.length).toBeGreaterThan(0);
    expect(combined).toContain(' at ');
  });

  it('checks same day and today predicates accurately', () => {
    const d1 = new Date(2026, 4, 10, 9, 15);
    const d2 = new Date(2026, 4, 10, 22, 45);
    const d3 = new Date(2026, 4, 11, 9, 15);

    expect(isSameDay(d1, d2)).toBe(true);
    expect(isSameDay(d1, d3)).toBe(false);
    expect(isToday(new Date())).toBe(true);
    expect(isPast('2000-01-01T00:00:00.000Z')).toBe(true);
    expect(isPast('2099-01-01T00:00:00.000Z')).toBe(false);
  });

  it('builds 7-column month matrices and 7-day week ranges', () => {
    const matrix = getMonthMatrix(2026, 5); // June 2026
    expect(matrix.length).toBeGreaterThanOrEqual(4);
    expect(matrix.length).toBeLessThanOrEqual(6);
    for (const row of matrix) {
      expect(row).toHaveLength(7);
    }

    // First day of week matrix starts on Sunday (0)
    expect(matrix[0]![0]!.getDay()).toBe(0);

    const ref = new Date(2026, 5, 17); // Wednesday
    const week = getWeekDays(ref);
    expect(week).toHaveLength(7);
    expect(week[0]!.getDay()).toBe(0);
    expect(week[6]!.getDay()).toBe(6);
    expect(week.some((d) => isSameDay(d, ref))).toBe(true);
  });
});

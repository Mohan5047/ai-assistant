import type { RecurrenceFrequency } from '@personal-ai-assistant/shared';

const MAX_RECURRENCE_OCCURRENCES = 30;

/**
 * Advances a Date by one interval of DAILY, WEEKLY, or MONTHLY recurrence,
 * clamping month-end dates (e.g. Jan 31 + 1 month -> Feb 28/29 instead of Mar 3).
 */
export function addRecurrenceStep(
  base: Date,
  frequency: RecurrenceFrequency | 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY',
  interval = 1
): Date {
  const safeInterval = Math.max(1, Math.min(30, interval));
  const next = new Date(base.getTime());

  if (frequency === 'DAILY') {
    next.setUTCDate(next.getUTCDate() + safeInterval);
  } else if (frequency === 'WEEKLY') {
    next.setUTCDate(next.getUTCDate() + safeInterval * 7);
  } else if (frequency === 'MONTHLY') {
    const targetDay = base.getUTCDate();
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + safeInterval);
    const daysInMonth = new Date(
      Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
    ).getUTCDate();
    next.setUTCDate(Math.min(targetDay, daysInMonth));
  }

  return next;
}

/**
 * Generates occurrence start dates for a recurring event series (always includes baseDate at index 0).
 */
export function generateEventOccurrenceStarts(
  baseStart: Date,
  frequency: RecurrenceFrequency | 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY',
  interval = 1,
  count?: number,
  endDate?: Date | null
): Date[] {
  if (frequency === 'NONE') return [new Date(baseStart.getTime())];

  const defaultCount = frequency === 'DAILY' ? 7 : frequency === 'WEEKLY' ? 4 : 3;
  const maxOccurrences = Math.min(
    MAX_RECURRENCE_OCCURRENCES,
    count ?? (endDate ? MAX_RECURRENCE_OCCURRENCES : defaultCount)
  );

  const occurrences: Date[] = [];
  let cursor = new Date(baseStart.getTime());

  for (let i = 0; i < maxOccurrences; i++) {
    if (endDate && cursor > endDate && i > 0) break;
    occurrences.push(cursor);
    cursor = addRecurrenceStep(baseStart, frequency, interval * (i + 1));
  }

  return occurrences;
}

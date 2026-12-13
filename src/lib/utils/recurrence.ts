import { RecurrenceFrequency } from '@/types';

export const MAX_RECURRING_OCCURRENCES = 24;
export const MIN_RECURRING_OCCURRENCES = 2;

/**
 * Generates YYYY-MM-DD date strings for a repeating schedule using UTC calendar arithmetic
 * so daylight-saving or local timezone offsets never shift calendar dates.
 */
export function generateRecurringDates(
  startDate: string,
  frequency: RecurrenceFrequency,
  occurrences: number
): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    throw new Error('Start date must be in YYYY-MM-DD format.');
  }

  const count = Math.max(
    MIN_RECURRING_OCCURRENCES,
    Math.min(MAX_RECURRING_OCCURRENCES, Math.floor(occurrences))
  );

  const [yearStr, monthStr, dayStr] = startDate.split('-');
  const startYear = Number(yearStr);
  const startMonth = Number(monthStr); // 1-12
  const startDay = Number(dayStr); // 1-31

  const dates: string[] = [];

  for (let i = 0; i < count; i++) {
    if (frequency === 'WEEKLY' || frequency === 'BIWEEKLY') {
      const stepDays = frequency === 'WEEKLY' ? 7 : 14;
      const d = new Date(Date.UTC(startYear, startMonth - 1, startDay + i * stepDays));
      dates.push(d.toISOString().slice(0, 10));
    } else {
      // MONTHLY: advance month, clamping day-of-month to the target month's last day
      const totalMonths = startYear * 12 + (startMonth - 1) + i;
      const targetYear = Math.floor(totalMonths / 12);
      const targetMonthIndex = totalMonths % 12; // 0-11
      const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
      const clampedDay = Math.min(startDay, daysInTargetMonth);
      const d = new Date(Date.UTC(targetYear, targetMonthIndex, clampedDay));
      dates.push(d.toISOString().slice(0, 10));
    }
  }

  return dates;
}

export function formatRecurrenceLabel(frequency: RecurrenceFrequency): string {
  switch (frequency) {
    case 'WEEKLY':
      return 'Weekly';
    case 'BIWEEKLY':
      return 'Every 2 Weeks';
    case 'MONTHLY':
      return 'Monthly';
    default:
      return frequency;
  }
}

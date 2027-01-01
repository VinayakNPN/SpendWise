import { format } from 'date-fns';

/**
 * Timestamps are stored in UTC, but a "day" or "month" always means the one on the
 * user's own clock. Never compare days by slicing an ISO string: 1:30 am in India is
 * still the previous day in UTC.
 */
const isDateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Local calendar day, e.g. "2027-01-14". */
export const localDayKey = (value: Date | string = new Date()): string => {
  if (typeof value === 'string' && isDateOnly(value)) return value;
  return format(new Date(value), 'yyyy-MM-dd');
};

/** Local calendar month, e.g. "2027-01". */
export const localMonthKey = (value: Date | string = new Date()): string => localDayKey(value).slice(0, 7);

/** The given day of a month, or that month's last day when it is shorter. */
export const dayInMonth = (year: number, month: number, day: number): Date => {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay));
};

/**
 * Next due date for a repeating payment. `dueDay` is the day the user originally chose,
 * so a bill due on the 31st goes 31 Jan, 28 Feb, 31 Mar instead of sticking at 28.
 */
export const nextDueDate = (current: Date, frequency: string, dueDay: number = current.getDate()): Date => {
  const moveMonths = (count: number) => {
    const next = dayInMonth(current.getFullYear(), current.getMonth() + count, dueDay);
    next.setHours(current.getHours(), current.getMinutes(), current.getSeconds(), current.getMilliseconds());
    return next;
  };
  const moveDays = (count: number) => {
    const next = new Date(current);
    next.setDate(next.getDate() + count);
    return next;
  };

  switch (frequency) {
    case 'DAILY': return moveDays(1);
    case 'WEEKLY': return moveDays(7);
    case 'MONTHLY': return moveMonths(1);
    case 'QUARTERLY': return moveMonths(3);
    case 'YEARLY': return moveMonths(12);
    default: throw new Error(`Unknown payment frequency: ${frequency}`);
  }
};

import { differenceInCalendarDays, format } from 'date-fns';
import type { RecurringPaymentFrequency } from '../../state/types';

export const FREQUENCY_TEXT: Record<RecurringPaymentFrequency, string> = { DAILY: 'every day', WEEKLY: 'every week', MONTHLY: 'every month', QUARTERLY: 'every 3 months', YEARLY: 'every year' };
export const FREQUENCIES: { id: RecurringPaymentFrequency; label: string }[] = [{ id: 'MONTHLY', label: 'Month' }, { id: 'WEEKLY', label: 'Week' }, { id: 'QUARTERLY', label: '3 months' }, { id: 'YEARLY', label: 'Year' }];

/** "Due tomorrow", "Was due Mon 11 Jan" or "Due Wed 20 Jan". */
export const dueText = (due: Date, now: Date = new Date()) => {
  const days = differenceInCalendarDays(due, now);
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `${days < 0 ? 'Was due' : 'Due'} ${format(due, due.getFullYear() === now.getFullYear() ? 'EEE d MMM' : 'd MMM yyyy')}`;
};

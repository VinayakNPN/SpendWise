import { format, subDays } from 'date-fns';
import type { CurrencyCode, Expense, Investment, RecurringPayment } from '../state/types';
import { localDayKey } from './dates';
import { valueInvestment } from './investments';
import { formatMoney } from './money';

export type Reminder = { id: string; title: string; body: string; date: Date };

const HORIZON_DAYS = 45;
const MAX_REMINDERS = 50; // phones limit how many an app may queue

/** Three evenings in a row, then weekly: someone who ignores three is not helped by a fourth. */
const EVENING_OFFSETS = [0, 1, 2, 9, 16];

const at = (day: Date, hour: number, offsetDays = 0) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + offsetDays, hour);

type Input = {
  now: Date;
  expenses: Expense[];
  payments: RecurringPayment[];
  investments: Investment[];
  eveningReminder: boolean;
  /** Keep amounts off the lock screen. */
  hideAmounts: boolean;
  currency?: CurrencyCode;
};

/** Works out every reminder from now on. Re-run after each change; the old queue is replaced. */
export const planReminders = ({ now, expenses, payments, investments, eveningReminder, hideAmounts, currency }: Input): Reminder[] => {
  const reminders: Reminder[] = [];
  const amount = (value: number) => (hideAmounts ? '' : `, ${formatMoney(value, false, currency)}`);

  if (eveningReminder) {
    const loggedToday = expenses.some((expense) => localDayKey(expense.date) === localDayKey(now));
    const firstEvening = loggedToday || now >= at(now, 21) ? 1 : 0;
    EVENING_OFFSETS.forEach((offset) => reminders.push({
      id: `evening-${offset}`,
      title: 'Anything to add today?',
      body: 'Log what you spent and keep your streak going.',
      date: at(now, 21, firstEvening + offset),
    }));
  }

  for (const payment of payments) {
    if (payment.status === 'PAID' || payment.status === 'SKIPPED') continue;
    const due = new Date(payment.next_due);
    reminders.push(
      { id: `bill-eve-${payment.id}`, title: `${payment.name} is due tomorrow`, body: `Due ${format(due, 'd MMMM')}${amount(payment.amount)}.`, date: at(due, 18, -1) },
      { id: `bill-day-${payment.id}`, title: `${payment.name} is due today`, body: `Mark it paid once it goes through${amount(payment.amount)}.`, date: at(due, 9) },
    );
  }

  for (const investment of investments) {
    const { matures } = valueInvestment(investment, now);
    if (!matures) continue;
    reminders.push({
      id: `matures-${investment.id}`,
      title: `${investment.name} ends in a week`,
      body: `Decide what the money does next${amount(matures.value)}.`,
      date: at(subDays(matures.on, 7), 10),
    });
  }

  const horizon = at(now, 23, HORIZON_DAYS);
  return reminders
    .filter((reminder) => reminder.date > now && reminder.date <= horizon)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, MAX_REMINDERS);
};

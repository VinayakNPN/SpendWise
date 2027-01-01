import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns';
import type { BudgetState, Category, Debt, Expense, Goal, Investment, RecurringPayment } from '../state/types';
import { getBudgetCycle } from './finance';
import { currentSipTerms, kindOf, nextInstalment, valueInvestment } from './investments';

const PER_MONTH: Record<RecurringPayment['frequency'], number> = { DAILY: 30, WEEKLY: 52 / 12, MONTHLY: 1, QUARTERLY: 1 / 3, YEARLY: 1 / 12 };

type Input = {
  now?: Date;
  budget: BudgetState;
  expenses: Expense[];
  categories: Category[];
  payments: RecurringPayment[];
  debts: Debt[];
  goals: Goal[];
  investments: Investment[];
};

const isSpend = (expense: Expense) => expense.type === 'EXPENSE' || !expense.type;
const sum = <T,>(items: T[], amount: (item: T) => number) => items.reduce((total, item) => total + amount(item), 0);

/** What leaves for investments each month, as things stand today. */
const monthlyInvesting = (investments: Investment[], now: Date) => sum(investments, (investment) => {
  const kind = kindOf(investment);
  if (kind === 'FUND') return currentSipTerms(investment, now).amount;
  const { matures } = valueInvestment(investment, now);
  return kind === 'RD' && matures && matures.on > now ? investment.monthly_amount : 0;
});

/**
 * The one number on Today. Take-home pay, less bills, investments and goals, leaves the money
 * to spend. What remains of it is shared equally over the days left, today included.
 *
 * Without a take-home amount there is nothing to split, so the monthly limit is used as it is.
 */
export const planToday = ({ now = new Date(), budget, expenses, categories, payments, debts, goals, investments }: Input) => {
  const cycle = getBudgetCycle(budget.paycheckDate, 0, now);
  const takeHome = budget.monthlyIncome ?? 0;
  const fixed = new Set(categories.filter((category) => category.is_fixed).map((category) => category.name));
  /** Bills are set aside first, so paying one must not reduce today's number again. */
  const isBill = (expense: Expense) => takeHome > 0 && (expense.source === 'RECURRING' || fixed.has(expense.category));

  const spends = expenses.filter((expense) => isSpend(expense) && new Date(expense.date) >= cycle.start && new Date(expense.date) <= cycle.end);
  const billsPaid = sum(spends.filter(isBill), (expense) => expense.amount);
  const today = startOfDay(now);
  const daily = spends.filter((expense) => !isBill(expense));
  const spentBefore = sum(daily.filter((expense) => new Date(expense.date) < today), (expense) => expense.amount);
  const spentToday = sum(daily.filter((expense) => new Date(expense.date) >= today), (expense) => expense.amount);

  const billsPlanned = sum(payments, (payment) => payment.amount * PER_MONTH[payment.frequency])
    + sum(debts.filter((debt) => debt.outstanding > 0), (debt) => debt.min_payment * PER_MONTH[debt.frequency]);
  const bills = Math.round(Math.max(billsPlanned, billsPaid));
  const invest = Math.round(monthlyInvesting(investments, now));
  const saving = Math.round(sum(goals.filter((goal) => !goal.completed && !goal.isDebt), (goal) => goal.monthly_contribution ?? 0));
  const spend = takeHome > 0 ? takeHome - bills - invest - saving : budget.monthlyLimit;

  const daysLeft = differenceInCalendarDays(cycle.end, now) + 1;
  const leftBefore = spend - spentBefore;
  const share = Math.max(0, Math.floor(leftBefore / daysLeft));
  const leftInCycle = leftBefore - spentToday;
  return {
    cycle, takeHome, daysLeft, billsPaid, spentBefore, spentToday, share, leftInCycle, isBill,
    parts: takeHome > 0 ? { bills, invest, goals: saving, spend } : null,
    spend,
    leftBefore,
    left: share - spentToday,
    tomorrow: daysLeft > 1 ? Math.max(0, Math.floor(leftInCycle / (daysLeft - 1))) : null,
  };
};

export type Upcoming = { key: string; name: string; date: Date; amount: number; holdingId?: string };

/** Bills and SIPs due in the next 30 days, soonest first. Overdue bills stay until they are marked. */
export const comingUp = (payments: RecurringPayment[], investments: Investment[], now: Date = new Date()): Upcoming[] => {
  const bills = payments
    .filter((payment) => payment.status !== 'PAID' && payment.status !== 'SKIPPED')
    .map((payment) => ({ key: payment.id, name: payment.name, date: new Date(payment.next_due), amount: payment.amount }));
  const sips = investments.filter((investment) => kindOf(investment) === 'FUND').flatMap((investment) => {
    const next = nextInstalment(investment, now);
    return next ? [{ key: investment.id, name: investment.name, date: next.date, amount: next.amount, holdingId: investment.id }] : [];
  });
  return [...bills, ...sips].filter((item) => item.date <= addDays(now, 30)).sort((a, b) => a.date.getTime() - b.date.getTime());
};

const MIN_CHANGE = 200; // smaller differences are noise, not news

/** The category that grew most against the same days of last cycle, or null if nothing stands out. */
export const biggestRise = (expenses: Expense[], paycheckDate: number | undefined, now: Date = new Date()) => {
  const current = getBudgetCycle(paycheckDate, 0, now);
  const previous = getBudgetCycle(paycheckDate, -1, now);
  const sameDay = addDays(previous.start, differenceInCalendarDays(now, current.start));
  const totals = (from: Date, to: Date) => {
    const byCategory: Record<string, { amount: number; count: number }> = {};
    expenses.filter((expense) => isSpend(expense) && new Date(expense.date) >= from && new Date(expense.date) <= to).forEach((expense) => {
      const entry = (byCategory[expense.category] ??= { amount: 0, count: 0 });
      entry.amount += expense.amount;
      entry.count += 1;
    });
    return byCategory;
  };
  const before = totals(previous.start, new Date(Math.min(addDays(startOfDay(sameDay), 1).getTime() - 1, previous.end.getTime())));
  const after = totals(current.start, now);
  if (Object.keys(before).length === 0) return null;

  const [top] = Object.entries(after)
    .map(([category, { amount, count }]) => ({ category, more: amount - (before[category]?.amount ?? 0), count, countBefore: before[category]?.count ?? 0 }))
    .sort((a, b) => b.more - a.more);
  return top && top.more >= MIN_CHANGE ? top : null;
};

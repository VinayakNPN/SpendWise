import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns';
import type { BudgetState, Category, Debt, Expense, Goal, Income, Investment, RecurringPayment } from '../state/types';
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
  incomes?: Income[];
};

export const isSpend = (expense: Expense) => expense.type === 'EXPENSE' || !expense.type;
const sum = <T,>(items: T[], amount: (item: T) => number) => items.reduce((total, item) => total + amount(item), 0);

/** What leaves for investments each month, as things stand today. */
const monthlyInvesting = (investments: Investment[], now: Date) => sum(investments, (investment) => {
  const kind = kindOf(investment);
  if (kind === 'FUND') return currentSipTerms(investment, now).amount;
  const { matures } = valueInvestment(investment, now);
  return kind === 'RD' && matures && matures.on > now ? investment.monthly_amount : 0;
});

/** Other income this month: what came in once during it, and what repeats every month. */
const otherIncome = (incomes: Income[], cycle: { start: Date; end: Date }) => sum(
  incomes.filter(({ date, is_recurring }) => new Date(date) <= cycle.end && (is_recurring || new Date(date) >= cycle.start)),
  (income) => income.amount,
);

/**
 * The one number on Today. Take-home pay, less bills, investments and goals, leaves the money
 * to spend. What remains of it is shared equally over the days left, today included.
 *
 * Without a take-home amount there is nothing to split, so the monthly limit is used as it is.
 */
export const planToday = ({ now = new Date(), budget, expenses, categories, payments, debts, goals, investments, incomes = [] }: Input) => {
  const cycle = getBudgetCycle(budget.paycheckDate, 0, now);
  const pay = budget.monthlyIncome ?? 0;
  const extra = otherIncome(incomes, cycle);
  const takeHome = pay + extra;
  const split = budget.split;
  const ownNames = new Set(split?.own.map((part) => part.name));
  const fixed = new Set(categories.filter((category) => category.is_fixed).map((category) => category.name));
  /** Bills and the user's own parts are set aside first, so paying one must not reduce today's number again. */
  const isBill = (expense: Expense) => takeHome > 0 && (expense.source === 'RECURRING' || fixed.has(expense.category) || ownNames.has(expense.category));

  const spends = expenses.filter((expense) => isSpend(expense) && new Date(expense.date) >= cycle.start && new Date(expense.date) <= cycle.end);
  const setAside = spends.filter(isBill);
  const billsPaid = sum(setAside.filter((expense) => !ownNames.has(expense.category)), (expense) => expense.amount);
  const today = startOfDay(now);
  const daily = spends.filter((expense) => !isBill(expense));
  const spentBefore = sum(daily.filter((expense) => new Date(expense.date) < today), (expense) => expense.amount);
  const spentToday = sum(daily.filter((expense) => new Date(expense.date) >= today), (expense) => expense.amount);

  const perMonth = (payment: RecurringPayment) => payment.amount * PER_MONTH[payment.frequency];
  const own = (split?.own ?? []).map(({ name, amount }) => {
    const paid = sum(setAside.filter((expense) => expense.category === name), (expense) => expense.amount);
    return { name, paid, amount: Math.round(Math.max(amount, paid, sum(payments.filter((payment) => payment.category === name), perMonth))) };
  });
  /** What the bills, SIPs and goals already entered cost each month. The split can't go below it. */
  const committed = {
    bills: Math.round(sum(payments.filter((payment) => !ownNames.has(payment.category)), perMonth)
      + sum(debts.filter((debt) => debt.outstanding > 0), (debt) => debt.min_payment * PER_MONTH[debt.frequency])),
    invest: Math.round(monthlyInvesting(investments, now)),
    goals: Math.round(sum(goals.filter((goal) => !goal.completed && !goal.isDebt), (goal) => goal.monthly_contribution ?? 0)),
  };
  const bills = Math.round(Math.max(split?.bills ?? 0, committed.bills, billsPaid));
  const invest = Math.max(split?.invest ?? 0, committed.invest);
  const saving = Math.max(split?.goals ?? 0, committed.goals);
  const ownTotal = sum(own, (part) => part.amount);
  const spend = takeHome > 0 ? takeHome - bills - invest - saving - ownTotal : budget.monthlyLimit;

  const daysLeft = differenceInCalendarDays(cycle.end, now) + 1;
  const startedOn = budget.startedOn ? startOfDay(new Date(budget.startedOn)) : null;
  const unseenDays = startedOn && startedOn <= now ? Math.max(0, differenceInCalendarDays(startedOn, cycle.start)) : 0;
  const unseenSpend = startedOn
    ? Math.round(Math.max(0, spend) * unseenDays / (differenceInCalendarDays(cycle.end, cycle.start) + 1)) - sum(daily.filter((expense) => new Date(expense.date) < startedOn), (expense) => expense.amount)
    : 0;
  /** In the month someone starts, the days before it count as spent at an even pace, or their first number would be far too high. */
  const beforeStart = Math.max(0, unseenSpend);
  const leftBefore = spend - beforeStart - spentBefore;
  const share = Math.max(0, Math.floor(leftBefore / daysLeft));
  const leftInCycle = leftBefore - spentToday;
  return {
    cycle, pay, extra, takeHome, daysLeft, daily, billsPaid, beforeStart, spentBefore, spentToday, share, leftInCycle, isBill, own, committed,
    parts: takeHome > 0 ? { bills, invest, goals: saving, own: ownTotal, spend } : null,
    spend,
    leftBefore,
    left: share - spentToday,
    tomorrow: daysLeft > 1 ? Math.max(0, Math.floor(leftInCycle / (daysLeft - 1))) : null,
  };
};

export type Upcoming = { key: string; name: string; date: Date; amount: number; kind: 'BILL' | 'SIP' | 'LOAN' };

/** Bills, loan payments and SIPs due in the next 30 days, soonest first. Overdue bills stay until they are marked. */
export const comingUp = (payments: RecurringPayment[], investments: Investment[], debts: Debt[] = [], now: Date = new Date()): Upcoming[] => {
  const bills: Upcoming[] = payments
    .filter((payment) => payment.status !== 'PAID' && payment.status !== 'SKIPPED')
    .map((payment) => ({ key: payment.id, name: payment.name, date: new Date(payment.next_due), amount: payment.amount, kind: 'BILL' }));
  const loans: Upcoming[] = debts
    .filter((debt) => debt.outstanding > 0 && debt.min_payment > 0)
    .map((debt) => ({ key: debt.id, name: debt.name, date: new Date(debt.next_payment_date), amount: Math.min(debt.min_payment, debt.outstanding), kind: 'LOAN' }));
  const sips: Upcoming[] = investments.filter((investment) => kindOf(investment) === 'FUND').flatMap((investment) => {
    const next = nextInstalment(investment, now);
    return next ? [{ key: investment.id, name: investment.name, date: next.date, amount: next.amount, kind: 'SIP' as const }] : [];
  });
  return [...bills, ...loans, ...sips].filter((item) => item.date <= addDays(now, 30)).sort((a, b) => a.date.getTime() - b.date.getTime());
};

const MIN_CHANGE = 200; // smaller differences are noise, not news

/** How each category moved against the same days of last month, the biggest move first. Empty without a last month. */
export const categoryChanges = (expenses: Expense[], paycheckDate: number | undefined, now: Date = new Date()) => {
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
  if (Object.keys(before).length === 0) return [];
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((category) => ({
      category,
      more: (after[category]?.amount ?? 0) - (before[category]?.amount ?? 0),
      count: after[category]?.count ?? 0,
      countBefore: before[category]?.count ?? 0,
    }))
    .filter(({ more }) => Math.abs(more) >= MIN_CHANGE)
    .sort((a, b) => Math.abs(b.more) - Math.abs(a.more));
};

/** The category that grew most, or null if nothing stands out. */
export const biggestRise = (expenses: Expense[], paycheckDate: number | undefined, now: Date = new Date()) =>
  categoryChanges(expenses, paycheckDate, now).find(({ more }) => more > 0) ?? null;

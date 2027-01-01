import { addMonths } from 'date-fns';
import type { BudgetSplit, Category, Debt, Expense, Goal, HelpTopic } from '../state/types';
import { calculateGoalProgress } from './finance';

const MAX_MONTHS = 600;

/** How far a goal is, and the month it will be ready at its monthly amount. */
export const goalProgress = (goal: Goal, entries: Expense[], now: Date = new Date()) => {
  const saved = Math.max(0, (goal.savedAmount ?? 0) + calculateGoalProgress(goal.id, goal.account_id, entries));
  const left = Math.max(0, goal.targetAmount - saved);
  const monthly = goal.monthly_contribution ?? 0;
  const months = left === 0 ? 0 : monthly > 0 ? Math.ceil(left / monthly) : null;
  return { saved, left, monthly, months, readyOn: months !== null && months <= MAX_MONTHS ? addMonths(now, months) : null };
};

/** When a loan ends at its usual payment, and the interest still to come. Null when the payment never clears it. */
export const loanPlan = (debt: Pick<Debt, 'outstanding' | 'interest_rate' | 'min_payment' | 'frequency'>, now: Date = new Date()) => {
  const payment = debt.min_payment;
  const rate = debt.interest_rate / 1200;
  if (debt.frequency !== 'MONTHLY' || payment <= 0) return null;
  let left = debt.outstanding;
  let interest = 0;
  let months = 0;
  while (left > 0.5) {
    const charged = left * rate;
    if (payment <= charged || months >= MAX_MONTHS) return null;
    interest += charged;
    left = left + charged - payment;
    months += 1;
  }
  return { months, interest: Math.round(interest), endsOn: addMonths(now, months) };
};

export type Limit = { category: string; limit: number; spent: number; left: number };

/**
 * Spending limits for the month, the most used first, and what is left for everything else.
 * `daily` is this month's spending without bills, so bills never eat into a limit.
 */
export const spendingLimits = (categories: Category[], daily: Expense[], spend: number) => {
  const spentOn = (name: string) => daily.filter((entry) => entry.category === name).reduce((sum, entry) => sum + entry.amount, 0);
  const limits: Limit[] = categories
    .filter((category) => !category.is_fixed && category.monthly_limit > 0)
    .map(({ name, monthly_limit: limit }) => {
      const spent = spentOn(name);
      return { category: name, limit, spent, left: limit - spent };
    })
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
  const limited = new Set(limits.map(({ category }) => category));
  const spentElsewhere = daily.filter((entry) => !limited.has(entry.category)).reduce((sum, entry) => sum + entry.amount, 0);
  const limitElsewhere = spend - limits.reduce((sum, { limit }) => sum + limit, 0);
  return { limits, rest: { limit: Math.max(0, limitElsewhere), spent: spentElsewhere, left: limitElsewhere - spentElsewhere }, over: Math.max(0, -limitElsewhere) };
};

const STEP = 500;
const toStep = (amount: number, step = STEP) => Math.round(amount / step) * step;

/** A starting split from what the person wants help with. They change it on the next screen. */
export const suggestSplit = (takeHome: number, helpWith: HelpTopic[]): BudgetSplit => ({
  bills: toStep(takeHome * (helpWith.includes('loan') ? 0.4 : 0.3)),
  invest: helpWith.includes('invest') ? toStep(takeHome * 0.15) : 0,
  goals: helpWith.includes('save') ? toStep(takeHome * 0.1) : 0,
  own: [],
});

/** Scales the limits to fit the money there is, keeping their proportions. Leaves 15% for everything else. */
export const fitLimits = (categories: Category[], spend: number): { id: string; limit: number }[] => {
  const open = categories.filter((category) => !category.is_fixed && category.monthly_limit > 0);
  const total = open.reduce((sum, category) => sum + category.monthly_limit, 0);
  if (total === 0 || spend <= 0) return [];
  return open.map(({ id, monthly_limit }) => ({ id, limit: Math.max(100, Math.floor((monthly_limit / total) * spend * 0.85 / 100) * 100) }));
};

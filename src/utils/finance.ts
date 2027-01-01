import { differenceInCalendarDays, startOfWeek, subDays } from "date-fns";
import { computeDynamicPFBalance } from './pfCalculator';
import { dayInMonth, localDayKey } from './dates';
import type { BudgetState, Expense, Account, Goal, Investment, Income, UserPreferences } from "../state/types";

export const calculateAccountBalance = (account: Account, transactions: Expense[]) => {
  let balance = account.opening_balance ?? account.balance ?? 0;
  for (const t of transactions) {
    if (t.type === 'TRANSFER') {
      if (t.from_account_id === account.id || t.account_id === account.id) balance -= t.amount;
      if (t.to_account_id === account.id) balance += t.amount;
    } else if (t.type === 'INCOME' || t.type === 'REFUND') {
      if (t.account_id === account.id || t.to_account_id === account.id) balance += t.amount;
    } else {
      // Default EXPENSE / ADJ / INVESTMENT
      if (t.account_id === account.id || t.from_account_id === account.id) balance -= t.amount;
    }
  }
  return balance;
};

export const calculateGoalProgress = (goalId: string, accountId: string | undefined, transactions: Expense[]) => {
  const targetId = accountId || goalId; // Fallback to goalId as a pseudo-account if no real account is linked
  return transactions.reduce((acc, t) => {
    if ((t.type === 'TRANSFER' || t.type === 'INVESTMENT_CONTRIBUTION') && t.to_account_id === targetId) return acc + t.amount;
    if ((t.type === 'TRANSFER' || t.type === 'INVESTMENT_WITHDRAWAL') && (t.from_account_id === targetId || t.account_id === targetId)) return acc - t.amount;
    return acc;
  }, 0);
};

/**
 * Current net worth = actual cash + actual invested amounts − outstanding debt
 * Projected future value is NOT included (per spec: "Current net worth ≠ projected future wealth")
 */
export const calculateNetWorth = (accounts: Account[], goals: Goal[], investments: Investment[], incomes: Income[] = [], transactions: Expense[] = [], preferences?: UserPreferences, debts: any[] = []) => {
  // Real account balances derived from transactions
  const accountsTotal = accounts.reduce((sum, acc) => sum + calculateAccountBalance(acc, transactions), 0);
  
  // Only actual invested amount, NOT projected future value
  const investmentsActual = investments.reduce((sum, inv) => {
    // If current_value is set (portfolio tracking), use it
    if (inv.current_value !== undefined && inv.current_value !== null) return sum + inv.current_value;
    // If invested_amount is set, use it
    if (inv.invested_amount !== undefined && inv.invested_amount !== null) return sum + inv.invested_amount;
    // Fallback: estimate from monthly_amount × months elapsed
    const startDate = new Date(inv.startDate);
    const now = new Date();
    const monthsElapsed = Math.max(0, (now.getFullYear() - startDate.getFullYear()) * 12 + (now.getMonth() - startDate.getMonth()));
    return sum + (inv.monthly_amount * Math.min(monthsElapsed, inv.tenureMonths));
  }, 0);

  const pfBalance = preferences?.pfConfig ? computeDynamicPFBalance(preferences.pfConfig).currentBalance : 0;

  // Money moved into a goal that has no account of its own. It left an account above, so count it here.
  const goalSavings = goals
    .filter(g => !g.isDebt && !g.account_id)
    .reduce((sum, g) => sum + Math.max(0, calculateGoalProgress(g.id, undefined, transactions)), 0);

  const assets = accountsTotal + investmentsActual + pfBalance + goalSavings;

  const explicitDebtsTotal = debts.reduce((sum, d) => sum + (d.outstanding || 0), 0);

  // Only debt goals are owed. A savings target is a plan, not a liability.
  const goalLiabilities = goals
    .filter(g => g.isDebt && !g.completed)
    .reduce((sum, g) => sum + Math.max(0, g.targetAmount - calculateGoalProgress(g.id, g.account_id, transactions)), 0);

  const liabilities = goalLiabilities + explicitDebtsTotal;
  return { netWorth: assets - liabilities, assets, liabilities, accountsTotal, investmentsActual, pfBalance, goalSavings, explicitDebtsTotal, goalLiabilities };
};

export const formatMoney = (val: number | string | undefined | null, isPrivacyEnabled: boolean = false) => {
  if (isPrivacyEnabled) return "₹•••••";
  const num = Number(val);
  if (Number.isNaN(num) || num == null || val === "") return "₹0";
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
};

export const parseInputMoney = (val: string | number | undefined | null): string => {
  if (val === null || val === undefined) return "";
  return String(val).replace(/[^0-9]/g, "");
};

export const formatInputMoney = (val: string | number | undefined | null): string => {
  const parsed = parseInputMoney(val);
  if (!parsed) return "";
  return Number(parsed).toLocaleString('en-IN');
};

/** Budget cycle from payday to the day before the next one. `offset` -1 is the previous cycle. */
export const getBudgetCycle = (paycheckDate: number = 1, offset: number = 0, now: Date = new Date()) => {
  const payday = Math.max(1, Math.min(31, Math.round(paycheckDate)));
  const thisMonthsPayday = dayInMonth(now.getFullYear(), now.getMonth(), payday);
  const startMonth = now.getMonth() + (now < thisMonthsPayday ? -1 : 0) + offset;

  const start = dayInMonth(now.getFullYear(), startMonth, payday);
  const end = dayInMonth(now.getFullYear(), startMonth + 1, payday);
  end.setMilliseconds(-1); // 23:59:59.999 of the day before
  return { start, end };
};

export const getCurrentBudgetCycle = (paycheckDate: number = 1) => getBudgetCycle(paycheckDate);

const isSpend = (e: Expense) => e.type === 'EXPENSE' || !e.type;

const inCycle = (dateStr: string, paycheckDate: number, offset: number) => {
  const { start, end } = getBudgetCycle(paycheckDate, offset);
  const d = new Date(dateStr);
  return d >= start && d <= end;
};

export const inCurrentCycle = (dateStr: string, paycheckDate: number = 1) => inCycle(dateStr, paycheckDate, 0);

export const monthlySpend = (expenses: Expense[], paycheckDate: number = 1, offset: number = 0) =>
  expenses
    .filter((e) => isSpend(e) && inCycle(e.date, paycheckDate, offset))
    .reduce((acc, item) => acc + item.amount, 0);

/** Extra income for this cycle: one-off income received in it, plus income that repeats every month. */
export const monthlyExtraIncome = (incomes: Income[], paycheckDate: number = 1) => {
  const { end } = getBudgetCycle(paycheckDate);
  return incomes
    .filter((i) => inCurrentCycle(i.date, paycheckDate) || (i.is_recurring && new Date(i.date) <= end))
    .reduce((sum, i) => sum + i.amount, 0);
};

export const categorySpend = (expenses: Expense[], paycheckDate: number = 1) => {
  const map: Record<string, number> = {};
  for (const item of expenses.filter((e) => isSpend(e) && inCurrentCycle(e.date, paycheckDate))) {
    map[item.category] = (map[item.category] ?? 0) + item.amount;
  }
  return map;
};

export const budgetSignals = (expenses: Expense[], budget: BudgetState) => {
  const pd = budget.paycheckDate || 1;
  const monthSpent = monthlySpend(expenses, pd);
  
  const effectiveLimit = budget.monthlyLimit || budget.monthlyIncome || 0;
  
  const ratio = effectiveLimit ? monthSpent / effectiveLimit : 0;
  
  const { start, end } = getCurrentBudgetCycle(pd);
  const now = new Date();
  
  const daysLeft = Math.max(0, differenceInCalendarDays(end, now));
  const dayOfCycle = Math.max(1, differenceInCalendarDays(now, start) + 1);
  const totalDays = differenceInCalendarDays(end, start) + 1;
  
  const perDay = monthSpent / dayOfCycle;
  const idealPerDay = effectiveLimit / totalDays;
  const budgetLeft = Math.max(0, effectiveLimit - monthSpent);
  const safeToSpendToday = Math.max(0, Math.min(budgetLeft, (daysLeft > 0 ? budgetLeft / daysLeft : budgetLeft)));
  const paceRatio = idealPerDay ? perDay / idealPerDay : 0;
  const projected = perDay * totalDays;
  const projectedOvershoot = Math.max(0, projected - effectiveLimit);
  return { monthSpent, ratio, daysLeft, perDay, idealPerDay, safeToSpendToday, budgetLeft, paceRatio, projected, projectedOvershoot };
};

export const categoryStatus = (spent: number, limit: number) => {
  if (!limit) return { ratio: 0, badge: "No limit", tone: "#C3CBC8", bar: "#B5BEBA" };
  const ratio = spent / limit;
  if (ratio >= 1) return { ratio, badge: "🔴 Over", tone: "#A23D3D", bar: "#E05555" };
  if (ratio >= 0.9) return { ratio, badge: "🟠 90%", tone: "#A05C22", bar: "#F59E0B" };
  if (ratio >= 0.7) return { ratio, badge: "🟡 70%", tone: "#7B6B24", bar: "#EAB308" };
  return { ratio, badge: "Healthy", tone: "#2E6A5A", bar: "#2D8A73" };
};

export const topThreeCategories = (expenses: Expense[], paycheckDate: number = 1) => {
  const split = categorySpend(expenses, paycheckDate);
  const total = Object.values(split).reduce((a, b) => a + b, 0);
  return Object.entries(split)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, value]) => ({ name, value, pct: total ? Math.round((value / total) * 100) : 0 }));
};

/** Days in a row without spending, up to 30. Days before the first entry don't count: nobody was logging yet. */
export const currentNoSpendStreak = (expenses: Expense[]) => {
  const spendDays = new Set(expenses.filter(isSpend).map((e) => localDayKey(e.date)));
  if (expenses.length === 0) return 0;
  const firstDay = expenses.map((e) => localDayKey(e.date)).reduce((a, b) => (a < b ? a : b));

  let streak = 0;
  for (let i = 0; i < 30; i += 1) {
    const day = localDayKey(subDays(new Date(), i));
    if (day < firstDay || spendDays.has(day)) break;
    streak += 1;
  }
  return streak;
};

/**
 * This week so far against the same days of last week, so Monday isn't compared with a full week.
 * `diffPct` is null when last week has no spending to compare with.
 */
export const weeklyReport = (expenses: Expense[]) => {
  const now = new Date();
  const startOfThisWeek = startOfWeek(now, { weekStartsOn: 1 });
  const startOfLastWeek = subDays(startOfThisWeek, 7);
  const sameTimeLastWeek = subDays(now, 7);

  const spentBetween = (from: Date, to: Date) => expenses
    .filter((e) => isSpend(e) && new Date(e.date) >= from && new Date(e.date) <= to)
    .reduce((sum, e) => sum + e.amount, 0);

  const thisWeek = spentBetween(startOfThisWeek, now);
  const lastWeek = spentBetween(startOfLastWeek, sameTimeLastWeek);
  const diff = thisWeek - lastWeek;
  const diffPct = lastWeek === 0 ? null : Math.round((diff / lastWeek) * 100);

  return { thisWeek, lastWeek, diff, diffPct };
};

/** One plain sentence for the weekly change, shared by every screen that shows it. */
export const describeWeeklyChange = (diffPct: number | null) => {
  if (diffPct === null) return 'Nothing was logged by this point last week, so there is no comparison yet.';
  if (diffPct === 0) return 'You spent the same as by this point last week.';
  return `You spent ${Math.abs(diffPct)}% ${diffPct > 0 ? 'more' : 'less'} than by this point last week.`;
};

export const getLast30DaysSpend = (expenses: Expense[]) => {
  const today = new Date();
  const spendDays = new Set(expenses.filter(isSpend).map((e) => localDayKey(e.date)));
  const firstDay = expenses.map((e) => localDayKey(e.date)).sort()[0];
  return Array.from({ length: 30 }, (_, i) => {
    const date = subDays(today, 29 - i);
    const day = localDayKey(date);
    return { date, noSpend: firstDay !== undefined && day >= firstDay && !spendDays.has(day) };
  });
};

import { computeDynamicPFBalance } from './pfCalculator';
import { dayInMonth } from './dates';
import { valueInvestment } from './investments';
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
  
  const investmentsActual = investments.reduce((sum, investment) => sum + valueInvestment(investment).value, 0);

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

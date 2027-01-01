import type { PFContribution, UserPreferences } from '../state/types';
import { dayInMonth, localMonthKey } from './dates';

/** EPF interest by financial year start. The rate is declared once a year, so later years use the newest one. */
const EPF_RATES: Record<number, number> = { 2023: 8.25, 2024: 8.25, 2025: 8.25 };
const PF_ANNUAL_INTEREST_RATE = EPF_RATES[Math.max(...Object.keys(EPF_RATES).map(Number))];

const financialYear = (date: Date) => date.getFullYear() - (date.getMonth() < 3 ? 1 : 0);

export const epfRate = (date: Date = new Date()) => {
  const declared = EPF_RATES[financialYear(date)];
  return { rate: declared ?? PF_ANNUAL_INTEREST_RATE, isEstimate: declared === undefined };
};

/**
 * PF balance today: what was there, a fixed amount each month, and interest. Interest is worked
 * out on each month's opening balance and joins the balance at the end of March, as EPFO does it.
 */
export const computeDynamicPFBalance = (pfConfig: UserPreferences['pfConfig'], now: Date = new Date()) => {
  if (!pfConfig) return { currentBalance: 0, initialBalance: 0, totalContributions: 0, interest: 0, history: [] };

  const { initialBalance, monthlyContribution, contributionDay, setupDate } = pfConfig;
  const start = new Date(setupDate);
  const history: { date: string; amount: number; type: 'INITIAL' | 'MONTHLY'; balance: number }[] = [
    { date: start.toISOString(), amount: initialBalance, type: 'INITIAL', balance: initialBalance },
  ];
  let balance = initialBalance; // earns interest
  let pendingInterest = 0;      // earned this financial year, not yet added to the balance
  let interest = 0;
  let totalContributions = 0;
  let openingBalance = initialBalance;

  for (let i = 1; ; i += 1) {
    const monthStart = new Date(start.getFullYear(), start.getMonth() + i, 1);
    if (monthStart > now) break;
    const earned = openingBalance * epfRate(new Date(monthStart.getTime() - 1)).rate / 1200;
    interest += earned;
    pendingInterest += earned;
    if (monthStart.getMonth() === 3) {
      balance += pendingInterest;
      pendingInterest = 0;
    }
    openingBalance = balance;

    const contributedOn = dayInMonth(monthStart.getFullYear(), monthStart.getMonth(), contributionDay);
    if (contributedOn > now) break;
    balance += monthlyContribution;
    totalContributions += monthlyContribution;
    history.push({ date: contributedOn.toISOString(), amount: monthlyContribution, type: 'MONTHLY', balance: Math.round(balance + pendingInterest) });
  }

  return { currentBalance: Math.round(balance + pendingInterest), initialBalance, totalContributions, interest: Math.round(interest), history: history.reverse() };
};

/**
 * Calculate total PF balance with compound interest
 */
export const calculatePFBalance = (contributions: PFContribution[], annualRate: number = PF_ANNUAL_INTEREST_RATE) => {
  if (contributions.length === 0) return { total: 0, totalContributed: 0, interest: 0, history: [] };

  // Sort by month ascending
  const sorted = [...contributions].sort((a, b) => a.month.localeCompare(b.month));
  const monthlyRate = annualRate / 100 / 12;

  let runningBalance = 0;
  let totalContributed = 0;
  const history: { month: string; contribution: number; interest: number; balance: number }[] = [];

  for (const contrib of sorted) {
    // Add interest on previous balance
    const monthInterest = runningBalance * monthlyRate;
    runningBalance += monthInterest;

    // Add this month's contribution
    runningBalance += contrib.total;
    totalContributed += contrib.total;

    history.push({
      month: contrib.month,
      contribution: contrib.total,
      interest: Math.round(monthInterest),
      balance: Math.round(runningBalance),
    });
  }

  // If there are months between last contribution and now, add interest for those
  if (sorted.length > 0) {
    const lastMonth = sorted[sorted.length - 1].month;
    const now = new Date();
    const currentMonth = localMonthKey(now);
    
    let cursor = nextMonth(lastMonth);
    while (cursor <= currentMonth && cursor !== lastMonth) {
      const monthInterest = runningBalance * monthlyRate;
      runningBalance += monthInterest;
      history.push({
        month: cursor,
        contribution: 0,
        interest: Math.round(monthInterest),
        balance: Math.round(runningBalance),
      });
      cursor = nextMonth(cursor);
    }
  }

  const interest = Math.round(runningBalance - totalContributed);

  return {
    total: Math.round(runningBalance),
    totalContributed: Math.round(totalContributed),
    interest,
    history,
  };
};

/**
 * Project future PF balance
 */
export const projectPFBalance = (
  currentBalance: number,
  monthlyContribution: number,
  yearsAhead: number,
  annualRate: number = PF_ANNUAL_INTEREST_RATE,
) => {
  const monthlyRate = annualRate / 100 / 12;
  const months = yearsAhead * 12;
  let balance = currentBalance;

  for (let i = 0; i < months; i++) {
    balance += balance * monthlyRate;
    balance += monthlyContribution;
  }

  return {
    projectedBalance: Math.round(balance),
    totalContributed: Math.round(currentBalance + monthlyContribution * months),
    totalInterest: Math.round(balance - currentBalance - monthlyContribution * months),
  };
};

function nextMonth(month: string): string {
  const [year, mon] = month.split('-').map(Number);
  if (mon === 12) return `${year + 1}-01`;
  return `${year}-${String(mon + 1).padStart(2, '0')}`;
}

import type { Account, Expense } from '../state/types';
import { localDayKey } from './dates';

export type ActivityFilter = 'ALL' | 'SPENT' | 'RECEIVED' | 'MOVED';

const isSpend = (entry: Expense) => entry.type === 'EXPENSE' || !entry.type;
const MATCHES: Record<ActivityFilter, (entry: Expense) => boolean> = {
  ALL: () => true, SPENT: isSpend, RECEIVED: (entry) => entry.type === 'INCOME' || entry.type === 'REFUND', MOVED: (entry) => entry.type === 'TRANSFER',
};

/** Finds entries whose name, category, note or account holds every word, or whose amount is the number typed. */
export const searchEntries = (entries: Expense[], accounts: Account[], query: string, filter: ActivityFilter): Expense[] => {
  const names = Object.fromEntries(accounts.map((account) => [account.id, account.name]));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (!MATCHES[filter](entry)) return false;
    const ids = [entry.account_id, entry.from_account_id, entry.to_account_id];
    const text = [entry.name, entry.category, entry.note, ...ids.map((id) => id && names[id])].filter(Boolean).join(' ').toLowerCase();
    return words.every((word) => text.includes(word) || Number(word.replace(/[₹$€£,]/g, '')) === entry.amount);
  });
};

export const totalSpent = (entries: Expense[]) => entries.filter(isSpend).reduce((total, entry) => total + entry.amount, 0);

/** One section per day, newest first. The first day of each month also carries the month's total. */
export const groupByDay = (entries: Expense[]) => {
  const days = new Map<string, Expense[]>();
  const months = new Map<string, Expense[]>();
  const push = (map: Map<string, Expense[]>, key: string, entry: Expense) => map.set(key, [...(map.get(key) ?? []), entry]);
  [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).forEach((entry) => {
    const day = localDayKey(entry.date);
    push(days, day, entry);
    push(months, day.slice(0, 7), entry);
  });
  let lastMonth = '';
  return [...days].map(([day, data]) => {
    const month = day.slice(0, 7);
    const isFirstOfMonth = month !== lastMonth;
    lastMonth = month;
    return { day, data, spent: totalSpent(data), monthSpent: isFirstOfMonth ? totalSpent(months.get(month)!) : null };
  });
};

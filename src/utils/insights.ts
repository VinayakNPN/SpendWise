import { addDays, differenceInCalendarDays, format, startOfDay, startOfWeek, subDays } from 'date-fns';
import type { Account, Expense, Investment } from '../state/types';
import { localDayKey } from './dates';
import { calculateAccountBalance, getBudgetCycle } from './finance';
import { currentSipTerms, kindOf, sipInstalments } from './investments';
import { isSpend } from './today';

type Cycle = { start: Date; end: Date };
type IsBill = (expense: Expense) => boolean;

const sum = (entries: Expense[]) => entries.reduce((total, entry) => total + entry.amount, 0);
const within = (entries: Expense[], from: Date, to: Date) => entries.filter(({ date }) => new Date(date) >= from && new Date(date) <= to);

/** A pay month is named after the calendar month most of it falls in. */
export const cycleName = ({ start, end }: Cycle, pattern = 'MMMM') => format(start.getDate() <= 15 ? start : end, pattern);

export type MonthBar = { key: string; label: string; name: string; start: Date; end: Date; spent: number; projected: number | null };

const MIN_DAYS_TO_PROJECT = 5; // earlier than this, one big shop would decide the whole month

/** Day-to-day spending for each of the last months that has entries, oldest first. Bills are left out. */
export const monthBars = (expenses: Expense[], isBill: IsBill, paycheckDate: number | undefined, count = 6, now: Date = new Date()): MonthBar[] => {
  const daily = expenses.filter((entry) => isSpend(entry) && !isBill(entry));
  const first = expenses.reduce<Date | null>((earliest, { date }) => (!earliest || new Date(date) < earliest ? new Date(date) : earliest), null) ?? now;
  return Array.from({ length: count }, (_, index) => getBudgetCycle(paycheckDate, index - count + 1, now))
    .filter((cycle) => cycle.end >= first)
    .map((cycle) => {
      const spent = sum(within(daily, cycle.start, cycle.end));
      const isCurrent = cycle.end >= now;
      const daysGone = differenceInCalendarDays(now, cycle.start) + 1;
      const daysInAll = differenceInCalendarDays(cycle.end, cycle.start) + 1;
      return {
        key: localDayKey(cycle.start), label: cycleName(cycle, 'MMM'), name: cycleName(cycle), ...cycle, spent,
        projected: isCurrent && daysGone >= MIN_DAYS_TO_PROJECT && daysGone < daysInAll ? Math.round((spent / daysGone) * daysInAll) : null,
      };
    });
};

/** Spending on each day of this pay month up to today. */
export const dayBars = (expenses: Expense[], isBill: IsBill, paycheckDate: number | undefined, now: Date = new Date()) => {
  const { start } = getBudgetCycle(paycheckDate, 0, now);
  const daily = expenses.filter((entry) => isSpend(entry) && !isBill(entry));
  return Array.from({ length: differenceInCalendarDays(now, start) + 1 }, (_, index) => {
    const date = addDays(start, index);
    const key = localDayKey(date);
    return { key, date, label: format(date, 'd'), spent: sum(daily.filter((entry) => localDayKey(entry.date) === key)) };
  });
};

/** Spending by category in a pay month, bills included, the largest first. */
export const spentByCategory = (expenses: Expense[], { start, end }: Cycle) => {
  const totals: Record<string, number> = {};
  within(expenses.filter(isSpend), start, end).forEach(({ category, amount }) => { totals[category] = (totals[category] ?? 0) + amount; });
  return Object.entries(totals).map(([category, spent]) => ({ category, spent })).sort((a, b) => b.spent - a.spent);
};

/** How many months the money within reach would last without pay, to the nearest half. Null without enough to go on. */
export const monthsCovered = (accounts: Account[], expenses: Expense[], paycheckDate: number | undefined, plannedCost: number, now: Date = new Date()) => {
  const withinReach = accounts.filter(({ type }) => type !== 'INVESTMENT').reduce((total, account) => total + calculateAccountBalance(account, expenses), 0);
  const firstDay = expenses.reduce<Date>((earliest, { date }) => (new Date(date) < earliest ? new Date(date) : earliest), now);
  const fullMonths = [-1, -2, -3].map((offset) => getBudgetCycle(paycheckDate, offset, now)).filter(({ start }) => start >= startOfDay(firstDay));
  const perMonth = fullMonths.length > 0
    ? fullMonths.reduce((total, { start, end }) => total + sum(within(expenses.filter(isSpend), start, end)), 0) / fullMonths.length
    : plannedCost;
  if (withinReach <= 0 || perMonth <= 0) return null;
  return { months: Math.round((withinReach / perMonth) * 2) / 2, withinReach, perMonth: Math.round(perMonth) };
};

/** The day half the spending money is gone: already passed, or expected at this pace. */
export const halfGoneDay = (expenses: Expense[], isBill: IsBill, spend: number, paycheckDate: number | undefined, now: Date = new Date()) => {
  const half = spend / 2;
  const daily = expenses.filter((entry) => isSpend(entry) && !isBill(entry));
  const dayReached = ({ start, end }: Cycle) => {
    let total = 0;
    return [...within(daily, start, end)].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .find((entry) => { total += entry.amount; return total >= half; })?.date;
  };
  const cycle = getBudgetCycle(paycheckDate, 0, now);
  const daysGone = differenceInCalendarDays(now, cycle.start) + 1;
  const spent = sum(within(daily, cycle.start, now));
  if (half <= 0 || spent === 0 || daysGone < MIN_DAYS_TO_PROJECT) return null;
  const last = dayReached(getBudgetCycle(paycheckDate, -1, now));
  const passed = dayReached(cycle);
  const expected = addDays(cycle.start, Math.ceil(half / (spent / daysGone)) - 1);
  const on = passed ? new Date(passed) : expected;
  return on > cycle.end ? null : { on, isPast: Boolean(passed), last: last ? new Date(last) : null };
};

const RECENT_DAYS = 45;
const EARLIER_DAYS = 180;
const MIN_TIMES = 3;
const MIN_DRIFT = 0.1;

/** The usual shop whose average cost rose the most, comparing the last six weeks with the months before. */
export const priceRise = (expenses: Expense[], now: Date = new Date()) => {
  const shops: Record<string, { name: string; recent: number[]; earlier: number[] }> = {};
  expenses.filter((entry) => isSpend(entry) && entry.source !== 'RECURRING').forEach((entry) => {
    const age = differenceInCalendarDays(now, new Date(entry.date));
    if (age < 0 || age > EARLIER_DAYS) return;
    const shop = (shops[entry.name.toLowerCase().trim()] ??= { name: entry.name, recent: [], earlier: [] });
    (age <= RECENT_DAYS ? shop.recent : shop.earlier).push(entry.amount);
  });
  const mean = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0) / amounts.length;
  const [top] = Object.values(shops)
    .filter(({ recent, earlier }) => recent.length >= MIN_TIMES && earlier.length >= MIN_TIMES)
    .map(({ name, recent, earlier }) => ({ name, now: mean(recent), before: mean(earlier), rise: mean(recent) / mean(earlier) - 1 }))
    .sort((a, b) => b.rise - a.rise);
  return top && top.rise >= MIN_DRIFT ? top : null;
};

/** Small spends this month that are easy to forget and add up. */
export const smallSpends = (daily: Expense[], under: number) => {
  const small = daily.filter((entry) => entry.amount < under);
  return small.length >= 5 ? { count: small.length, total: sum(small) } : null;
};

/** What a few less would free up, for the category used most often this month. */
export const fewerTimes = (daily: Expense[]) => {
  const groups: Record<string, Expense[]> = {};
  daily.forEach((entry) => { (groups[entry.category] ??= []).push(entry); });
  const [top] = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
  if (!top || top[1].length < 6) return null;
  const [category, entries] = top;
  const times = Math.max(2, Math.round(entries.length / 3));
  return { category, times, amount: Math.round((sum(entries) / entries.length) * times) };
};

/** The last full week, Monday to Sunday. Days without a check-in are never called "nothing spent". */
export const weekRecap = (expenses: Expense[], isBill: IsBill, checkIns: string[], investments: Investment[], spend: number, paycheckDate: number | undefined, now: Date = new Date()) => {
  const start = subDays(startOfWeek(now, { weekStartsOn: 1 }), 7);
  const end = new Date(addDays(start, 7).getTime() - 1);
  const checked = new Set(checkIns);
  const entries = within(expenses.filter((entry) => isSpend(entry) && !isBill(entry)), start, end);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    const key = localDayKey(date);
    const spends = entries.filter((entry) => localDayKey(entry.date) === key);
    return { key, date, spent: sum(spends), isCheckedIn: checked.has(key), biggest: [...spends].sort((a, b) => b.amount - a.amount)[0]?.name };
  });
  const cycle = getBudgetCycle(paycheckDate, 0, start);
  const daysInCycle = differenceInCalendarDays(cycle.end, cycle.start) + 1;
  const invested = investments.reduce((total, investment) => {
    if (kindOf(investment) === 'FUND') return total + sipInstalments(investment, end).filter(({ date }) => date >= start).reduce((paid, { amount }) => paid + amount, 0);
    if (kindOf(investment) !== 'RD') return total;
    const due = days.some(({ date }) => date.getDate() === new Date(investment.startDate).getDate());
    return total + (due && new Date(investment.startDate) <= end ? currentSipTerms(investment, end).amount : 0);
  }, 0);
  return {
    start, end, days, invested,
    spent: sum(entries),
    allowed: Math.round((Math.max(0, spend) / daysInCycle) * 7),
    biggest: days.reduce((top, day) => (day.spent > top.spent ? day : top), days[0]),
    nothingSpent: days.filter((day) => day.isCheckedIn && day.spent === 0).length,
    checkedIn: days.filter((day) => day.isCheckedIn).length,
  };
};

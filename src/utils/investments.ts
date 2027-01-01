import type { Investment, SipChange } from '../state/types';
import { dayInMonth, localMonthKey } from './dates';

export type InvestmentKind = 'FD' | 'RD' | 'FUND' | 'SHARES';
export type Instalment = { date: Date; amount: number };

export type Valuation = {
  invested: number;
  value: number;
  /** When the user last told us what it is worth. Null for deposits, and for holdings never valued. */
  valuedOn: string | null;
  matures?: { on: Date; value: number };
  paid?: { done: number; total: number };
};

const DAYS_PER_YEAR = 365;
const MAX_MONTHS = 1200;

export const kindOf = (investment: Investment): InvestmentKind => {
  if (investment.type === 'FD' || investment.type === 'RD') return investment.type;
  return investment.type === 'Stocks' ? 'SHARES' : 'FUND';
};

const startOfDay = (date: Date | string) => {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
};

const addMonthsOnDay = (date: Date, months: number) => dayInMonth(date.getFullYear(), date.getMonth() + months, date.getDate());

/** Indian banks add deposit interest every quarter. */
const withInterest = (amount: number, annualRate: number, from: Date, to: Date) => {
  const years = Math.max(0, Math.round((startOfDay(to).getTime() - from.getTime()) / 86_400_000)) / DAYS_PER_YEAR;
  return amount * Math.pow(1 + annualRate / 400, years * 4);
};

/** A lump sum. Older entries stored the full amount in the monthly field. */
const lumpSum = (investment: Investment) => investment.invested_amount ?? investment.monthly_amount ?? 0;

// --- SIP schedule -----------------------------------------------------------

type Terms = { amount: number; day: number };

/** What the SIP is set to in a month: the original terms, or the latest change made up to then. */
const termsIn = (investment: Investment, month: string): Terms => {
  const latest = (investment.sip_changes ?? [])
    .filter((change): change is Extract<SipChange, { type: 'TERMS' }> => change.type === 'TERMS' && change.month <= month)
    .sort((a, b) => b.month.localeCompare(a.month))[0];
  if (latest) return { amount: latest.monthly_amount, day: latest.sip_day };

  let amount = investment.monthly_amount ?? 0;
  if (investment.step_up_enabled && investment.step_up_frequency > 0) {
    const start = new Date(investment.startDate);
    const [year, monthNumber] = month.split('-').map(Number);
    const elapsed = (year - start.getFullYear()) * 12 + (monthNumber - 1 - start.getMonth());
    amount *= Math.pow(1 + investment.step_up_rate / 100, Math.floor(elapsed / investment.step_up_frequency));
  }
  return { amount, day: investment.sip_day || 1 };
};

/**
 * Every SIP instalment from the start up to `until`, at most one a month.
 * Past months keep the terms they had, so editing a SIP never rewrites history.
 */
export const sipInstalments = (investment: Investment, until: Date): Instalment[] => {
  const start = startOfDay(investment.startDate);
  const skipped = new Set((investment.sip_changes ?? []).filter((change) => change.type === 'SKIP').map((change) => change.month));
  // "Put in so far" already includes anything paid on the day the SIP was added
  const startIsCounted = investment.invested_amount != null;
  const limit = investment.tenureMonths > 0 ? investment.tenureMonths : MAX_MONTHS;
  const instalments: Instalment[] = [];

  for (let i = 0; i < MAX_MONTHS && instalments.length < limit; i += 1) {
    const firstOfMonth = new Date(start.getFullYear(), start.getMonth() + i, 1);
    if (firstOfMonth > until) break;
    const month = localMonthKey(firstOfMonth);
    const { amount, day } = termsIn(investment, month);
    const date = dayInMonth(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), day);
    if (date > until) break;
    if (date < start || (startIsCounted && date.getTime() === start.getTime())) continue;
    if (amount > 0 && !skipped.has(month)) instalments.push({ date, amount: Math.round(amount) });
  }
  return instalments;
};

/** The next instalment after now, or null when the SIP is paused or finished. */
export const nextInstalment = (investment: Investment, now: Date = new Date()): Instalment | null => {
  const horizon = new Date(now.getFullYear(), now.getMonth() + 14, 0);
  return sipInstalments(investment, horizon).find((instalment) => instalment.date > now) ?? null;
};

/**
 * First month that new terms can apply to. This month only counts if its instalment has
 * not gone out yet and the new date is still ahead, so a month is never charged twice or missed.
 */
export const firstMonthForChange = (investment: Investment, newDay: number, now: Date = new Date()): string => {
  const thisMonth = localMonthKey(now);
  const { day } = termsIn(investment, thisMonth);
  const currentDue = dayInMonth(now.getFullYear(), now.getMonth(), day);
  const newDue = dayInMonth(now.getFullYear(), now.getMonth(), newDay);
  if (currentDue > now && newDue > now) return thisMonth;
  return localMonthKey(new Date(now.getFullYear(), now.getMonth() + 1, 1));
};

export const currentSipTerms = (investment: Investment, now: Date = new Date()): Terms => {
  const changes = (investment.sip_changes ?? []).filter((change) => change.type === 'TERMS').map((change) => change.month);
  const latest = [localMonthKey(now), ...changes].sort().at(-1)!;
  return termsIn(investment, latest);
};

// --- Value ------------------------------------------------------------------

const valueDeposit = (investment: Investment, now: Date): Valuation => {
  const principal = lumpSum(investment);
  const opened = startOfDay(investment.startDate);
  const maturesOn = addMonthsOnDay(opened, investment.tenureMonths);
  const rate = investment.expected_annual_return;
  const until = now < maturesOn ? now : maturesOn;
  return {
    invested: principal,
    value: withInterest(principal, rate, opened, until),
    valuedOn: null,
    matures: { on: maturesOn, value: withInterest(principal, rate, opened, maturesOn) },
  };
};

const valueRecurringDeposit = (investment: Investment, now: Date): Valuation => {
  const opened = startOfDay(investment.startDate);
  const maturesOn = addMonthsOnDay(opened, investment.tenureMonths);
  const until = now < maturesOn ? now : maturesOn;
  const deposits = Array.from({ length: investment.tenureMonths }, (_, i) => addMonthsOnDay(opened, i));
  const paid = deposits.filter((date) => date <= now);
  const worthOn = (dates: Date[], day: Date) =>
    dates.reduce((sum, date) => sum + withInterest(investment.monthly_amount, investment.expected_annual_return, date, day), 0);
  return {
    invested: paid.length * investment.monthly_amount,
    value: worthOn(paid, until),
    valuedOn: null,
    matures: { on: maturesOn, value: worthOn(deposits, maturesOn) },
    paid: { done: paid.length, total: deposits.length },
  };
};

/**
 * Funds and shares are worth what the user last entered, plus anything put in since.
 * With no value entered we show the cost and no gain: we never invent a return.
 */
const valueMarketHolding = (investment: Investment, now: Date): Valuation => {
  const isFund = kindOf(investment) === 'FUND';
  const instalments = isFund ? sipInstalments(investment, now) : [];
  const opening = isFund ? investment.invested_amount ?? 0 : lumpSum(investment);
  const total = (items: Instalment[]) => items.reduce((sum, item) => sum + item.amount, 0);
  const invested = opening + total(instalments);
  if (investment.current_value == null) return { invested, value: invested, valuedOn: null };

  const valuedOn = investment.value_date ?? investment.startDate;
  const since = instalments.filter((instalment) => instalment.date > new Date(valuedOn));
  return { invested, value: investment.current_value + total(since), valuedOn };
};

export const valueInvestment = (investment: Investment, now: Date = new Date()): Valuation => {
  const kind = kindOf(investment);
  if (kind === 'FD') return valueDeposit(investment, now);
  if (kind === 'RD') return valueRecurringDeposit(investment, now);
  return valueMarketHolding(investment, now);
};

/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Expense } from '../src/state/types';
import { guessCategory, parseQuickAdd } from '../src/utils/quickAdd';
import { lastSevenDays, streakInfo } from '../src/utils/streak';
import { suggestSplit } from '../src/utils/plan';
import { biggestRise, comingUp, planToday } from '../src/utils/today';

const now = new Date(2027, 0, 14, 19, 0);
const on = (day: number, hour = 12, month = 0) => new Date(2027, month, day, hour).toISOString();
const spend = (amount: number, date: string, category = 'Food', extra: Partial<Expense> = {}): Expense => ({ id: date + amount, name: category, amount, category, date, type: 'EXPENSE', ...extra });
const categories = [{ id: 'f', name: 'Food', icon: '', color: '', monthly_limit: 0, is_fixed: false }, { id: 'r', name: 'Rent', icon: '', color: '', monthly_limit: 0, is_fixed: true }];
const rent: any = { id: 'rent', name: 'Rent', amount: 16000, category: 'Rent', frequency: 'MONTHLY', next_due: on(1, 9, 1), status: 'UPCOMING', created_at: '' };
const rd: any = { id: 'rd', name: 'RD', type: 'RD', monthly_amount: 3000, startDate: new Date(2026, 8, 5).toISOString(), tenureMonths: 12, expected_annual_return: 6.5, sip_day: 5 };
const sip: any = { id: 'sip', name: 'Index fund', type: 'SIP', monthly_amount: 5000, startDate: new Date(2026, 8, 20).toISOString(), tenureMonths: 0, expected_annual_return: 0, sip_day: 20 };
const goal: any = { id: 'g', title: 'Goa', targetAmount: 30000, savedAmount: 0, monthly_contribution: 4000, isDebt: false, completed: false };
const base = { now, categories, payments: [rent], debts: [], goals: [goal], investments: [rd, sip], budget: { monthlyIncome: 50000, paycheckDate: 1, monthlyLimit: 30000, categoryLimits: {} } };

test('today is what is left after bills, investments and goals, shared over the days left', () => {
  const plan = planToday({ ...base, expenses: [spend(9460, on(10)), spend(380, on(14))] });
  assert.deepEqual(plan.parts, { bills: 16000, invest: 8000, goals: 4000, own: 0, spend: 22000 });
  assert.equal(plan.daysLeft, 18);
  assert.equal(plan.share, 696);
  assert.equal(plan.left, 316);
  assert.equal(plan.leftInCycle, 12160);
});

test('paying a bill that was set aside does not reduce today again', () => {
  const plan = planToday({ ...base, expenses: [spend(16000, on(14), 'Rent', { source: 'RECURRING' })] });
  assert.equal(plan.spentToday, 0);
  assert.equal(plan.billsPaid, 16000);
});

test('a bill higher than planned is taken from spending money', () => {
  assert.equal(planToday({ ...base, expenses: [spend(18000, on(2), 'Rent')] }).parts?.spend, 20000);
});

test('going over today is negative and lowers tomorrow, never below zero', () => {
  const plan = planToday({ ...base, expenses: [spend(3000, on(14))] });
  assert.equal(plan.left, plan.share - 3000);
  assert.equal(plan.tomorrow, Math.floor((22000 - 3000) / 17));
  assert.equal(planToday({ ...base, expenses: [spend(40000, on(14))] }).tomorrow, 0);
});

test('without take-home pay the monthly limit is used', () => {
  const plan = planToday({ ...base, expenses: [], budget: { monthlyLimit: 18000, categoryLimits: {} } });
  assert.equal(plan.parts, null);
  assert.equal(plan.share, 1000);
});

test('coming up lists bills and the next SIP in date order', () => {
  assert.deepEqual(comingUp([rent], [rd, sip], [], now).map((item) => item.name), ['Index fund', 'Rent']);
});

test('the biggest rise compares the same days of both months', () => {
  const december = (day: number) => new Date(2026, 11, day, 12).toISOString();
  const rise = biggestRise([spend(500, december(5)), spend(9000, december(25)), spend(700, on(3)), spend(740, on(9))], 1, now);
  assert.deepEqual(rise, { category: 'Food', more: 940, count: 2, countBefore: 1 });
  assert.equal(biggestRise([spend(700, on(3))], 1, now), null);
});

test('a streak survives two missed days a month, and today is never a miss', () => {
  const days = (list: number[]) => list.map((day) => `2027-01-${String(day).padStart(2, '0')}`);
  assert.deepEqual(streakInfo(days([11, 12, 13, 14]), now), { length: 4, isTodayDone: true, restLeft: 2 });
  assert.deepEqual(streakInfo(days([10, 12, 13]), now), { length: 3, isTodayDone: false, restLeft: 1 });
  assert.equal(streakInfo(days([5, 9, 10]), now).length, 0);
  assert.equal(streakInfo(days([5, 9, 12, 13]), now).length, 3);
  assert.deepEqual(streakInfo([], now), { length: 0, isTodayDone: false, restLeft: 2 });
  assert.deepEqual(lastSevenDays(days([8, 14]), now), [true, false, false, false, false, false, true]);
});

test('quick add reads amounts the way people type them', () => {
  assert.deepEqual(parseQuickAdd('swiggy 340'), { name: 'Swiggy', amount: 340 });
  assert.deepEqual(parseQuickAdd('uber ₹1,248.50'), { name: 'Uber', amount: 1248.5 });
  assert.deepEqual(parseQuickAdd('fridge 12k'), { name: 'Fridge', amount: 12000 });
  assert.deepEqual(parseQuickAdd('2 chai 40'), { name: '2 chai', amount: 40 });
  assert.deepEqual(parseQuickAdd('chai'), { name: 'Chai', amount: null });
  assert.equal(guessCategory('Swiggy', categories), 'Food');
  assert.equal(guessCategory('Uber', categories), undefined);
});

test('your own part is set aside, and paying it does not touch today', () => {
  const split = { bills: 16000, invest: 8000, goals: 4000, own: [{ name: 'Parents', amount: 5000 }] };
  const before = planToday({ ...base, expenses: [], budget: { ...base.budget, split } });
  const after = planToday({ ...base, expenses: [spend(5000, on(14), 'Parents')], budget: { ...base.budget, split } });
  assert.equal(before.parts?.spend, 17000);
  assert.equal(after.left, before.left);
  assert.equal(after.own[0].paid, 5000);
});

test('a split never hides a bill that costs more', () => {
  const split = { bills: 1000, invest: 0, goals: 0, own: [] };
  assert.deepEqual(planToday({ ...base, expenses: [], budget: { ...base.budget, split } }).parts, { bills: 16000, invest: 8000, goals: 4000, own: 0, spend: 22000 });
});

test('other income counts once, or every month when it repeats', () => {
  const income = (date: string, is_recurring: boolean) => ({ id: date, source: 'Client', amount: 1000, date, is_recurring });
  const plan = planToday({ ...base, expenses: [], incomes: [income(on(3), false), income(on(3, 9, -2), false), income(on(3, 9, -2), true), income(on(3, 9, 2), true)] });
  assert.equal(plan.extra, 2000);
  assert.equal(plan.takeHome, 52000);
});

test('someone who starts mid-month gets a normal day, not the whole month at once', () => {
  const budget = { ...base.budget, startedOn: on(14, 18) };
  const plan = planToday({ ...base, budget, expenses: [] });
  assert.equal(plan.beforeStart, Math.round(22000 * 13 / 31));
  assert.equal(plan.share, Math.floor(22000 / 31));
  // Filling in an earlier day replaces part of the guess instead of adding to it
  assert.equal(planToday({ ...base, budget, expenses: [spend(900, on(10))] }).share, plan.share);
  // The next month is a full one
  assert.equal(planToday({ ...base, now: new Date(2027, 1, 1, 9), budget, expenses: [] }).beforeStart, 0);
});

test('the starting split follows what someone asked for', () => {
  assert.deepEqual(suggestSplit(50000, []), { bills: 15000, invest: 0, goals: 0, own: [] });
  assert.deepEqual(suggestSplit(50000, ['loan', 'invest', 'save']), { bills: 20000, invest: 7500, goals: 5000, own: [] });
});

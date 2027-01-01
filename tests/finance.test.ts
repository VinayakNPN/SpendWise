/// <reference types="node" />
import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import * as finance from '../src/utils/finance';
import { localDayKey, nextDueDate } from '../src/utils/dates';
import type { Account, Expense, Goal, Income } from '../src/state/types';

const at = (year: number, month: number, day: number, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute);
const setToday = (date: Date) => mock.timers.enable({ apis: ['Date'], now: date });
const spend = (amount: number, date: Date, extra: Partial<Expense> = {}): Expense =>
  ({ id: String(Math.random()), name: 'x', amount, category: 'Food', date: date.toISOString(), type: 'EXPENSE', ...extra });
const goal = (extra: Partial<Goal>): Goal => ({
  id: 'g', title: 'Trip', targetAmount: 200000, timelineMonths: 12, category: 'Wants', priority: 'Low',
  savedAmount: 0, createdAt: '', isDebt: false, completed: false, ...extra,
});
const bank: Account = { id: 'a', name: 'Bank', type: 'BANK', balance: 50000, opening_balance: 50000, created_at: '' };

afterEach(() => mock.timers.reset());

test('1:30 am in India belongs to the new day', () => {
  const earlyMorning = at(2027, 1, 14, 1, 30);
  assert.equal(earlyMorning.toISOString().slice(0, 10), '2027-01-13');
  assert.equal(localDayKey(earlyMorning.toISOString()), '2027-01-14');
  assert.equal(localDayKey('2027-01-14'), '2027-01-14');
});

test('due dates stay on the chosen day, and unknown frequencies fail loudly', () => {
  assert.equal(localDayKey(nextDueDate(at(2028, 1, 31), 'MONTHLY')), '2028-02-29');
  assert.equal(localDayKey(nextDueDate(at(2027, 2, 28), 'MONTHLY', 31)), '2027-03-31');
  assert.equal(localDayKey(nextDueDate(at(2028, 2, 29), 'YEARLY')), '2029-02-28');
  assert.equal(localDayKey(nextDueDate(at(2027, 12, 29), 'WEEKLY')), '2028-01-05');
  assert.throws(() => nextDueDate(at(2027, 1, 1), 'SOMETIMES'));
});

test('a payday on the 31st gives back-to-back cycles through February', () => {
  const february = finance.getBudgetCycle(31, 0, at(2027, 3, 1));
  const january = finance.getBudgetCycle(31, -1, at(2027, 3, 1));
  assert.equal(localDayKey(february.start), '2027-02-28');
  assert.equal(localDayKey(february.end), '2027-03-30');
  assert.equal(localDayKey(january.start), '2027-01-31');
  assert.equal(january.end.getTime() + 1, february.start.getTime());
});

test('net worth ignores a savings target and still counts a debt goal', () => {
  const worth = (goals: Goal[], moves: Expense[] = []) => finance.calculateNetWorth([bank], goals, [], [], moves).netWorth;
  assert.equal(worth([goal({})]), 50000);
  assert.equal(worth([goal({ isDebt: true, targetAmount: 20000 })]), 30000);
  // Saving towards a goal moves money; it doesn't make anyone poorer
  const saving = spend(5000, at(2027, 1, 5), { type: 'TRANSFER', from_account_id: 'a', to_account_id: 'g' });
  assert.equal(worth([goal({})], [saving]), 50000);
});


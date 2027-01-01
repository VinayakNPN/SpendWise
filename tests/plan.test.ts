/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Expense } from '../src/state/types';
import { possibleRepeat } from '../src/utils/entry';
import { dayBars, fewerTimes, halfGoneDay, monthBars, priceRise, smallSpends, spentByCategory, weekRecap } from '../src/utils/insights';
import { groupDigits, toNumber } from '../src/utils/money';
import { fitLimits, goalProgress, loanPlan, spendingLimits } from '../src/utils/plan';

const now = new Date(2027, 0, 14, 19, 0);
const day = (date: number, month = 0) => new Date(2027, month, date, 12).toISOString();
const spend = (amount: number, date: string, category = 'Food', name = category): Expense => ({ id: name + date + amount, name, amount, category, date, type: 'EXPENSE' });
const isBill = (entry: Expense) => entry.category === 'Rent';
const category = (name: string, monthly_limit: number, is_fixed = false) => ({ id: name, name, icon: '', color: '', monthly_limit, is_fixed });
const loan = { outstanding: 12000, interest_rate: 0, min_payment: 1000, frequency: 'MONTHLY' as const };

test('a loan ends when its payments cover it, and never when they only cover interest', () => {
  assert.equal(loanPlan(loan, now)?.months, 12);
  const withInterest = loanPlan({ ...loan, interest_rate: 12 }, now)!;
  assert.equal(withInterest.months, 13);
  assert.ok(withInterest.interest > 700 && withInterest.interest < 900);
  assert.equal(loanPlan({ ...loan, outstanding: 100000, interest_rate: 12 }, now), null);
});

test('a goal says when it will be ready', () => {
  const goal: any = { id: 'g', title: 'Goa', targetAmount: 40000, savedAmount: 4000, monthly_contribution: 5000 };
  assert.deepEqual([goalProgress(goal, [], now).left, goalProgress(goal, [], now).months], [36000, 8]);
  assert.equal(goalProgress({ ...goal, monthly_contribution: 0 }, [], now).readyOn, null);
});

test('limits leave the rest for everything else', () => {
  const { limits, rest, over } = spendingLimits([category('Food', 5000), category('Fun', 2000), category('Rent', 9000, true)], [spend(4000, day(3)), spend(300, day(4), 'Gifts')], 10000);
  assert.deepEqual(limits.map((limit) => [limit.category, limit.left]), [['Food', 1000], ['Fun', 2000]]);
  assert.deepEqual(rest, { limit: 3000, spent: 300, left: 2700 });
  assert.equal(over, 0);
  const fitted = fitLimits([category('Food', 5000), category('Fun', 5000), category('Rent', 9000, true)], 10000);
  assert.deepEqual(fitted, [{ id: 'Food', limit: 4200 }, { id: 'Fun', limit: 4200 }]);
});

test('month bars leave bills out and start with the first month that has entries', () => {
  const bars = monthBars([spend(3000, day(10, -1)), spend(9000, day(2), 'Rent'), spend(1400, day(5))], isBill, 1, 6, now);
  assert.deepEqual(bars.map(({ label, spent, projected }) => [label, spent, projected]), [['Dec', 3000, null], ['Jan', 1400, 3100]]);
  assert.equal(dayBars([spend(1400, day(5))], isBill, 1, now).length, 14);
  assert.deepEqual(spentByCategory([spend(9000, day(2), 'Rent'), spend(10, day(3))], { start: new Date(2027, 0, 1), end: now })[0], { category: 'Rent', spent: 9000 });
});

test('half gone is a day already passed, or the day this pace leads to', () => {
  assert.equal(halfGoneDay([spend(6000, day(6))], isBill, 10000, 1, now)?.isPast, true);
  const ahead = halfGoneDay([spend(2800, day(6))], isBill, 8000, 1, now)!;
  assert.deepEqual([ahead.isPast, ahead.on.getDate()], [false, 20]);
});

test('a price rise needs the same shop several times on both sides', () => {
  const usual = (amount: number, dates: string[]) => dates.map((date) => spend(amount, date, 'Food', 'Canteen'));
  const before = usual(100, [day(1, -2), day(8, -2), day(15, -2)]);
  assert.equal(Math.round(priceRise([...before, ...usual(120, [day(3), day(5), day(9)])], now)!.rise * 100), 20);
  assert.equal(priceRise([...before, ...usual(120, [day(3)])], now), null);
});

test('small spends and fewer times need enough to go on', () => {
  const chai = Array.from({ length: 6 }, (_, index) => spend(20, day(index + 1)));
  assert.deepEqual(smallSpends(chai, 100), { count: 6, total: 120 });
  assert.deepEqual(fewerTimes(chai), { category: 'Food', times: 2, amount: 40 });
  assert.equal(fewerTimes(chai.slice(0, 3)), null);
});

test('the recap is last Monday to Sunday and only counts days that were checked', () => {
  const recap = weekRecap([spend(500, day(5)), spend(200, day(5)), spend(99, day(12))], isBill, ['2027-01-05', '2027-01-06'], [], 31000, 1, now);
  assert.deepEqual([recap.start.getDate(), recap.spent, recap.allowed, recap.nothingSpent, recap.checkedIn], [4, 700, 7000, 1, 2]);
});

test('the same amount within a day may be the same payment', () => {
  const logged = [spend(185, day(13))];
  assert.equal(possibleRepeat(185, new Date(day(14)), logged)?.id, logged[0].id);
  assert.equal(possibleRepeat(185, new Date(day(16)), logged), undefined);
  assert.equal(possibleRepeat(186, new Date(day(13)), logged), undefined);
});

test('amounts are grouped the way each currency is written', () => {
  assert.equal(groupDigits('109870', 'INR'), '1,09,870');
  assert.equal(groupDigits('109870', 'USD'), '109,870');
  assert.equal(toNumber('1,09,870'), 109870);
});

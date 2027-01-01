/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as store from '../src/services/database';
import type { Investment } from '../src/state/types';
import { localDayKey } from '../src/utils/dates';
import { currentSipTerms, firstMonthForChange, nextInstalment, sipInstalments, valueInvestment } from '../src/utils/investments';
import { computeDynamicPFBalance } from '../src/utils/pfCalculator';
import { planReminders } from '../src/utils/reminders';

const at = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour);
const holding = (extra: Partial<Investment>): Investment => ({
  id: 'i', name: 'Test', type: 'SIP', monthly_amount: 0, startDate: at(2026, 1, 14).toISOString(), tenureMonths: 0,
  expected_annual_return: 0, compounding_frequency: 'monthly', step_up_enabled: false, step_up_rate: 0, step_up_frequency: 12, sip_day: 1, ...extra,
});
const sip = (extra: Partial<Investment> = {}) => holding({ monthly_amount: 5000, sip_day: 20, ...extra });
const days = (investment: Investment, until: Date) => sipInstalments(investment, until).map((i) => `${localDayKey(i.date)} ${i.amount}`);

test('an FD is one amount with quarterly interest, and stops growing when it ends', () => {
  const fd = holding({ type: 'FD', invested_amount: 50000, tenureMonths: 12, expected_annual_return: 7 });
  const now = valueInvestment(fd, at(2026, 12, 14));
  assert.equal(now.invested, 50000);
  assert.equal(Math.round(now.value), Math.round(50000 * Math.pow(1.0175, (334 / 365) * 4)));
  assert.equal(Math.round(now.matures!.value), 53593); // 50,000 × 1.0175⁴
  assert.equal(valueInvestment(fd, at(2030, 1, 1)).value, now.matures!.value);
});

test('an old FD or share entry reads its amount once, not every month', () => {
  for (const type of ['FD', 'Stocks'] as const) {
    assert.equal(valueInvestment(holding({ type, monthly_amount: 26000, tenureMonths: 12 }), at(2026, 12, 14)).invested, 26000);
  }
});

test('an RD counts only the deposits made so far', () => {
  const rd = holding({ type: 'RD', monthly_amount: 3000, tenureMonths: 12, expected_annual_return: 6.5, startDate: at(2026, 9, 5).toISOString() });
  const value = valueInvestment(rd, at(2027, 1, 14));
  assert.deepEqual(value.paid, { done: 5, total: 12 });
  assert.equal(value.invested, 15000);
  assert.ok(value.value > 15000 && value.value < 15300);
});

test('funds and shares show a loss, and never an invented gain', () => {
  const shares = holding({ type: 'Stocks', invested_amount: 26000, current_value: 24360 });
  assert.equal(valueInvestment(shares).value - valueInvestment(shares).invested, -1640);
  const worthless = holding({ type: 'Stocks', invested_amount: 26000, current_value: 0 });
  assert.equal(valueInvestment(worthless).value, 0);
  const neverValued = valueInvestment(sip(), at(2026, 4, 1));
  assert.deepEqual(neverValued, { invested: 15000, value: 15000, valuedOn: null });
});

test('a SIP paid after the last valuation is added at cost', () => {
  const fund = sip({ invested_amount: 60000, current_value: 65700, value_date: at(2026, 1, 14).toISOString() });
  const value = valueInvestment(fund, at(2026, 2, 25));
  assert.equal(value.invested, 70000);
  assert.equal(value.value, 75700);
});

test('the day a SIP is added is not counted twice', () => {
  const fund = sip({ invested_amount: 60000, sip_day: 14 });
  assert.deepEqual(days(fund, at(2026, 2, 20)), ['2026-02-14 5000']);
});

test('new SIP terms start from the next instalment and leave the past alone', () => {
  const now = at(2026, 3, 14);
  // The 20th is still ahead but the 5th has passed, so March stays as it was
  assert.equal(firstMonthForChange(sip(), 5, now), '2026-04');
  assert.equal(firstMonthForChange(sip(), 25, now), '2026-03');
  assert.equal(firstMonthForChange(sip({ sip_day: 10 }), 25, now), '2026-04'); // March already went out
  const edited = sip({ sip_changes: [{ type: 'TERMS', month: '2026-04', monthly_amount: 6000, sip_day: 5 }] });
  assert.deepEqual(days(edited, at(2026, 5, 10)), ['2026-01-20 5000', '2026-02-20 5000', '2026-03-20 5000', '2026-04-05 6000', '2026-05-05 6000']);
  assert.deepEqual(currentSipTerms(edited, now), { amount: 6000, day: 5 });
});

test('skip and pause take instalments out, and a pause has no next date', () => {
  const skipped = sip({ sip_changes: [{ type: 'SKIP', month: '2026-02' }] });
  assert.deepEqual(days(skipped, at(2026, 3, 31)), ['2026-01-20 5000', '2026-03-20 5000']);
  const paused = sip({ sip_changes: [{ type: 'TERMS', month: '2026-02', monthly_amount: 0, sip_day: 20 }] });
  assert.equal(nextInstalment(paused, at(2026, 2, 1)), null);
  assert.equal(days(paused, at(2026, 12, 31)).length, 1);
});

test('step-up and a fixed number of instalments still work', () => {
  const stepped = sip({ step_up_enabled: true, step_up_rate: 10, step_up_frequency: 12, tenureMonths: 14 });
  const all = sipInstalments(stepped, at(2030, 1, 1));
  assert.equal(all.length, 14);
  assert.equal(all[11].amount, 5000);
  assert.equal(all[12].amount, 5500);
});

test('SIP edits and values survive saving, and a later plan is replaced', () => {
  store.initDatabase();
  const { id: _, ...data } = sip({ invested_amount: 0, current_value: 0 });
  const id = store.addInvestment(data);
  store.changeSip(id, '2026-06', 9000, 3);
  store.changeSip(id, '2026-04', 6000, 5);
  store.setSipSkipped(id, '2026-05', true);
  store.saveInvestmentValues([{ id, value: 777 }]);
  const [saved] = store.getInvestments();
  assert.deepEqual(days(saved, at(2026, 6, 10)), ['2026-01-20 5000', '2026-02-20 5000', '2026-03-20 5000', '2026-04-05 6000', '2026-06-05 6000']);
  assert.equal(saved.current_value, 777);
  store.importDatabaseFromJSON(store.exportDatabaseToJSON());
  assert.equal(store.getInvestments()[0].sip_changes!.length, 2);
  store.setSipSkipped(id, '2026-05', false);
  assert.equal(store.getInvestments()[0].sip_changes!.length, 1);
});

test('PF earns a full year of interest by 1 April', () => {
  const pf = (monthlyContribution: number) => ({ initialBalance: 120000, monthlyContribution, contributionDay: 7, setupDate: at(2026, 4, 1).toISOString() });
  assert.equal(computeDynamicPFBalance(pf(0), at(2027, 4, 1)).currentBalance, 129900);
  const halfway = computeDynamicPFBalance(pf(3600), at(2026, 6, 30));
  assert.equal(halfway.totalContributions, 7200);
  assert.equal(halfway.interest, 1650); // April and May on 120,000; the first amount goes in on 7 May
});

test('reminders: three evenings then weekly, and none tonight once something is logged', () => {
  const base = { now: at(2027, 1, 14), payments: [], investments: [], eveningReminder: true, hideAmounts: false };
  const logged = { id: '', name: '', amount: 1, category: '', date: at(2027, 1, 14, 1).toISOString() };
  const evenings = (expenses: any[]) => planReminders({ ...base, expenses }).map((r) => localDayKey(r.date));
  assert.deepEqual(evenings([]), ['2027-01-14', '2027-01-15', '2027-01-16', '2027-01-23', '2027-01-30']);
  assert.equal(evenings([logged])[0], '2027-01-15');
  assert.equal(planReminders({ ...base, expenses: [], eveningReminder: false }).length, 0);
});

test('reminders: bills and ending deposits, without amounts when privacy is on', () => {
  const payment: any = { id: 'p', name: 'Rent', amount: 9000, next_due: at(2027, 1, 20).toISOString(), status: 'UPCOMING' };
  const fd = holding({ name: 'HDFC FD', type: 'FD', invested_amount: 50000, tenureMonths: 12, expected_annual_return: 7, startDate: at(2026, 2, 1).toISOString() });
  const plan = (hideAmounts: boolean) => planReminders({ now: at(2027, 1, 14), expenses: [], payments: [payment], investments: [fd], eveningReminder: false, hideAmounts });
  assert.deepEqual(plan(false).map((r) => r.date.toString().slice(4, 21)), ['Jan 19 2027 18:00', 'Jan 20 2027 09:00', 'Jan 25 2027 10:00']);
  assert.match(plan(false)[0].body, /₹9,000/);
  assert.ok(plan(true).every((r) => !r.body.includes('₹')));
});

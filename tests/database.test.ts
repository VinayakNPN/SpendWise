/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as store from '../src/services/database';

const { db } = store;
const count = (table: string) => db.getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)!.n;
const lunch = { name: 'Lunch', amount: 120, category: 'Food', date: '2027-01-14T07:00:00.000Z' };

const wipe = () => {
  const tables = db.getAllSync<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`);
  tables.forEach(({ name }) => db.execSync(`DROP TABLE ${name}`));
};

beforeEach(() => { wipe(); store.initDatabase(); });

test('a fresh install can save an expense straight away', () => {
  store.addExpense(lunch);
  assert.equal(store.getAllExpenses()[0].amount, 120);
  assert.equal(store.getAllExpenses()[0].status, 'CLEARED');
});

test('opening the app again adds no expenses and keeps the data', () => {
  store.addExpense(lunch);
  store.initDatabase();
  store.initDatabase();
  assert.equal(count('expenses'), 1);
  assert.equal(count('categories'), 11);
});

test('an install left half set up by the old version is repaired', () => {
  // The old first launch finished step 1 to 3, then failed inside step 4
  db.execSync(`DELETE FROM schema_versions WHERE version > 3`);
  db.execSync(`DROP INDEX idx_expense_status`);
  db.execSync(`ALTER TABLE expenses DROP COLUMN status`);
  store.initDatabase();
  store.addExpense(lunch);
  assert.equal(count('expenses'), 1);
});

test('an upgrade keeps old rows and remembers each bill day', () => {
  store.addRecurringPayment({ name: 'Rent', amount: 9000, category: 'Rent', frequency: 'MONTHLY', next_due: new Date(2027, 0, 31, 9).toISOString(), status: 'UPCOMING' });
  db.execSync(`DELETE FROM schema_versions WHERE version = 7`);
  db.execSync(`ALTER TABLE recurring_payments DROP COLUMN due_day`);
  store.initDatabase();
  assert.equal(db.getFirstSync<any>(`SELECT due_day FROM recurring_payments`).due_day, 31);
});

test('a failed upgrade leaves the old data as it was', () => {
  store.addExpense(lunch);
  db.execSync(`DELETE FROM schema_versions WHERE version >= 6`);
  db.execSync(`DROP TABLE payment_queue`);
  db.execSync(`CREATE TABLE payment_queue (id TEXT)`); // wrong shape, so its index cannot be built
  assert.throws(() => store.initDatabase());
  assert.equal(count('expenses'), 1);
  assert.equal(db.getFirstSync<any>(`SELECT MAX(version) AS v FROM schema_versions`).v, 5);
});

test('a monthly bill on the 31st does not drift', () => {
  const id = store.addRecurringPayment({ name: 'Rent', amount: 9000, category: 'Rent', frequency: 'MONTHLY', next_due: new Date(2027, 0, 31, 9).toISOString(), status: 'UPCOMING' });
  const due = () => new Date(store.getRecurringPayments()[0].next_due).toDateString();
  store.skipRecurringPayment(id);
  assert.equal(due(), 'Sun Feb 28 2027');
  store.markRecurringPaymentPaid(id);
  assert.equal(due(), 'Wed Mar 31 2027');
  assert.equal(count('expenses'), 1);
});

test('backup and restore return every row and the settings', () => {
  store.addExpense({ ...lunch, merchant_name: 'Canteen' });
  store.addAccount({ name: 'HDFC', type: 'BANK', balance: 500, opening_balance: 500 });
  const before = JSON.parse(store.exportDatabaseToJSON({ budget: { paycheckDate: 5 } }));
  wipe();
  store.initDatabase();
  assert.deepEqual(store.importDatabaseFromJSON(JSON.stringify(before)), { budget: { paycheckDate: 5 } });
  const after = JSON.parse(store.exportDatabaseToJSON({ budget: { paycheckDate: 5 } }));
  assert.deepEqual({ ...after, exported_at: '' }, { ...before, exported_at: '' });
});

test('a bad backup changes nothing', () => {
  store.addExpense(lunch);
  const good = JSON.parse(store.exportDatabaseToJSON());
  const badRow = { ...good, expenses: [...good.expenses, { id: 'x', name: 'No amount' }] };
  const { goals, ...incomplete } = good;
  const files = [JSON.stringify(badRow), JSON.stringify(incomplete), JSON.stringify({ ...good, schema_version: 99 }), 'not json', 'null'];
  for (const file of files) {
    assert.throws(() => store.importDatabaseFromJSON(file));
    assert.equal(count('expenses'), 1);
    assert.equal(count('categories'), 11);
  }
});

test('logging checks in for the day, and undo takes that back only if nothing else was logged', () => {
  const first = store.addExpense(lunch);
  const second = store.addExpense(lunch);
  assert.equal(store.getCheckIns().length, 1);
  store.undoAddExpense(second);
  assert.equal(store.getCheckIns().length, 1);
  store.undoAddExpense(first);
  assert.equal(store.getCheckIns().length, 0);
});

test('a backup from before check-ins gets them from its entries', () => {
  store.addExpense(lunch);
  const old = JSON.parse(store.exportDatabaseToJSON());
  old.schema_version = 5;
  delete old.checkIns;
  store.importDatabaseFromJSON(JSON.stringify(old));
  assert.deepEqual(store.getCheckIns(), ['2027-01-14']);
});

test('paying a loan logs the spend, lowers what is owed and moves the date', () => {
  store.addDebt({ name: 'Bike loan', principal: 60000, outstanding: 5000, interest_rate: 10, min_payment: 3000, frequency: 'MONTHLY', due_day: 5, next_payment_date: new Date(2027, 0, 5, 9).toISOString() });
  const { id } = store.getDebts()[0];
  store.addDebtPayment(id, 3000);
  const [loan] = store.getDebts();
  assert.equal(loan.outstanding, 2000);
  assert.equal(new Date(loan.next_payment_date).toDateString(), 'Fri Feb 05 2027');
  assert.equal(store.getAllExpenses()[0].amount, 3000);
});

test('marking a bill paid gives back the spend, so it can be undone', () => {
  const id = store.addRecurringPayment({ name: 'Rent', amount: 9000, category: 'Rent', frequency: 'MONTHLY', next_due: new Date(2027, 0, 1, 9).toISOString(), status: 'UPCOMING' });
  assert.equal(store.markRecurringPaymentPaid(id), store.getAllExpenses()[0].id);
  assert.throws(() => store.markRecurringPaymentPaid('gone'));
});

test('renaming a category takes its spends and bills along', () => {
  store.addExpense(lunch);
  store.addRecurringPayment({ name: 'Tiffin', amount: 900, category: 'Food', frequency: 'MONTHLY', next_due: lunch.date, status: 'UPCOMING' });
  const food = store.getCategories().find((category) => category.name === 'Food')!;
  store.updateCategory(food.id, { name: 'Eating' });
  assert.equal(store.getAllExpenses()[0].category, 'Eating');
  assert.equal(store.getRecurringPayments()[0].category, 'Eating');
});

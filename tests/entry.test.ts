/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Account, Expense } from '../src/state/types';
import { groupByDay, searchEntries } from '../src/utils/activity';
import { Draft, draftFromEntry, entryFromDraft, findDraftProblem, pressKey, timesLogged } from '../src/utils/entry';

const accounts = [{ id: 'a', name: 'HDFC' }, { id: 'b', name: 'Cash' }] as Account[];
const draft: Draft = { type: 'EXPENSE', text: 'swiggy 340', amount: '340', category: 'Food', accountId: 'a', toAccountId: '', date: new Date(2027, 0, 14, 13) };
const entry = (id: string, name: string, amount: number, date: Date, extra: Partial<Expense> = {}): Expense => ({ id, name, amount, category: 'Food', date: date.toISOString(), type: 'EXPENSE', ...extra });

test('the number pad never leaves leading zeros and stops at nine digits', () => {
  assert.equal(pressKey('', '00'), '');
  assert.equal(pressKey('34', '0'), '340');
  assert.equal(pressKey('340', 'back'), '34');
  assert.equal(pressKey('123456789', '1'), '123456789');
});

test('a draft says what is missing before it can be saved', () => {
  assert.equal(findDraftProblem(draft), null);
  assert.match(findDraftProblem({ ...draft, amount: '' })!, /amount/);
  assert.match(findDraftProblem({ ...draft, category: '' })!, /what it was for/);
  assert.match(findDraftProblem({ ...draft, type: 'TRANSFER' })!, /where it went/);
  assert.match(findDraftProblem({ ...draft, type: 'TRANSFER', toAccountId: 'a' })!, /different/);
});

test('each kind of entry is saved with the accounts it touches', () => {
  const spent = entryFromDraft(draft, accounts, false);
  assert.deepEqual([spent.name, spent.amount, spent.account_id, spent.merchant_name], ['Swiggy', 340, 'a', 'Swiggy']);
  const moved = entryFromDraft({ ...draft, type: 'TRANSFER', text: '5000', toAccountId: 'b' }, accounts, false);
  assert.deepEqual([moved.name, moved.account_id, moved.from_account_id, moved.to_account_id, moved.merchant_name], ['HDFC to Cash', undefined, 'a', 'b', undefined]);
  assert.equal(entryFromDraft({ ...draft, text: '340' }, accounts, false).name, 'Food');
});

test('editing keeps numbers that belong to the name', () => {
  const saved = entry('1', 'Gate 7 cafe', 90, new Date(2027, 0, 14));
  assert.equal(entryFromDraft(draftFromEntry(saved), accounts, true).name, 'Gate 7 cafe');
});

test('the same name and amount on one day is counted', () => {
  const chai = entry('1', 'Chai', 20, new Date(2027, 0, 14, 9));
  assert.equal(timesLogged({ name: 'chai', amount: 20, date: new Date(2027, 0, 14, 18).toISOString() }, [chai]), 1);
  assert.equal(timesLogged({ name: 'chai', amount: 20, date: new Date(2027, 0, 15, 18).toISOString() }, [chai]), 0);
});

test('activity is grouped by day, with each month\'s total on its first day', () => {
  const list = [entry('1', 'Chai', 20, new Date(2027, 0, 14)), entry('2', 'Metro', 60, new Date(2027, 0, 13)), entry('3', 'Salary', 50000, new Date(2027, 0, 13), { type: 'INCOME' }), entry('4', 'Gift', 500, new Date(2026, 11, 31))];
  assert.deepEqual(groupByDay(list).map(({ day, spent, monthSpent }) => [day, spent, monthSpent]), [['2027-01-14', 20, 80], ['2027-01-13', 60, null], ['2026-12-31', 500, 500]]);
});

test('search finds names, accounts and exact amounts', () => {
  const list = [entry('1', 'Chai', 1200, new Date(), { account_id: 'b' }), entry('2', 'Metro', 60, new Date(), { account_id: 'a' })];
  const find = (query: string) => searchEntries(list, accounts, query, 'ALL').map(({ id }) => id);
  assert.deepEqual(find('chai cash'), ['1']);
  assert.deepEqual(find('₹1,200'), ['1']);
  assert.deepEqual(find('hdfc'), ['2']);
  assert.deepEqual(searchEntries(list, accounts, '', 'RECEIVED'), []);
});

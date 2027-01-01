import type { Account, Expense } from '../state/types';
import { localDayKey } from './dates';
import { parseQuickAdd } from './quickAdd';

export type EntryType = 'EXPENSE' | 'INCOME' | 'TRANSFER';

/** What the Add sheet holds while it is being filled in. */
export type Draft = {
  type: EntryType;
  /** "swiggy 340" when adding, the plain name when editing. */
  text: string;
  /** Digits as typed, so "0" and an empty amount stay different. */
  amount: string;
  category: string;
  accountId: string;
  toAccountId: string;
  date: Date;
};

const MAX_DIGITS = 9;

export const pressKey = (amount: string, key: string): string => {
  if (key === 'back') return amount.slice(0, -1);
  const next = (amount + key).replace(/^0+/, '');
  return next.replace('.', '').length > MAX_DIGITS ? amount : next;
};

export const draftFromEntry = (entry: Expense): Draft => ({
  type: entry.type === 'INCOME' || entry.type === 'TRANSFER' ? entry.type : 'EXPENSE',
  text: entry.name,
  amount: String(entry.amount),
  category: entry.category,
  accountId: entry.from_account_id || entry.account_id || '',
  toAccountId: entry.to_account_id || '',
  date: new Date(entry.date),
});

/** What is missing, said as the next thing to do. Null when it can be saved. */
export const findDraftProblem = (draft: Draft): string | null => {
  if (!(Number(draft.amount) > 0)) return 'Add an amount, like chai 20';
  if (draft.type === 'EXPENSE' && !draft.category) return 'Pick what it was for';
  if (draft.type === 'TRANSFER') {
    if (!draft.accountId || !draft.toAccountId) return 'Pick where it came from and where it went';
    if (draft.accountId === draft.toAccountId) return 'Pick two different accounts';
  }
  return null;
};

export const entryFromDraft = (draft: Draft, accounts: Account[], isEditing: boolean) => {
  const typedName = isEditing ? draft.text.trim() : parseQuickAdd(draft.text).name;
  const accountName = (id: string) => accounts.find((account) => account.id === id)?.name ?? 'Account';
  const isTransfer = draft.type === 'TRANSFER';
  const fallback = { EXPENSE: draft.category, INCOME: 'Money received', TRANSFER: `${accountName(draft.accountId)} to ${accountName(draft.toAccountId)}` }[draft.type];
  const name = typedName || fallback;
  return {
    name,
    amount: Number(draft.amount),
    type: draft.type,
    category: isTransfer ? 'Transfer' : draft.type === 'INCOME' ? 'Income' : draft.category,
    date: draft.date.toISOString(),
    account_id: isTransfer ? undefined : draft.accountId || undefined,
    from_account_id: isTransfer ? draft.accountId : undefined,
    to_account_id: isTransfer ? draft.toAccountId : undefined,
    merchant_name: draft.type === 'EXPENSE' && typedName ? typedName : undefined,
  };
};

/** How often this name and amount were already logged on the same day. Said after saving, never asked. */
export const timesLogged = (entry: Pick<Expense, 'name' | 'amount' | 'date'>, expenses: Expense[]): number =>
  expenses.filter((other) => other.amount === entry.amount && other.name.toLowerCase() === entry.name.toLowerCase() && localDayKey(other.date) === localDayKey(entry.date)).length;

const CLOSE_IN_TIME = 86_400_000;

/** A spend of the same amount logged within a day, which a screenshot may be a second copy of. */
export const possibleRepeat = (amount: number, date: Date, expenses: Expense[], exceptId?: string): Expense | undefined =>
  expenses.find((other) => other.id !== exceptId && (other.type === 'EXPENSE' || !other.type) && other.amount === amount && Math.abs(new Date(other.date).getTime() - date.getTime()) <= CLOSE_IN_TIME);

import React from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAccountsQuery, useExpensesQuery } from '../../state/queries';
import type { Expense } from '../../state/types';
import { Button, PageTitle, Row, Screen, SectionTitle, T, TextButton, usePalette } from '../../ui';
import { Gone } from '../../ui/forms';
import { calculateAccountBalance } from '../../utils/finance';
import { useFinance } from '../../utils/useFinance';
import { accountKind } from './accountKinds';

const ENTRIES_SHOWN = 15;

/** One account: what is in it, how it got there, and a way to check it against the real one. */
export const AccountScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: accounts = [] } = useAccountsQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const account = accounts.find((item) => item.id === id);
  if (!account) return <Gone what="account" />;

  const entries = expenses
    .filter((entry) => [entry.account_id, entry.from_account_id, entry.to_account_id].includes(account.id))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const isIn = (entry: Expense) => entry.type === 'INCOME' || entry.type === 'REFUND' || (entry.type === 'TRANSFER' && entry.to_account_id === account.id);
  const total = (items: Expense[]) => items.reduce((sum, entry) => sum + entry.amount, 0);
  const balance = calculateAccountBalance(account, expenses);

  return (
    <Screen footer={<Button kind="marigold" label="Check it against the real balance" onPress={() => navigation.navigate('Reconcile', { accountId: account.id })} />}>
      <PageTitle title={account.name} detail={accountKind(account.type).label} onBack={() => navigation.goBack()} action={<TextButton label="Edit" onPress={() => navigation.navigate('AccountEdit', { id: account.id })} />} />
      <T size={48} weight={800} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} color={balance < 0 ? palette.down : undefined}>{balance < 0 ? '−' : ''}{formatMoney(Math.abs(balance))}</T>
      <View style={{ gap: 20, marginTop: 8 }}>
        <View>
          <Row title="Started with" amount={formatMoney(account.opening_balance ?? account.balance)} />
          <Row title="Came in" amount={`+${formatMoney(total(entries.filter(isIn)))}`} amountColor={palette.up} />
          <Row title="Went out" amount={`−${formatMoney(total(entries.filter((entry) => !isIn(entry))))}`} isLast />
        </View>
        <View>
          <SectionTitle title="Latest" action={entries.length > ENTRIES_SHOWN ? 'All activity' : undefined} onAction={() => navigation.navigate('Activity')} />
          {entries.slice(0, ENTRIES_SHOWN).map((entry, index, shown) => (
            <Row key={entry.id} title={entry.name} detail={format(new Date(entry.date), 'EEE d MMM')} amount={`${isIn(entry) ? '+' : ''}${formatMoney(entry.amount)}`} amountColor={isIn(entry) ? palette.up : undefined} onPress={() => navigation.navigate('Add', { id: entry.id })} isLast={index === shown.length - 1} />
          ))}
          {entries.length === 0 && <T color={palette.muted}>Nothing logged from this account yet.</T>}
        </View>
      </View>
    </Screen>
  );
};

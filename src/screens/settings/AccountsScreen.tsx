import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAccountsQuery, useExpensesQuery } from '../../state/queries';
import { Button, PageTitle, Row, Screen, T, usePalette } from '../../ui';
import { calculateAccountBalance } from '../../utils/finance';
import { useFinance } from '../../utils/useFinance';
import { accountKind } from './accountKinds';

/** Where the money is, worked out from what was logged. */
export const AccountsScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const balances = accounts.map((account) => ({ account, balance: calculateAccountBalance(account, expenses) }));

  return (
    <Screen footer={<Button kind="marigold" label="Add an account" onPress={() => navigation.navigate('AccountEdit')} />}>
      <PageTitle title="Accounts" onBack={() => navigation.goBack()} />
      {accounts.length === 0 ? (
        <View style={{ gap: 12 }}>
          <T size={22} weight={700}>No accounts yet</T>
          <T color={palette.muted}>Add your bank and cash to see what is in each. The app never connects to your bank.</T>
        </View>
      ) : (
        <>
          <View accessible style={{ marginBottom: 12 }}>
            <T size={18} weight={600}>In all</T>
            <T size={48} weight={800} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{formatMoney(balances.reduce((sum, { balance }) => sum + balance, 0))}</T>
          </View>
          {balances.map(({ account, balance }, index) => (
            <Row
              key={account.id}
              icon={accountKind(account.type).icon}
              title={account.name}
              detail={account.last_reconciled_date ? `Checked ${format(new Date(account.last_reconciled_date), 'd MMM')}` : accountKind(account.type).label}
              amount={`${balance < 0 ? '−' : ''}${formatMoney(Math.abs(balance))}`}
              amountColor={balance < 0 ? palette.down : undefined}
              onPress={() => navigation.navigate('Account', { id: account.id })}
              isLast={index === balances.length - 1}
            />
          ))}
        </>
      )}
    </Screen>
  );
};

import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppStore } from '../../state/AppStore';
import { useAccountsQuery, useDebtsQuery, useExpensesQuery, useGoalsQuery, useInvestmentsQuery } from '../../state/queries';
import { IconButton, Row, Screen, SectionTitle, SplitBar, T, usePalette } from '../../ui';
import { calculateNetWorth } from '../../utils/finance';
import { useFinance } from '../../utils/useFinance';

/** What is owned, less what is owed. Nothing here is a forecast. */
export const NetWorthScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { preferences } = useAppStore();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: goals = [] } = useGoalsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: debts = [] } = useDebtsQuery();
  const { netWorth, assets, liabilities, accountsTotal, investmentsActual, pfBalance, goalSavings } = calculateNetWorth(accounts, goals, investments, [], expenses, preferences, debts);

  const signed = (amount: number) => `${amount < 0 ? '−' : ''}${formatMoney(Math.abs(amount))}`;
  const ink = palette.onLeaf;
  const header = (
    <>
      <IconButton icon="arrow-left" label="Back" color={ink} onPress={() => navigation.goBack()} />
      <View accessible accessibilityRole="header">
        <T size={18} weight={600} color={ink}>Net worth</T>
        <T size={48} weight={800} color={ink} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{signed(netWorth)}</T>
      </View>
      {assets > 0 && liabilities > 0 && (
        <View style={{ gap: 8, marginTop: 8 }}>
          <SplitBar parts={[{ key: 'yours', amount: Math.max(0, netWorth), color: palette.marigold }, { key: 'owed', amount: Math.min(liabilities, assets), color: '#8DB79E' }]} />
          <T color={ink}>{netWorth >= 0 ? `${formatMoney(liabilities)} of what you own is owed` : `You owe ${formatMoney(-netWorth)} more than you own`}</T>
        </View>
      )}
    </>
  );
  return (
    <Screen header={header}>
      <View style={{ gap: 20, paddingTop: 12 }}>
        <View>
          <SectionTitle title={`You own ${formatMoney(assets)}`} />
          <Row icon="credit-card" title="Accounts and cash" detail={accounts.length > 0 ? accounts.map(({ name }) => name).join(', ') : 'None added yet'} amount={signed(accountsTotal)} onPress={() => navigation.navigate('Accounts')} />
          <Row icon="trending-up" title="Investments" detail="At the value you last entered" amount={formatMoney(investmentsActual)} onPress={() => navigation.navigate('Tabs', { screen: 'Invest' })} />
          <Row icon="briefcase" title="Provident fund" detail={preferences.pfConfig ? 'Estimated, with interest' : 'Not added yet'} amount={formatMoney(pfBalance)} onPress={() => navigation.navigate('AddInvestment', { kind: 'PF' })} isLast={goalSavings <= 0} />
          {goalSavings > 0 && <Row icon="flag" title="Put aside for goals" amount={formatMoney(goalSavings)} onPress={() => navigation.navigate('Tabs', { screen: 'Plan' })} isLast />}
        </View>
        <View>
          <SectionTitle title={`You owe ${formatMoney(liabilities)}`} />
          <Row icon="credit-card" title="Loans" detail={liabilities > 0 ? undefined : 'None added'} amount={formatMoney(liabilities)} onPress={() => navigation.navigate('Loans')} isLast />
        </View>
      </View>
    </Screen>
  );
};

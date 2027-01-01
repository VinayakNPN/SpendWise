import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDebtsQuery, useGoalsQuery, useRecurringPaymentsQuery } from '../../state/queries';
import { useToday } from '../../state/useToday';
import { RollingNumber, Row, Screen, T, usePalette } from '../../ui';
import { SplitSummary } from '../../ui/SplitSummary';
import { useFinance } from '../../utils/useFinance';

const counted = (count: number, one: string, many: string) => (count === 0 ? 'None added yet' : `${count} ${count === 1 ? one : many}`);

/** The month's split and the places that change it. */
export const PlanScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { data: payments = [] } = useRecurringPaymentsQuery();
  const { data: goals = [] } = useGoalsQuery();
  const { data: debts = [] } = useDebtsQuery();
  const { parts, spend, takeHome } = useToday();

  const header = (
    <View accessible accessibilityRole="header">
      <T size={18} weight={600} color={palette.onMarigold} style={{ marginTop: 12 }}>Yours to spend this month</T>
      <RollingNumber size={48} weight={800} color={palette.onMarigold} value={Math.max(0, spend)} format={formatMoney} />
    </View>
  );
  return (
    <Screen header={header} headerTone="marigold">
      {parts && <View style={{ marginTop: 12, marginBottom: 12 }}><SplitSummary parts={parts} /></View>}
      {parts && spend < 0 && <T color={palette.down}>Your bills, investments and goals come to {formatMoney(-spend)} more than your pay.</T>}
      <Row icon="briefcase" title="Take-home pay and payday" detail={takeHome > 0 ? undefined : 'Add it to see your split'} amount={takeHome > 0 ? formatMoney(takeHome) : undefined} onPress={() => navigation.navigate('Settings', { section: 'money' })} />
      <Row icon="zap" title="Bills and subscriptions" detail={counted(payments.length, 'bill', 'bills')} onPress={() => navigation.navigate('RecurringPayments')} />
      <Row icon="flag" title="Goals" detail={counted(goals.filter((goal) => !goal.completed).length, 'goal', 'goals')} onPress={() => navigation.navigate('Goals')} />
      <Row icon="credit-card" title="Loans and debts" detail={counted(debts.length, 'loan', 'loans')} onPress={() => navigation.navigate('Debt')} />
      <Row icon="file-text" title="Monthly reports" onPress={() => navigation.navigate('Reports')} isLast />
    </Screen>
  );
};

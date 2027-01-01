import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format, isSameDay, subDays } from 'date-fns';
import { useAppStore } from '../../state/AppStore';
import { useGoalsQuery } from '../../state/queries';
import { useToday } from '../../state/useToday';
import { Button, IconButton, Row, Screen, T, usePalette } from '../../ui';
import { useFinance } from '../../utils/useFinance';

const SumLine = ({ label, amount, strong = false }: { label: string; amount: string; strong?: boolean }) => {
  const palette = usePalette();
  return (
    <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 }}>
      <T size={18} weight={600} color={palette.onMarigold}>{label}</T>
      <T size={strong ? 48 : 18} weight={strong ? 800 : 600} color={palette.onMarigold} maxFontSizeMultiplier={strong ? 1.2 : undefined}>{amount}</T>
    </View>
  );
};

/** Every step from take-home pay to today's number, in the order it is taken away. */
export const MathsScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { preferences } = useAppStore();
  const { data: goals = [] } = useGoalsQuery();
  const plan = useToday();

  const less = (amount: number) => (amount > 0 ? `−${formatMoney(amount)}` : formatMoney(0));
  const now = new Date();
  const { start } = plan.cycle;
  const isFirstDay = isSameDay(start, now);
  const billsToCome = plan.parts ? Math.max(0, plan.parts.bills - plan.billsPaid) : 0;
  const savingFor = goals.filter((goal) => !goal.completed && !goal.isDebt && (goal.monthly_contribution ?? 0) > 0).map((goal) => goal.title);

  const footer = (
    <>
      <View style={{ gap: 4 }}>
        <SumLine label="Today's share" amount={formatMoney(plan.share)} />
        <SumLine label="Spent today" amount={less(plan.spentToday)} />
        <SumLine label={plan.left < 0 ? 'Over today by' : 'Still yours today'} amount={formatMoney(Math.abs(plan.left))} strong />
      </View>
      <Button kind="onMarigold" label={plan.parts ? 'Change the split' : 'Add your take-home pay'} onPress={() => (plan.parts ? navigation.navigate('Split') : navigation.navigate('Pay'))} />
    </>
  );

  return (
    <Screen footer={footer} footerTone="marigold">
      <IconButton icon="x" label="Close" onPress={() => navigation.goBack()} />
      <T size={30} weight={700} accessibilityRole="header" style={{ marginBottom: 12 }}>How today's number is worked out</T>
      {plan.parts ? (
        <>
          <Row title="Take-home pay" detail={`From ${format(start, 'd MMMM')}`} amount={formatMoney(plan.pay)} />
          {plan.extra > 0 && <Row title="Other income" detail="From abroad, rent and the like" amount={`+${formatMoney(plan.extra)}`} />}
          <Row swatch={palette.split.bills} title="Rent and bills" detail={plan.parts.bills > 0 ? `${formatMoney(plan.billsPaid)} paid, ${formatMoney(billsToCome)} to come` : 'None added yet'} amount={less(plan.parts.bills)} />
          {plan.own.map((part) => <Row key={part.name} swatch={palette.split.own} title={part.name} detail={`${formatMoney(part.paid)} paid, ${formatMoney(part.amount - part.paid)} to come`} amount={less(part.amount)} />)}
          <Row swatch={palette.split.invest} title="Investments" detail={plan.parts.invest > 0 ? 'Your SIPs and recurring deposits' : 'None added yet'} amount={less(plan.parts.invest)} />
          <Row swatch={palette.split.goals} title="Goals" detail={savingFor.length > 0 ? savingFor.join(', ') : 'None with a monthly amount'} amount={less(plan.parts.goals)} />
        </>
      ) : (
        <Row title="Monthly limit" detail="From Settings" amount={formatMoney(plan.spend)} />
      )}
      {plan.beforeStart > 0 && <Row swatch={palette.split.spend} title="Before you started" detail="An even share for the days not logged here" amount={less(plan.beforeStart)} />}
      <Row swatch={palette.split.spend} title="Spent before today" detail={isFirstDay ? 'The month starts today' : `${format(start, 'd MMM')} to ${format(subDays(now, 1), 'd MMM')}`} amount={less(plan.spentBefore)} />
      <Row title={`Left, for ${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'}`} amount={`${plan.leftBefore < 0 ? '−' : ''}${formatMoney(Math.abs(plan.leftBefore))}`} isLast />
      {preferences.pfConfig && <T size={14} color={palette.muted} style={{ marginTop: 8 }}>PF is not here because your employer takes it out before you are paid. It counts under Invest.</T>}
    </Screen>
  );
};

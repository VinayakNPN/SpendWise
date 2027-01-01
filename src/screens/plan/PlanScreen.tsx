import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format, isBefore, startOfDay } from 'date-fns';
import { useAppStore } from '../../state/AppStore';
import { useCategoriesQuery, useDebtsQuery, useExpensesQuery, useGoalsQuery, useInvestmentsQuery, useRecurringPaymentsQuery } from '../../state/queries';
import type { Goal } from '../../state/types';
import { useToday } from '../../state/useToday';
import { Button, LimitBar, Row, Screen, SectionTitle, SplitBar, T, TextButton, usePalette } from '../../ui';
import { categoryIcon } from '../../ui/categoryIcon';
import { useLargeText } from '../../ui/motion';
import { SPLIT_ON_MARIGOLD } from '../../ui/palette';
import { Tip } from '../../ui/Tip';
import { cycleName } from '../../utils/insights';
import { goalProgress, Limit, spendingLimits } from '../../utils/plan';
import { comingUp } from '../../utils/today';
import { useFinance } from '../../utils/useFinance';
import { openUpcoming } from '../daily/TodayScreen';

const LimitRow = ({ category, limit, spent, left, isRest = false }: Limit & { isRest?: boolean }) => {
  const palette = usePalette();
  const isLarge = useLargeText();
  const { formatMoney } = useFinance();
  return (
    <View accessible style={{ gap: 8, paddingVertical: 12 }}>
      <View style={{ flexDirection: isLarge ? 'column' : 'row', justifyContent: 'space-between', gap: isLarge ? 4 : 12 }}>
        <T weight={600} style={{ flexShrink: 1 }}>{category}</T>
        <T weight={600} color={left < 0 ? palette.down : undefined}>{left < 0 ? `${formatMoney(-left)} over` : `${formatMoney(left)} left`}</T>
      </View>
      <LimitBar used={limit > 0 ? spent / limit : spent > 0 ? 1 : 0} />
      <T size={14} color={palette.muted}>{formatMoney(spent)} of {formatMoney(limit)}{isRest ? ', for what has no limit' : ''}</T>
    </View>
  );
};

const GoalCard = ({ goal, onOpen, onAdd }: { goal: Goal; onOpen: () => void; onAdd: () => void }) => {
  const palette = usePalette();
  const isLarge = useLargeText();
  const { formatMoney } = useFinance();
  const { data: expenses = [] } = useExpensesQuery();
  const { saved, left, monthly, readyOn } = goalProgress(goal, expenses);
  const when = goal.completed ? 'Done' : left === 0 ? 'You have all of it' : readyOn ? `Ready by ${format(readyOn, readyOn.getFullYear() === new Date().getFullYear() ? 'MMMM' : 'MMMM yyyy')} at ${formatMoney(monthly)} a month` : 'Set a monthly amount to see when it is ready';
  return (
    <View style={{ gap: 12, padding: 16, borderRadius: 16, backgroundColor: palette.soft }}>
      <View accessible style={{ flexDirection: isLarge ? 'column' : 'row', justifyContent: 'space-between', columnGap: 12 }}>
        <T size={18} weight={700} style={{ flexShrink: 1 }}>{goal.title}</T>
        <T weight={600}>{formatMoney(saved)} of {formatMoney(goal.targetAmount)}</T>
      </View>
      <View style={{ borderRadius: 8, overflow: 'hidden' }}>
        <SplitBar height={8} parts={[{ key: 'saved', amount: saved, color: palette.up }, { key: 'left', amount: left, color: palette.page }]} />
      </View>
      <View style={{ flexDirection: isLarge ? 'column' : 'row', alignItems: isLarge ? 'flex-start' : 'center', justifyContent: 'space-between', columnGap: 12 }}>
        <T color={palette.muted} style={{ flexShrink: 1 }}>{when}</T>
        <View style={{ flexDirection: 'row', gap: 20 }}>
          <TextButton label="Edit" onPress={onOpen} />
          {!goal.completed && left > 0 && <TextButton label="Add" onPress={onAdd} />}
        </View>
      </View>
    </View>
  );
};

/** Where the month's money goes, what is left of each limit, and what it is building towards. */
export const PlanScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { preferences } = useAppStore();
  const { data: payments = [] } = useRecurringPaymentsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  const { data: categories = [] } = useCategoriesQuery();
  const { data: goals = [] } = useGoalsQuery();
  const { data: debts = [] } = useDebtsQuery();
  const plan = useToday();
  const { parts, takeHome, spend, cycle } = plan;

  const now = new Date();
  const upcoming = comingUp(payments, investments, debts, now);
  const beforeEnd = upcoming.filter(({ date }) => date <= cycle.end);
  const nextSip = upcoming.find(({ kind }) => kind === 'SIP');
  const spentSoFar = plan.spentBefore + plan.spentToday;
  const { limits, rest, over } = spendingLimits(categories, plan.daily, spend);
  const openGoals = goals.filter((goal) => !goal.completed);
  const doneGoals = goals.filter((goal) => goal.completed);
  const share = (amount: number) => `${Math.round((amount / takeHome) * 100)}%`;
  const activeLoans = debts.filter((debt) => debt.outstanding > 0);

  const ink = palette.onMarigold;
  const header = (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, minHeight: 48 }}>
        <T size={30} weight={700} color={ink} accessibilityRole="header">{cycleName(cycle)}'s plan</T>
        {parts && <TextButton label="Edit split" color={ink} onPress={() => navigation.navigate('Split')} />}
      </View>
      {parts ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          <SplitBar height={32} parts={(Object.keys(SPLIT_ON_MARIGOLD) as (keyof typeof SPLIT_ON_MARIGOLD)[]).map((key) => ({ key, amount: Math.max(0, parts[key]), color: SPLIT_ON_MARIGOLD[key] }))} />
          <T size={18} weight={600} color={ink}>
            {spend >= 0 ? `${formatMoney(takeHome)} take-home, all of it has a job` : `The parts come to ${formatMoney(-spend)} more than your pay`}
          </T>
        </View>
      ) : (
        <View style={{ gap: 12, marginTop: 8 }}>
          <T size={18} color={ink}>Add your take-home pay and every rupee gets a job: bills, investments, goals and spending.</T>
          <Button kind="onMarigold" label="Add your take-home pay" onPress={() => navigation.navigate('Pay')} />
        </View>
      )}
    </>
  );

  return (
    <Screen header={header} headerTone="marigold">
      <View style={{ gap: 20 }}>
        <Tip id="Plan" />
        {parts && (
          <View>
            <Row swatch={palette.split.bills} title="Rent and bills" detail={parts.bills > 0 ? `${formatMoney(plan.billsPaid)} paid` : 'None added yet'} amount={formatMoney(parts.bills)} note={share(parts.bills)} onPress={() => navigation.navigate('Bills')} />
            {plan.own.map((part) => <Row key={part.name} swatch={palette.split.own} title={part.name} detail={`${formatMoney(part.paid)} paid`} amount={formatMoney(part.amount)} note={share(part.amount)} onPress={() => navigation.navigate('Split')} />)}
            <Row swatch={palette.split.invest} title="Invest" detail={nextSip ? `Next SIP on ${format(nextSip.date, 'EEE d MMM')}` : parts.invest > 0 ? 'Set aside each month' : 'None added yet'} amount={formatMoney(parts.invest)} note={share(parts.invest)} onPress={() => navigation.navigate('Tabs', { screen: 'Invest' })} />
            <Row swatch={palette.split.goals} title="Goals" detail={openGoals.length > 0 ? openGoals.map((goal) => goal.title).join(', ') : 'None added yet'} amount={formatMoney(parts.goals)} note={share(parts.goals)} />
            <Row swatch={palette.split.spend} title="Spend" detail={`${formatMoney(spentSoFar)} used`} amount={formatMoney(Math.max(0, parts.spend))} note={share(Math.max(0, parts.spend))} onPress={() => navigation.navigate('Maths')} isLast />
          </View>
        )}

        <View>
          <SectionTitle title="Spending limits" action="Edit" onAction={() => navigation.navigate('Categories')} />
          {over > 0 && <T color={palette.down}>Your limits come to {formatMoney(over)} more than you have to spend.</T>}
          {limits.map((limit) => <LimitRow key={limit.category} {...limit} />)}
          {(limits.length === 0 || rest.limit > 0 || rest.spent > 0) && <LimitRow category={limits.length === 0 ? 'Everything' : 'All else'} {...rest} isRest={limits.length > 0} />}
        </View>

        <View style={{ gap: 12 }}>
          <SectionTitle title="Goals" action="Add a goal" onAction={() => navigation.navigate('Goal')} />
          {openGoals.map((goal) => <GoalCard key={goal.id} goal={goal} onOpen={() => navigation.navigate('Goal', { id: goal.id })} onAdd={() => navigation.navigate('GoalMoney', { id: goal.id })} />)}
          {openGoals.length === 0 && <T color={palette.muted}>A trip, a laptop or three months of costs kept aside. A goal shows the month you will have it.</T>}
          {doneGoals.map((goal, index) => <Row key={goal.id} icon="check" title={goal.title} detail="Done" amount={formatMoney(goal.targetAmount)} onPress={() => navigation.navigate('Goal', { id: goal.id })} isLast={index === doneGoals.length - 1} />)}
        </View>

        <View>
          <SectionTitle title={`Before ${format(cycle.end, 'd MMMM')}`} action="All bills" onAction={() => navigation.navigate('Bills')} />
          {beforeEnd.map((item) => (
            <Row
              key={item.key}
              icon={item.kind === 'SIP' ? 'trending-up' : item.kind === 'LOAN' ? 'credit-card' : categoryIcon(payments.find(({ id }) => id === item.key)?.category ?? 'Bills')}
              title={item.name}
              detail={isBefore(item.date, startOfDay(now)) ? `Was due ${format(item.date, 'EEE d MMM')}` : format(item.date, 'EEE d MMM')}
              amount={formatMoney(item.amount)}
              onPress={() => openUpcoming(navigation, item)}
            />
          ))}
          {beforeEnd.length === 0 && <T color={palette.muted}>{payments.length > 0 ? 'Nothing more is due this month.' : 'Rent, bills and SIPs due this month show here.'}</T>}
          <Row
            icon="credit-card"
            title="Loans"
            detail={activeLoans.length > 0 ? `${activeLoans.length} to clear` : preferences.helpWith?.includes('loan') ? 'Add the loan you want to clear' : 'None added'}
            amount={activeLoans.length > 0 ? formatMoney(activeLoans.reduce((sum, debt) => sum + debt.outstanding, 0)) : undefined}
            onPress={() => navigation.navigate('Loans')}
            isLast
          />
        </View>
      </View>
    </Screen>
  );
};

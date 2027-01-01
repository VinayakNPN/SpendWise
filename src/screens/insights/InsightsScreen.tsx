import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format, subMonths } from 'date-fns';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAppStore } from '../../state/AppStore';
import { useAccountsQuery, useCheckInsQuery, useExpensesQuery, useGoalsQuery, useInvestmentsQuery } from '../../state/queries';
import { useToday } from '../../state/useToday';
import { Button, LimitBar, Row, Screen, SectionTitle, T, TextButton, usePalette } from '../../ui';
import { BarChart } from '../../ui/BarChart';
import { Segments } from '../../ui/inputs';
import { DURATION, useLargeText } from '../../ui/motion';
import { Tip } from '../../ui/Tip';
import { cycleName, dayBars, fewerTimes, halfGoneDay, monthBars, monthsCovered, priceRise, smallSpends, spentByCategory, weekRecap } from '../../utils/insights';
import { categoryChanges } from '../../utils/today';
import { useFinance } from '../../utils/useFinance';
import { ordinal } from '../invest/shared';
import { weekText } from './shared';

const DAYS_NEEDED = 7;
const CATEGORIES_SHOWN = 5;
const LEAF_SEGMENTS = { track: 'rgba(255,255,255,0.16)', text: '#FFFFFF', picked: '#FFFFFF', onPicked: '#1F5A3C' };

/** 2.5 reads as "2½ months". */
const monthsText = (months: number) => {
  const whole = Math.floor(months);
  const amount = `${whole > 0 ? whole : ''}${months % 1 ? '½' : ''}`;
  return months < 0.5 ? 'less than half a month' : `${amount} ${months <= 1 ? 'month' : 'months'}`;
};

type Fact = { key: string; title: string; body?: string };

const FactText = ({ title, body }: Omit<Fact, 'key'>) => {
  const palette = usePalette();
  return (
    <View accessible style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <T size={18} weight={600}>{title}</T>
      {body ? <T color={palette.muted} style={{ marginTop: 4 }}>{body}</T> : null}
    </View>
  );
};

/** One chart, then short sentences made only from this person's own entries. */
export const InsightsScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const isLarge = useLargeText();
  const { formatMoney, currency } = useFinance();
  const { budget } = useAppStore();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: goals = [] } = useGoalsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  const { data: checkIns = [] } = useCheckInsQuery();
  const plan = useToday();

  const [view, setView] = useState<'months' | 'days'>('months');
  const [hasSwitched, setHasSwitched] = useState(false);
  const [pickedMonth, setPickedMonth] = useState<number | null>(null);
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [areAllShown, setAreAllShown] = useState(false);

  const payday = budget.paycheckDate;
  const { isBill, spend, parts, daily } = plan;
  const months = useMemo(() => monthBars(expenses, isBill, payday), [expenses, isBill, payday]);
  const days = useMemo(() => dayBars(expenses, isBill, payday), [expenses, isBill, payday]);

  const logged = new Set(checkIns).size;
  const monthIndex = Math.min(pickedMonth ?? months.length - 1, months.length - 1);
  const dayIndex = Math.min(pickedDay ?? days.length - 1, days.length - 1);
  const month = months[monthIndex];
  const day = days[dayIndex];
  const isCurrent = monthIndex === months.length - 1;
  const spentSoFar = plan.spentBefore + plan.spentToday;
  const average = spentSoFar / days.length;

  if (logged < DAYS_NEEDED || !month) {
    const more = DAYS_NEEDED - logged;
    return (
      <Screen header={(
        <>
          <T size={30} weight={700} color={palette.onLeaf} accessibilityRole="header" style={{ marginTop: 12 }}>{more} more {more === 1 ? 'day' : 'days'} to go</T>
          <T size={18} color={palette.onLeaf} style={{ marginTop: 8 }}>After a week of logging, this page shows where your money goes and what changed.</T>
        </>
      )}>
        <View style={{ gap: 20, paddingTop: 12 }}>
          <Tip id="Insights" />
          {spentSoFar > 0 && <Row title="Spent so far this month" amount={formatMoney(spentSoFar)} isLast />}
          <Button kind="marigold" label="Log a spend" onPress={() => navigation.navigate('Add')} />
        </View>
      </Screen>
    );
  }

  const leads = (from: Date, to: Date) => {
    const [top] = spentByCategory(expenses.filter((entry) => !isBill(entry)), { start: from, end: to });
    return top ? `${top.category} leads, ${formatMoney(top.spent)}.` : '';
  };
  const overPlan = month.spent - spend;
  const monthTitle = !isCurrent ? `${month.name} came to ${formatMoney(month.spent)}`
    : month.projected !== null ? `${month.name} is heading for ${formatMoney(month.projected)}` : `${formatMoney(month.spent)} spent so far in ${month.name}`;
  const monthDetail = isCurrent
    ? `${month.projected !== null ? `${formatMoney(month.spent)} so far. ` : ''}${leads(month.start, month.end)}`
    : spend > 0 ? `${formatMoney(Math.abs(overPlan))} ${overPlan > 0 ? 'over' : 'under'} your plan as it is now.` : leads(month.start, month.end);
  const dayTitle = `${formatMoney(day.spent)} on ${format(day.date, 'EEE d MMMM')}`;
  const title = view === 'months' ? monthTitle : dayTitle;
  const detail = view === 'months' ? monthDetail : `Your average is ${formatMoney(average)} a day.`;

  const header = (
    <>
      <View style={{ flexDirection: isLarge ? 'column' : 'row', alignItems: isLarge ? 'flex-start' : 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 }}>
        <T weight={600} color={palette.onLeaf}>{view === 'months' ? (months.length > 1 ? `Last ${months.length} months` : 'This month') : month && cycleName(plan.cycle)}</T>
        <View style={{ minWidth: 176 }}>
          <Segments options={[{ id: 'months', label: 'Months' }, { id: 'days', label: 'Days' }]} selected={view} tint={LEAF_SEGMENTS} onPick={(next) => { setView(next); setHasSwitched(true); }} />
        </View>
      </View>
      <View accessible accessibilityRole="header" accessibilityLiveRegion="polite" style={{ marginTop: 16, marginBottom: 16, minHeight: 92 }}>
        <T size={30} weight={700} color={palette.onLeaf}>{title}</T>
        <T color={palette.onLeaf} style={{ marginTop: 4 }}>{detail}</T>
      </View>
      <Animated.View key={view} entering={hasSwitched ? FadeIn.duration(DURATION.change) : undefined}>
        {view === 'months' ? (
          <BarChart
            bars={months.map((bar) => ({ key: bar.key, label: bar.label, value: bar.spent, projected: bar.projected }))}
            selected={monthIndex}
            onSelect={setPickedMonth}
            line={spend > 0 ? { value: spend, label: `${formatMoney(spend)} plan` } : undefined}
            summary={`Day to day spending by month. ${months.map((bar) => `${bar.name} ${formatMoney(bar.spent)}`).join(', ')}.`}
            isFirstLook={!hasSwitched}
          />
        ) : (
          <BarChart
            bars={days.map((bar) => ({ key: bar.key, label: bar.label, value: bar.spent }))}
            selected={dayIndex}
            onSelect={setPickedDay}
            labelEvery={days.length > 12 ? 5 : 1}
            summary={`Spending on each day this month, ${formatMoney(average)} on average.`}
            isFirstLook={false}
          />
        )}
      </Animated.View>
    </>
  );

  const changes = categoryChanges(expenses.filter((entry) => !isBill(entry)), payday).slice(0, 3);
  const widest = Math.max(...changes.map(({ more }) => Math.abs(more)), 1);
  const [top] = changes;
  const lastMonth = months.length > 1 ? months[months.length - 2].name : format(subMonths(new Date(), 1), 'MMMM');
  const reason = top && (top.count === top.countBefore
    ? `You spent on ${top.category} as often as in ${lastMonth}, but ${top.more > 0 ? 'more' : 'less'} each time.`
    : `${top.count} ${top.count === 1 ? 'spend' : 'spends'} on ${top.category} so far, against ${top.countBefore} by this day in ${lastMonth}.`);

  const covered = monthsCovered(accounts, expenses, payday, parts ? parts.bills + parts.own + Math.max(0, parts.spend) : spend);
  const half = halfGoneDay(expenses, isBill, spend, payday);
  const rise = priceRise(expenses);
  const smallUnder = currency === 'INR' ? 100 : 5;
  const small = smallSpends(daily, smallUnder);
  const fewer = fewerTimes(daily);
  const goal = goals.find((item) => !item.completed && !item.isDebt);
  const recap = weekRecap(expenses, isBill, checkIns, investments, spend, payday);

  const dayOf = (date: Date) => ordinal(date.getDate());
  const facts: Fact[] = [
    ...(covered ? [{ key: 'covered', title: `If your pay stopped today, you could last ${monthsText(covered.months)}`, body: `${formatMoney(covered.withinReach)} within reach, and about ${formatMoney(covered.perMonth)} a month to live on.` }] : []),
    ...(half ? [{ key: 'half', title: half.isPast ? `Half your spending money was gone by the ${dayOf(half.on)}` : `Half your spending money will be gone by the ${dayOf(half.on)}`, body: half.last ? `In ${lastMonth} it lasted until the ${dayOf(half.last)}.` : undefined }] : []),
    ...(rise ? [{ key: 'rise', title: `${rise.name} costs you ${Math.round(rise.rise * 100)}% more than it used to`, body: `${formatMoney(rise.now)} each time lately, ${formatMoney(rise.before)} before.` }] : []),
    ...(small ? [{ key: 'small', title: `${small.count} spends under ${formatMoney(smallUnder)} came to ${formatMoney(small.total)}`, body: 'Small ones are the easiest to forget.' }] : []),
  ];
  const categories = spentByCategory(expenses, month);
  const shown = areAllShown ? categories : categories.slice(0, CATEGORIES_SHOWN);
  const monthTotal = categories.reduce((sum, { spent }) => sum + spent, 0);

  return (
    <Screen header={header}>
      <View style={{ gap: 20, paddingTop: 12 }}>
        <Tip id="Insights" />
        {changes.length > 0 && (
          <View style={{ gap: 12 }}>
            <SectionTitle title="What changed" />
            {changes.map(({ category, more }) => (
              <View key={category} accessible style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <T weight={600} style={{ flexShrink: 1 }}>{category}</T>
                  <T weight={600}>{more > 0 ? '+' : '−'}{formatMoney(Math.abs(more))}</T>
                </View>
                <LimitBar used={Math.abs(more) / widest} />
              </View>
            ))}
            <T color={palette.muted}>{reason}</T>
          </View>
        )}

        {(facts.length > 0 || fewer) && (
          <View>
            <SectionTitle title="From your own spending" />
            {facts.map(({ key, ...fact }) => <FactText key={key} {...fact} />)}
            {fewer && (
              <View style={{ paddingTop: 12, gap: 8 }}>
                <T size={18} weight={600}>What if you spent on {fewer.category} {fewer.times} fewer times?</T>
                <T color={palette.muted}>That leaves about {formatMoney(fewer.amount)} a month.</T>
                {goal
                  ? <Button kind="outline" label={`Move ${formatMoney(fewer.amount)} to ${goal.title}`} onPress={() => navigation.navigate('GoalMoney', { id: goal.id, amount: fewer.amount })} />
                  : <Button kind="outline" label="Save it for something" onPress={() => navigation.navigate('Goal')} />}
              </View>
            )}
          </View>
        )}

        {categories.length > 0 && (
          <View>
            <SectionTitle title={`Where ${month.name} went`} />
            <T color={palette.muted}>{formatMoney(monthTotal)} in all, bills included</T>
            {shown.map(({ category, spent }) => (
              <View key={category} accessible style={{ gap: 8, paddingVertical: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <T weight={600} style={{ flexShrink: 1 }}>{category}</T>
                  <T weight={600}>{formatMoney(spent)}</T>
                </View>
                <LimitBar used={spent / categories[0].spent} />
              </View>
            ))}
            {categories.length > CATEGORIES_SHOWN && <TextButton label={areAllShown ? 'Show fewer' : `Show all ${categories.length}`} onPress={() => setAreAllShown(!areAllShown)} />}
          </View>
        )}

        {recap.checkedIn > 0 && <Row icon="calendar" title="Last week's recap" detail={weekText(recap.start, recap.end)} onPress={() => navigation.navigate('Recap')} isLast />}
      </View>
    </Screen>
  );
};

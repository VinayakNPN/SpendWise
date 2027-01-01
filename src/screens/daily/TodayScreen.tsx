import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format, isBefore, startOfDay } from 'date-fns';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppStore } from '../../state/AppStore';
import { useCheckInsQuery, useDebtsQuery, useExpensesQuery, useInvestmentsQuery, useNothingSpentMutation, usePaymentQueueQuery, useRecurringPaymentsQuery } from '../../state/queries';
import { useToday } from '../../state/useToday';
import { Button, IconButton, Note, RollingNumber, Row, Screen, T, TextButton, usePalette } from '../../ui';
import { Garland } from '../../ui/Garland';
import { haptics } from '../../ui/haptics';
import { DURATION, move, useLargeText } from '../../ui/motion';
import { SplitSummary } from '../../ui/SplitSummary';
import { Tip } from '../../ui/Tip';
import { lastSevenDays, streakInfo } from '../../utils/streak';
import { biggestRise, comingUp, Upcoming } from '../../utils/today';
import { useFinance } from '../../utils/useFinance';

const UPCOMING_SHOWN = 3;
const LONGEST_BIG_NUMBER = 7; // "₹12,345" is the widest that fits a narrow phone at full size

const UsedBar = ({ used }: { used: number }) => {
  const palette = usePalette();
  const width = useSharedValue(0);
  useEffect(() => { width.value = withTiming(Math.min(1, used), move(DURATION.enter)); }, [used, width]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: width.value }] }));
  return (
    <View style={{ height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: palette.today.track, marginTop: 8 }}>
      <Animated.View style={[{ height: 8, borderRadius: 8, backgroundColor: palette.today.fill, transformOrigin: 'left' }, style]} />
    </View>
  );
};

/** Each kind of payment opens the screen that can change it. */
export const openUpcoming = (navigation: { navigate: (name: string, params?: object) => void }, { kind, key }: Upcoming) =>
  navigation.navigate({ BILL: 'Bill', LOAN: 'Loan', SIP: 'Holding' }[kind], { id: key });

const times = (count: number) => (count === 0 ? 'none' : count === 1 ? 'once' : `${count} times`);

/** The most useful thing to say right now, or nothing. */
const useNudge = ({ takeHome, isBill }: ReturnType<typeof useToday>) => {
  const navigation = useNavigation<any>();
  const { formatMoney } = useFinance();
  const { budget } = useAppStore();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: queue = [] } = usePaymentQueueQuery();

  const receipts = queue.filter((item) => item.status === 'PENDING').length;
  if (receipts > 0) return { title: receipts === 1 ? '1 receipt to check' : `${receipts} receipts to check`, body: 'Look them over once and they count.', onPress: () => navigation.navigate('Receipts') };
  const unconfirmed = expenses.find((expense) => expense.status === 'PENDING');
  if (unconfirmed) return { title: `Is ${unconfirmed.name} right?`, body: `${formatMoney(unconfirmed.amount)}, read from your screenshot.`, onPress: () => navigation.navigate('Receipt', { expenseId: unconfirmed.id }) };
  if (takeHome === 0) return { title: 'Add your take-home pay', body: 'Then this number leaves out rent, bills and investments.', onPress: () => navigation.navigate('Pay') };
  const rise = biggestRise(expenses.filter((expense) => !isBill(expense)), budget.paycheckDate);
  if (!rise) return null;
  return {
    title: `${rise.category} is up ${formatMoney(rise.more)} on last month`,
    body: rise.count > rise.countBefore ? `${times(rise.count)} so far, against ${times(rise.countBefore)} by this day.` : 'You spent more each time, not more often.',
    onPress: () => navigation.navigate('Tabs', { screen: 'Insights' }),
  };
};

export const TodayScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const isLarge = useLargeText();
  const { formatMoney } = useFinance();
  const { data: payments = [] } = useRecurringPaymentsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  const { data: debts = [] } = useDebtsQuery();
  const { data: checkIns = [] } = useCheckInsQuery();
  const { mutate: logNothingSpent } = useNothingSpentMutation();

  const now = new Date();
  const plan = useToday();
  const streak = streakInfo(checkIns, now);
  const nudge = useNudge(plan);
  const upcoming = comingUp(payments, investments, debts, now).slice(0, UPCOMING_SHOWN);

  const isOver = plan.left < 0;
  const figure = Math.abs(plan.left);
  const isBig = formatMoney(figure).length <= LONGEST_BIG_NUMBER;
  const tomorrow = plan.tomorrow === null ? 'Your next pay starts a new month.' : `Tomorrow is ${formatMoney(plan.tomorrow)}.`;
  const usedText = isOver ? tomorrow : `${formatMoney(plan.spentToday)} of today's ${formatMoney(plan.share)} used`;
  const title = isOver ? 'Over today by' : 'You can still spend today';

  const header = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T weight={600} color={palette.today.text} style={{ flex: 1 }}>{format(now, 'EEE d MMM')}</T>
        <IconButton icon="search" label="Search what you logged" end color={palette.today.text} onPress={() => navigation.navigate('Activity')} />
        <View style={{ width: 12 }} />
        <IconButton icon="sliders" label="Settings" end color={palette.today.text} onPress={() => navigation.navigate('Settings')} />
      </View>
      <View accessible accessibilityRole="header" accessibilityLabel={`${title}, ${formatMoney(figure)}. ${usedText}`}>
        <T size={18} weight={600} color={palette.today.text} style={{ marginTop: 8 }}>{title}</T>
        <RollingNumber size={isBig ? 88 : 48} weight={800} color={palette.today.figure} value={figure} format={formatMoney} style={isBig ? { lineHeight: 88, letterSpacing: -3, marginLeft: -4 } : undefined} />
        <UsedBar used={plan.share > 0 ? plan.spentToday / plan.share : plan.spentToday > 0 ? 1 : 0} />
      </View>
      <View style={{ flexDirection: isLarge ? 'column' : 'row', justifyContent: 'space-between', alignItems: isLarge ? 'flex-start' : 'center', columnGap: 12 }}>
        <T color={palette.today.text} style={{ flexShrink: 1 }}>{usedText}</T>
        <TextButton label="See the maths" color={palette.today.text} onPress={() => navigation.navigate('Maths')} />
      </View>
    </>
  );

  const streakText = streak.length === 0
    ? 'Log one thing and the first flower opens.'
    : `${streak.length}-day streak.${streak.isTodayDone ? ' Today is logged.' : ''}`;
  const garland = (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${streakText} Opens your streak`} onPress={() => navigation.navigate('Streak')}>
        <Garland days={lastSevenDays(checkIns, now)} />
      </Pressable>
      <View style={{ alignItems: 'center', paddingHorizontal: 16, marginTop: -12 }}>
        <T weight={600} style={{ textAlign: 'center' }} onPress={() => navigation.navigate('Streak')}>{streakText}</T>
        {!streak.isTodayDone && <TextButton label="I spent nothing today" onPress={() => { haptics.saved(); logNothingSpent(); }} />}
      </View>
    </View>
  );

  const month = plan.cycle.start.getDate() === 1 ? `${format(plan.cycle.start, 'MMMM')}'s` : 'This month\'s';
  return (
    <Screen header={header} headerTone="today" belowHeader={garland}>
      <View style={{ gap: 20 }}>
        <Tip id="Today" />
        {plan.parts && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 }}>
              <T size={18} weight={700}>{month} {formatMoney(plan.takeHome)}</T>
              <T color={palette.muted}>{formatMoney(Math.max(0, plan.leftInCycle))} left to spend</T>
            </View>
            <SplitSummary parts={plan.parts} />
          </View>
        )}
        {nudge && <Note {...nudge} />}
        <View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 }}>
            <T size={18} weight={700}>Coming up</T>
            {upcoming.length > 0 && plan.parts && <T color={palette.muted}>Already set aside</T>}
          </View>
          {upcoming.map((item, index) => (
            <Row
              key={item.key}
              title={item.name}
              detail={isBefore(item.date, startOfDay(now)) ? `Was due ${format(item.date, 'EEE d MMM')}` : format(item.date, 'EEE d MMM')}
              amount={formatMoney(item.amount)}
              isLast={index === upcoming.length - 1}
              onPress={() => openUpcoming(navigation, item)}
            />
          ))}
          {upcoming.length === 0 && (
            <View style={{ gap: 12, marginTop: 4 }}>
              <T color={palette.muted}>Rent, bills and SIPs due in the next 30 days show here.</T>
              <Button kind="outline" label="Add a bill" onPress={() => navigation.navigate('Bill')} />
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
};

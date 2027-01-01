import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { PressableScale } from '../../components/PressableScale';
import { useChangeSipMutation, useDeleteInvestmentMutation, useInvestmentsQuery, useSkipSipMutation } from '../../state/queries';
import type { Investment } from '../../state/types';
import { Button, IconButton, Rise, Screen, T, TextButton, usePalette } from '../../ui';
import { haptics } from '../../ui/haptics';
import { DURATION, move } from '../../ui/motion';
import { dayInMonth, localMonthKey } from '../../utils/dates';
import { currentSipTerms, firstMonthForChange, kindOf, nextInstalment, sipInstalments, valueInvestment } from '../../utils/investments';
import { useFinance } from '../../utils/useFinance';
import { confirmRemove, dayAndMonth, gainText, ordinal, shortDate } from './shared';

const AMOUNT_STEP = 500;
const DEFAULT_SIP = 1000;
const SIP_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

const Stepper = ({ amount, onChange }: { amount: number; onChange: (amount: number) => void }) => {
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const step = (by: number, label: string, sign: string) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => { haptics.tick(); onChange(Math.max(AMOUNT_STEP, amount + by)); }}
      style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: palette.soft, alignItems: 'center', justifyContent: 'center' }}
    >
      <T size={22} weight={700}>{sign}</T>
    </PressableScale>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10 }}>
      <T size={18} weight={600}>Each month</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {step(-AMOUNT_STEP, `Lower by ${AMOUNT_STEP} rupees`, '−')}
        <T size={30} weight={700} style={{ minWidth: 104, textAlign: 'center' }} accessibilityLiveRegion="polite">{formatMoney(amount)}</T>
        {step(AMOUNT_STEP, `Raise by ${AMOUNT_STEP} rupees`, '+')}
      </View>
    </View>
  );
};

const DAY_HEIGHT = 48;

/** Days 1 to 28, which exist in every month. The marker slides to the picked day. */
const DayPicker = ({ day, onChange }: { day: number; onChange: (day: number) => void }) => {
  const palette = usePalette();
  const [cell, setCell] = useState(0);
  const x = ((day - 1) % 7) * cell;
  const y = Math.floor((day - 1) / 7) * DAY_HEIGHT;
  const markerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(x, move(DURATION.change)) }, { translateY: withTiming(y, move(DURATION.change)) }],
  }));
  return (
    <View onLayout={(event) => setCell(event.nativeEvent.layout.width / 7)} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {cell > 0 && <Animated.View key={cell} style={[{ position: 'absolute', width: cell, height: DAY_HEIGHT, borderRadius: 16, backgroundColor: palette.leaf }, markerStyle]} />}
      {SIP_DAYS.map((option) => {
        const selected = option === day;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={`Day ${option}`}
            accessibilityState={{ selected }}
            onPress={() => { if (!selected) { haptics.tick(); onChange(option); } }}
            style={{ width: `${100 / 7}%`, height: DAY_HEIGHT, alignItems: 'center', justifyContent: 'center' }}
          >
            <T weight={selected ? 600 : 500} color={selected ? palette.onLeaf : palette.text} maxFontSizeMultiplier={1.5}>{option}</T>
          </Pressable>
        );
      })}
    </View>
  );
};

/** Amount and date of a SIP. Past instalments are never touched. */
const SipEditor = ({ investment }: { investment: Investment }) => {
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { mutate: changeSip, isPending } = useChangeSipMutation();
  const { mutate: skipSip } = useSkipSipMutation();

  const now = new Date();
  const saved = currentSipTerms(investment, now);
  const isPaused = saved.amount === 0;
  const [amount, setAmount] = useState(saved.amount || investment.monthly_amount || DEFAULT_SIP);
  const [day, setDay] = useState(Math.min(saved.day, 28));
  const isChanged = !isPaused && (amount !== saved.amount || day !== saved.day);

  const upcoming = nextInstalment(investment, now);
  const skippedMonth = (investment.sip_changes ?? []).find((change) => change.type === 'SKIP' && change.month >= localMonthKey(now))?.month;
  const loggedCount = sipInstalments(investment, now).length;

  const startMonth = firstMonthForChange(investment, day, now);
  const [year, month] = startMonth.split('-').map(Number);
  const startsOn = dayInMonth(year, month - 1, day);

  const apply = (newAmount: number) => changeSip({ id: investment.id, month: firstMonthForChange(investment, day, now), amount: newAmount, day });

  const message = () => {
    if (isPaused) return { title: 'This SIP is paused', body: 'Nothing is logged until you resume it.' };
    if (isChanged) return { title: `From ${dayAndMonth(startsOn)}: ${formatMoney(amount)} on the ${ordinal(day)}`, body: loggedCount > 0 ? `${loggedCount === 1 ? 'The instalment already logged stays as it was' : `The ${loggedCount} instalments already logged stay as they were`}.` : 'Nothing has been logged yet.' };
    if (!upcoming) return { title: 'This SIP has ended', body: 'Change the amount or date to start it again.' };
    return { title: `Next: ${formatMoney(upcoming.amount)} on ${dayAndMonth(upcoming.date)}`, body: 'We log it for you on the day.' };
  };
  const { title, body } = message();

  return (
    <View style={{ gap: 12 }}>
      <Stepper amount={amount} onChange={setAmount} />
      <T size={18} weight={600}>Date it leaves your bank</T>
      <DayPicker day={day} onChange={setDay} />
      <View style={{ backgroundColor: palette.soft, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16 }} accessibilityLiveRegion="polite">
        <T size={18} weight={600}>{title}</T>
        <T size={16}>{body}</T>
      </View>
      {isChanged && <Button label="Save change" disabled={isPending} onPress={() => apply(amount)} />}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {isPaused ? <TextButton label="Resume SIP" onPress={() => apply(amount)} /> : (
          <>
            {skippedMonth
              ? <TextButton label="Undo skip" onPress={() => skipSip({ id: investment.id, month: skippedMonth, skipped: false })} />
              : upcoming && <TextButton label="Skip next" onPress={() => skipSip({ id: investment.id, month: localMonthKey(upcoming.date), skipped: true })} />}
            <TextButton label="Pause or stop" onPress={() => apply(0)} />
          </>
        )}
      </View>
      <T size={14} color={palette.muted}>This updates your record only. Change it in your investing app too.</T>
    </View>
  );
};

const Fact = ({ label, value }: { label: string; value: string }) => {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56, gap: 12, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <T color={palette.muted}>{label}</T>
      <T size={18} weight={600}>{value}</T>
    </View>
  );
};

export const HoldingScreen = () => {
  const navigation = useNavigation<any>();
  const { id } = useRoute().params as { id: string };
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { data: investments = [] } = useInvestmentsQuery();
  const { mutate: remove } = useDeleteInvestmentMutation();

  const investment = investments.find((item) => item.id === id);
  if (!investment) return <Screen><IconButton icon="arrow-left" label="Back" onPress={() => navigation.goBack()} /><T>This holding was removed.</T></Screen>;

  const kind = kindOf(investment);
  const valuation = valueInvestment(investment);
  const { matures, paid, valuedOn } = valuation;
  const isMarket = kind === 'FUND' || kind === 'SHARES';

  const figures = [
    { label: 'Put in', value: formatMoney(valuation.invested) },
    { label: valuedOn ? `Worth on ${dayAndMonth(valuedOn)}` : isMarket ? 'Worth' : 'Worth today', value: isMarket && !valuedOn ? 'Not added' : formatMoney(valuation.value) },
  ];
  const header = (
    <>
      <IconButton icon="arrow-left" label="Back" color={palette.onLeaf} onPress={() => navigation.goBack()} />
      <T size={30} weight={700} color={palette.onLeaf}>{investment.name}</T>
      <Rise style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 8, marginTop: 12 }}>
        {figures.map(({ label, value }) => (
          <View key={label}><T size={16} color={palette.onLeaf}>{label}</T><T size={18} weight={600} color={palette.onLeaf}>{value}</T></View>
        ))}
        {(valuedOn || !isMarket) && (
          <View><T size={16} color={palette.onLeaf}>{valuation.value < valuation.invested ? 'Down' : 'Up'}</T><T size={18} weight={600} color={palette.onLeaf}>{gainText(valuation, formatMoney)}</T></View>
        )}
      </Rise>
    </>
  );

  return (
    <Screen header={header}>
      {kind === 'FUND' && <SipEditor key={JSON.stringify(currentSipTerms(investment))} investment={investment} />}
      {!isMarket && <Fact label="Interest a year" value={`${investment.expected_annual_return}%`} />}
      {kind === 'RD' && <Fact label="Each month" value={formatMoney(investment.monthly_amount)} />}
      {paid && <Fact label="Deposits made" value={`${paid.done} of ${paid.total}`} />}
      {matures && <Fact label="Ends on" value={shortDate(matures.on)} />}
      {matures && <Fact label="You get, before tax" value={formatMoney(matures.value)} />}
      {isMarket && <View style={{ marginTop: 12 }}><Button kind="outline" label="Update what it's worth" onPress={() => navigation.navigate('UpdateValues')} /></View>}
      <TextButton
        label={`Remove ${investment.name}`}
        color={palette.down}
        onPress={() => confirmRemove(investment, () => remove(investment.id, { onSuccess: () => navigation.goBack() }))}
      />
    </Screen>
  );
};

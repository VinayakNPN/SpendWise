import React, { useRef } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAppStore } from '../../state/AppStore';
import { useCheckInsQuery, useExpensesQuery, useInvestmentsQuery } from '../../state/queries';
import { useToday } from '../../state/useToday';
import { Button, IconButton, Rise, Screen, T, usePalette } from '../../ui';
import { BarChart } from '../../ui/BarChart';
import { useLargeText } from '../../ui/motion';
import { sharePicture } from '../../ui/sharePicture';
import { useSnackbar } from '../../ui/Snackbar';
import { weekRecap } from '../../utils/insights';
import { useFinance } from '../../utils/useFinance';
import { weekText } from './shared';

/** Last week in four facts. Opens only when it is asked for. */
export const RecapScreen = () => {
  const navigation = useNavigation();
  const palette = usePalette();
  const isLarge = useLargeText();
  const showMessage = useSnackbar();
  const { formatMoney } = useFinance();
  const { budget, preferences } = useAppStore();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: checkIns = [] } = useCheckInsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  const { isBill, spend } = useToday();
  const picture = useRef<View>(null);

  const week = weekRecap(expenses, isBill, checkIns, investments, spend, budget.paycheckDate);
  const difference = week.allowed - week.spent;
  const dayCount = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;
  const facts = [
    ...(week.biggest.spent > 0 ? [{ label: 'Biggest day', value: `${format(week.biggest.date, 'EEEE')}, ${formatMoney(week.biggest.spent)}`, detail: week.biggest.biggest }] : []),
    { label: 'Nothing spent', value: dayCount(week.nothingSpent) },
    ...(week.invested > 0 ? [{ label: 'Invested', value: formatMoney(week.invested) }] : []),
    { label: 'Days checked in', value: `${week.checkedIn} of 7` },
  ];
  const name = preferences.name?.trim();
  const ink = palette.onLeaf;

  const share = () => sharePicture(picture, 'Share your week').catch(() => showMessage({ text: 'The picture could not be made. Try again.' }));
  const footer = (
    <>
      <Button kind="marigold" label="Done" onPress={() => navigation.goBack()} />
      <Button kind="outlineOnLeaf" label="Share without amounts" onPress={share} />
    </>
  );
  return (
    <Screen tone="leaf" footer={footer} footerTone="leaf">
      <IconButton icon="x" label="Close" color={ink} onPress={() => navigation.goBack()} />
      <T size={18} weight={600} color={ink}>{name ? `${name}'s week` : 'Your week'}, {weekText(week.start, week.end)}</T>
      <Rise>
        <T size={48} weight={800} color={ink} style={{ marginTop: 8 }} maxFontSizeMultiplier={1.3}>{formatMoney(Math.abs(difference))} {difference < 0 ? 'over' : 'under'} your plan</T>
        <T size={18} color={ink} style={{ marginTop: 8 }}>You spent {formatMoney(week.spent)}. Your plan allowed {formatMoney(week.allowed)}.</T>
      </Rise>
      <View style={{ marginTop: 20, marginBottom: 12 }}>
        <BarChart
          bars={week.days.map((day) => ({ key: day.key, label: format(day.date, 'EEEEE'), value: day.spent }))}
          selected={week.days.indexOf(week.biggest)}
          onSelect={() => {}}
          summary={`Spending by day. ${week.days.map((day) => `${format(day.date, 'EEEE')} ${formatMoney(day.spent)}`).join(', ')}.`}
          isFirstLook
        />
      </View>
      {facts.map(({ label, value, detail }, index) => (
        <View key={label} accessible style={{ flexDirection: isLarge ? 'column' : 'row', justifyContent: 'space-between', gap: isLarge ? 4 : 12, minHeight: 56, alignItems: isLarge ? 'flex-start' : 'center', paddingVertical: 8, borderBottomWidth: index === facts.length - 1 ? 0 : 1, borderBottomColor: 'rgba(255,255,255,0.24)' }}>
          <T color={ink}>{label}</T>
          <View style={{ alignItems: isLarge ? 'flex-start' : 'flex-end', flexShrink: 1 }}>
            <T weight={600} color={ink}>{value}</T>
            {detail ? <T size={14} color={ink}>Mostly {detail}</T> : null}
          </View>
        </View>
      ))}

      {/* The shared picture is drawn off screen, and never holds an amount */}
      <View style={{ position: 'absolute', left: -2000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View ref={picture} collapsable={false} style={{ width: 360, padding: 32, gap: 12, backgroundColor: palette.leaf }}>
          <T size={18} weight={600} color={ink} allowFontScaling={false}>My week, {weekText(week.start, week.end)}</T>
          <T size={48} weight={800} color={palette.marigold} allowFontScaling={false}>{week.checkedIn} of 7 days</T>
          <T size={18} color={ink} allowFontScaling={false}>I know where my money went. {week.nothingSpent > 0 ? `${dayCount(week.nothingSpent)} with nothing spent` : 'Every spend is written down'}{difference >= 0 ? ', and the week stayed under plan' : ''}.</T>
        </View>
      </View>
    </Screen>
  );
};

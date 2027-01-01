import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { differenceInCalendarDays } from 'date-fns';
import { PressableScale } from '../../components/PressableScale';
import { useAppStore } from '../../state/AppStore';
import { useAccountsQuery, useDebtsQuery, useExpensesQuery, useGoalsQuery, useInvestmentsQuery } from '../../state/queries';
import type { Investment } from '../../state/types';
import { Button, Rise, Screen, SplitBar, T, TextButton, usePalette } from '../../ui';
import { calculateNetWorth } from '../../utils/finance';
import { currentSipTerms, kindOf, valueInvestment, Valuation } from '../../utils/investments';
import { computeDynamicPFBalance, epfRate } from '../../utils/pfCalculator';
import { useFinance } from '../../utils/useFinance';
import { dayAndMonth, gainText, KIND_COLOR, ordinal, shortDate } from './shared';

type Line = { key: string; color: string; name: string; detail: string; amount: number; note: string; noteColor?: string; onPress: () => void };

const ENDING_SOON_DAYS = 60;

export const InvestScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { preferences } = useAppStore();
  const { data: investments = [] } = useInvestmentsQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: goals = [] } = useGoalsQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: debts = [] } = useDebtsQuery();

  const describe = (investment: Investment, valuation: Valuation): Omit<Line, 'key' | 'color' | 'name' | 'amount' | 'onPress'> => {
    const kind = kindOf(investment);
    const { matures, paid, valuedOn } = valuation;
    if (kind === 'FD' && matures) return { detail: `${investment.expected_annual_return}%, ends ${shortDate(matures.on)}`, note: `${formatMoney(matures.value)} at end` };
    if (kind === 'RD' && paid) return { detail: `${investment.expected_annual_return}%, ${formatMoney(investment.monthly_amount)} a month`, note: `${paid.done} of ${paid.total} paid` };
    const terms = currentSipTerms(investment);
    const sip = kind === 'FUND' && terms.amount > 0 ? `${formatMoney(terms.amount)} on the ${ordinal(terms.day)}` : null;
    if (!valuedOn) return { detail: sip ?? 'Value not added yet', note: 'Add its worth' };
    return {
      detail: sip ? `${sip}, worth on ${dayAndMonth(valuedOn)}` : `Worth on ${dayAndMonth(valuedOn)}`,
      note: gainText(valuation, formatMoney),
      noteColor: valuation.value < valuation.invested ? palette.down : palette.up,
    };
  };

  const holdings = investments.map((investment) => ({ investment, kind: kindOf(investment), valuation: valueInvestment(investment) }));
  const lines: Line[] = holdings.map(({ investment, kind, valuation }) => ({
    key: investment.id, color: KIND_COLOR[kind], name: investment.name, amount: valuation.value,
    onPress: () => navigation.navigate('Holding', { id: investment.id }),
    ...describe(investment, valuation),
  }));

  if (preferences.pfConfig) {
    const { rate, isEstimate } = epfRate();
    lines.push({
      key: 'pf', color: KIND_COLOR.PF, name: 'Provident fund', amount: computeDynamicPFBalance(preferences.pfConfig).currentBalance,
      detail: isEstimate ? `${rate}%, estimate until declared` : `${rate}%`,
      note: `+${formatMoney(preferences.pfConfig.monthlyContribution)} a month`,
      onPress: () => navigation.navigate('AddInvestment', { kind: 'PF' }),
    });
  }
  lines.sort((a, b) => b.amount - a.amount);

  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const market = holdings.filter(({ kind }) => kind === 'FUND' || kind === 'SHARES');
  const marketShare = total > 0 ? Math.round((market.reduce((sum, { valuation }) => sum + valuation.value, 0) / total) * 100) : 0;
  const { netWorth } = calculateNetWorth(accounts, goals, investments, [], expenses, preferences, debts);

  const endingSoon = holdings
    .filter(({ valuation }) => valuation.matures)
    .map(({ investment, valuation }) => ({ investment, ...valuation.matures!, daysLeft: differenceInCalendarDays(valuation.matures!.on, new Date()) }))
    .filter(({ daysLeft }) => daysLeft >= 0 && daysLeft <= ENDING_SOON_DAYS)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];

  const header = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, minHeight: 48 }}>
        <T size={18} weight={600} color={palette.onHeader} style={{ flex: 1 }}>You've invested</T>
        {market.length > 0 && <TextButton label="Update values" color={palette.onHeader} onPress={() => navigation.navigate('UpdateValues')} />}
        {lines.length > 0 && <TextButton label="Add" color={palette.onHeader} onPress={() => navigation.navigate('AddInvestment')} />}
      </View>
      <Rise><T size={56} weight={800} color={palette.onHeader} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(total)}</T></Rise>
      {total > 0 && (
        <View style={{ marginTop: 10, gap: 10 }}>
          <SplitBar parts={lines} />
          <T color={palette.onHeader}>{100 - marketShare}% earns interest. {marketShare}% moves with the market.</T>
        </View>
      )}
    </>
  );

  return (
    <Screen header={header}>
      {lines.length === 0 ? (
        <Rise style={{ gap: 12, paddingTop: 20 }}>
          <T size={24} weight={800}>Nothing here yet</T>
          <T color={palette.muted}>Add your PF, deposits, funds and shares to see them in one place. It is a record only, so nothing is bought or sold.</T>
          <Button kind="marigold" label="Add the first one" onPress={() => navigation.navigate('AddInvestment')} />
        </Rise>
      ) : lines.map((line, index) => (
        <Rise key={line.key} delay={Math.min(index, 6) * 50}>
          <PressableScale
            accessibilityRole="button"
            onPress={line.onPress}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: palette.line }}
          >
            <View style={{ width: 14, height: 14, backgroundColor: line.color }} />
            <View style={{ flex: 1 }}>
              <T size={18} weight={700}>{line.name}</T>
              <T size={15} color={palette.muted}>{line.detail}</T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T size={18} weight={700}>{formatMoney(line.amount)}</T>
              <T size={15} weight={600} color={line.noteColor ?? palette.muted}>{line.note}</T>
            </View>
          </PressableScale>
        </Rise>
      ))}

      {endingSoon && (
        <Rise delay={300} style={{ backgroundColor: palette.marigold, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 18, marginTop: 16 }}>
          <T size={19} weight={800} color={palette.onMarigold}>
            {endingSoon.investment.name} ends {endingSoon.daysLeft === 0 ? 'today' : `in ${endingSoon.daysLeft} ${endingSoon.daysLeft === 1 ? 'day' : 'days'}`}
          </T>
          <T size={16} color={palette.onMarigold}>Decide what the {formatMoney(endingSoon.value)} does next.</T>
        </Rise>
      )}

      <PressableScale
        accessibilityRole="button"
        onPress={() => navigation.navigate('NetWorthBreakdown')}
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 60, marginTop: 8 }}
      >
        <T size={18} weight={700}>Net worth</T>
        <T size={18} weight={700}>{formatMoney(netWorth)}</T>
      </PressableScale>
    </Screen>
  );
};

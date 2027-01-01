import React from 'react';
import { View } from 'react-native';
import { useFinance } from '../utils/useFinance';
import { useLargeText } from './motion';
import { SplitBar, T, usePalette } from './index';

export type Split = { bills: number; invest: number; goals: number; own: number; spend: number };

/** On Today, the user's own parts count with the bills: both are spoken for. */
type Shown = Omit<Split, 'own'>;
const LABELS: [keyof Shown, string][] = [['bills', 'Bills'], ['invest', 'Invest'], ['goals', 'Goals'], ['spend', 'Spend']];

/** Where the month's pay goes: one bar and its four amounts. */
export const SplitSummary = ({ parts: { own, ...rest } }: { parts: Split }) => {
  const parts: Shown = { ...rest, bills: rest.bills + own };
  const palette = usePalette();
  const isLarge = useLargeText();
  const { formatMoney } = useFinance();
  return (
    <View style={{ gap: 12 }}>
      <SplitBar parts={LABELS.map(([key]) => ({ key, amount: parts[key], color: palette.split[key] }))} />
      <View style={{ flexDirection: isLarge ? 'column' : 'row', justifyContent: 'space-between', gap: 8 }}>
        {LABELS.map(([key, label]) => (
          <View key={key} accessible>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: palette.split[key] }} />
              <T size={14}>{label}</T>
            </View>
            <T weight={600}>{formatMoney(Math.max(0, parts[key]))}</T>
          </View>
        ))}
      </View>
    </View>
  );
};

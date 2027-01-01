import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useAppStore } from '../../state/AppStore';
import { useCategoriesQuery } from '../../state/queries';
import type { BudgetSplit } from '../../state/types';
import { useSaveSplit } from '../../state/useSaveSplit';
import { useToday } from '../../state/useToday';
import { Button, PageTitle, Screen, T, usePalette, RollingNumber } from '../../ui';
import { haptics } from '../../ui/haptics';
import { leftToSpend, SplitEditor } from '../../ui/SplitEditor';
import { useFinance } from '../../utils/useFinance';

/** Changes how the month's pay is shared out. */
export const SplitScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { budget } = useAppStore();
  const { data: categories = [] } = useCategoriesQuery();
  const { takeHome, committed } = useToday();
  const saveSplit = useSaveSplit();
  const [split, setSplit] = useState<BudgetSplit>(() => ({
    bills: Math.max(budget.split?.bills ?? 0, committed.bills),
    invest: Math.max(budget.split?.invest ?? 0, committed.invest),
    goals: Math.max(budget.split?.goals ?? 0, committed.goals),
    own: budget.split?.own ?? [],
  }));
  const spend = leftToSpend(takeHome, split);

  const save = () => {
    saveSplit(split);
    haptics.saved();
    navigation.goBack();
  };
  const footer = (
    <>
      <T size={18} weight={600} color={palette.onMarigold}>{spend < 0 ? 'More than your pay by' : 'Left to spend each month'}</T>
      <RollingNumber size={48} weight={800} color={palette.onMarigold} duration={200} value={Math.abs(spend)} format={formatMoney} />
      <Button kind="onMarigold" label="Save" disabled={spend < 0} onPress={save} />
    </>
  );
  return (
    <Screen footer={footer} footerTone="marigold">
      <PageTitle icon="x" title="Give every part of it a job" detail={`${formatMoney(takeHome)} a month`} onBack={() => navigation.goBack()} />
      <SplitEditor takeHome={takeHome} split={split} committed={committed} billNames={categories.filter((category) => category.is_fixed).map(({ name }) => name)} onChange={setSplit} />
    </Screen>
  );
};

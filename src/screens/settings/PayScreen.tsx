import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAppStore } from '../../state/AppStore';
import { useIncomesQuery } from '../../state/queries';
import { Row, SectionTitle, T, usePalette } from '../../ui';
import { FormScreen } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { DayPicker, MoneyField } from '../../ui/inputs';
import { toNumber } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';
import { ordinal } from '../invest/shared';

/** What lands in the bank, when, and everything else that comes in. */
export const PayScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney, groupDigits } = useFinance();
  const { budget, setBudget } = useAppStore();
  const { data: incomes = [] } = useIncomesQuery();

  const [pay, setPay] = useState(budget.monthlyIncome ? groupDigits(String(budget.monthlyIncome)) : '');
  const [limit, setLimit] = useState(groupDigits(String(budget.monthlyLimit)));
  const [day, setDay] = useState(budget.paycheckDate ?? 1);
  const [isTried, setIsTried] = useState(false);
  const hasPay = toNumber(pay) > 0 || incomes.some((income) => income.is_recurring);
  const problem = !hasPay && toNumber(limit) <= 0 ? 'Add your pay, or how much you want to spend in a month' : null;

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    setBudget({ ...budget, monthlyIncome: toNumber(pay) || undefined, paycheckDate: day, monthlyLimit: toNumber(limit) || budget.monthlyLimit });
    haptics.saved();
    navigation.goBack();
  };
  return (
    <FormScreen title="Your pay" detail="What reaches your bank. PF is already cut before that." problem={isTried ? problem : null} action="Save" onAction={save}>
      <MoneyField label="Take-home each month" value={pay} onChange={setPay} />
      {!hasPay && <MoneyField label="Or a spending limit" hint="If you would rather not enter your pay" value={limit} onChange={setLimit} />}
      <View style={{ marginTop: 20, gap: 8 }}>
        <T size={18} weight={600}>It lands on the {ordinal(day)}</T>
        <DayPicker day={day} days={31} onChange={setDay} />
        {day > 28 && <T color={palette.muted}>In shorter months, your month starts on the last day.</T>}
      </View>
      <View style={{ marginTop: 20 }}>
        <SectionTitle title="Other income" action="Add" onAction={() => navigation.navigate('Income')} />
        {incomes.map((income) => (
          <Row key={income.id} title={income.source} detail={income.is_recurring ? 'Every month' : format(new Date(income.date), 'd MMM yyyy')} amount={formatMoney(income.amount)} onPress={() => navigation.navigate('Income', { id: income.id })} />
        ))}
        <Row icon="globe" title="Money from abroad" detail="Dollars, euros, pounds or dirhams, at the day's rate" onPress={() => navigation.navigate('Income', { abroad: true })} isLast />
      </View>
    </FormScreen>
  );
};

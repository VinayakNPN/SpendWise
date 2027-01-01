import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAddIncomeMutation, useDeleteIncomeMutation, useIncomesQuery, useUpdateIncomeMutation } from '../../state/queries';
import type { Income } from '../../state/types';
import { Field, T } from '../../ui';
import { AbroadFields, abroadTotal, emptyAbroad } from '../../ui/AbroadFields';
import { confirmDelete, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { DateField, MoneyField, Segments, ToggleRow } from '../../ui/inputs';
import { CURRENCIES, toNumber } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';

const IncomeForm = ({ income, startsAbroad }: { income?: Income; startsAbroad: boolean }) => {
  const navigation = useNavigation();
  const { currency: home, symbol, formatMoney, groupDigits } = useFinance();
  const { mutate: add, isPending } = useAddIncomeMutation();
  const { mutate: update } = useUpdateIncomeMutation();
  const { mutate: remove } = useDeleteIncomeMutation();

  const [from, setFrom] = useState<'home' | 'abroad'>(startsAbroad ? 'abroad' : 'home');
  const [source, setSource] = useState(income?.source ?? '');
  const [amount, setAmount] = useState(income ? groupDigits(String(Math.round(income.amount))) : '');
  const [abroad, setAbroad] = useState(() => emptyAbroad(home));
  const [date, setDate] = useState(() => (income ? new Date(income.date) : new Date()));
  const [isMonthly, setIsMonthly] = useState(income?.is_recurring ?? false);
  const [isTried, setIsTried] = useState(false);

  const isAbroad = from === 'abroad';
  const total = isAbroad ? abroadTotal(abroad) : toNumber(amount);
  const problem = !source.trim() ? 'Say who it is from, like Rent or a client'
    : isAbroad && toNumber(abroad.amount) <= 0 ? 'Add what they paid'
      : isAbroad && total <= 0 ? 'Add the rate, or what reached your bank'
        : total <= 0 ? 'Add the amount' : null;

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    const notes = isAbroad
      ? `${CURRENCIES[abroad.currency].symbol}${abroad.amount}${toNumber(abroad.rate) > 0 ? ` at ${symbol}${abroad.rate}` : ''}, ${format(date, 'd MMM yyyy')}`
      : income?.notes;
    const details = { source: source.trim(), amount: total, date: date.toISOString(), is_recurring: isMonthly, notes };
    if (income) update({ id: income.id, patch: details });
    else add(details);
    haptics.saved();
    navigation.goBack();
  };
  return (
    <FormScreen
      title={income ? income.source : 'Add other income'}
      detail={income?.notes ?? 'Counts with your pay in the month it lands'}
      problem={isTried ? problem : null}
      action="Save"
      isBusy={isPending}
      onAction={save}
      deleteLabel={`Delete ${income?.source}`}
      onDelete={income && (() => confirmDelete(income.source, 'Your plan stops counting it.', () => { remove(income.id); navigation.goBack(); }))}
      footerNote={isAbroad && total > 0 ? (
        <View accessible>
          <T size={18} weight={600}>Counts as income</T>
          <T size={30} weight={800} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{formatMoney(total)}</T>
          <T>This rate is saved. Later changes won't touch it.</T>
        </View>
      ) : undefined}
    >
      {!income && <View style={{ marginBottom: 8 }}><Segments options={[{ id: 'home', label: `In ${home}` }, { id: 'abroad', label: 'From abroad' }]} selected={from} onPick={setFrom} /></View>}
      <Field label="From" placeholder={isAbroad ? 'Client' : 'Flat rent'} value={source} onChangeText={setSource} maxLength={40} />
      {isAbroad ? <AbroadFields value={abroad} onChange={setAbroad} /> : <MoneyField label="Amount" value={amount} onChange={setAmount} />}
      <DateField label={isMonthly ? 'Starting' : 'Landed on'} value={date} maximumDate={isMonthly ? undefined : new Date()} onChange={setDate} />
      <ToggleRow title="It comes every month" detail="Counted each month until you turn this off" value={isMonthly} onChange={setIsMonthly} isLast />
    </FormScreen>
  );
};

/** Adds income besides the main pay, in this currency or another, or changes the one given by id. */
export const IncomeScreen = () => {
  const { id, abroad } = (useRoute().params ?? {}) as { id?: string; abroad?: boolean };
  const { data: incomes = [] } = useIncomesQuery();
  const [income] = useState(() => incomes.find((item) => item.id === id));
  return id && !income ? <Gone what="income" /> : <IncomeForm income={income} startsAbroad={Boolean(abroad)} />;
};

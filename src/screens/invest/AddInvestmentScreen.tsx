import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAppStore } from '../../state/AppStore';
import { useAddInvestmentMutation } from '../../state/queries';
import type { Investment } from '../../state/types';
import { Button, Chip, Field, IconButton, Screen, T, usePalette } from '../../ui';
import { InvestmentKind, valueInvestment } from '../../utils/investments';
import { computeDynamicPFBalance, epfRate } from '../../utils/pfCalculator';
import { useFinance } from '../../utils/useFinance';
import { DATE_FORMAT, gainText, parseDate, shortDate, toNumber } from './shared';

type Kind = InvestmentKind | 'PF';
type FieldName = 'amount' | 'day' | 'put' | 'worth' | 'rate' | 'months' | 'date';
type FieldSpec = { name: FieldName; label: string; hint?: string; optional?: boolean };

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'FUND', label: 'Mutual fund' }, { kind: 'SHARES', label: 'Shares' }, { kind: 'FD', label: 'FD' }, { kind: 'RD', label: 'RD' }, { kind: 'PF', label: 'PF' },
];

const FIELDS: Record<Kind, FieldSpec[]> = {
  FUND: [
    { name: 'amount', label: 'SIP each month', hint: 'Leave empty if there is none', optional: true },
    { name: 'day', label: 'Date it leaves, 1 to 28' },
    { name: 'put', label: 'Put in so far', optional: true },
    { name: 'worth', label: 'Worth now', optional: true },
  ],
  SHARES: [{ name: 'put', label: 'You paid in all' }, { name: 'worth', label: 'Worth now', optional: true }],
  FD: [{ name: 'put', label: 'Amount' }, { name: 'rate', label: 'Interest, % a year' }, { name: 'months', label: 'For how many months' }, { name: 'date', label: 'Opened on' }],
  RD: [{ name: 'amount', label: 'Each month' }, { name: 'rate', label: 'Interest, % a year' }, { name: 'months', label: 'For how many months' }, { name: 'date', label: 'First deposit on' }],
  PF: [{ name: 'amount', label: 'Goes in each month' }, { name: 'put', label: 'Balance now, if known', optional: true }],
};

const NOTES: Record<Kind, string> = {
  FUND: 'We log each SIP on its date. You can change the amount or date later.',
  SHARES: 'Your broker app shows both figures. Update the worth about once a month.',
  FD: 'Log it once. We work out the interest until it ends.',
  RD: 'Log it once. We count each deposit on its date.',
  PF: 'Count your share and your employer\'s, as on your payslip. We add it every month with interest.',
};

const MONEY_FIELDS: FieldName[] = ['amount', 'put', 'worth'];
const PF_CONTRIBUTION_DAY = 7;

/** Returns what is wrong in plain words, or null when everything can be saved. */
const findProblem = (kind: Kind, name: string, values: Record<FieldName, string>): string | null => {
  if (kind !== 'PF' && !name.trim()) return 'Give it a name.';
  const needsDay = kind === 'FUND' && toNumber(values.amount) > 0;
  for (const field of FIELDS[kind]) {
    if (field.optional || field.name === 'date' || (field.name === 'day' && !needsDay)) continue;
    if (toNumber(values[field.name]) <= 0) return `Fill in "${field.label.replace('', '')}".`;
  }
  if (needsDay && toNumber(values.day) > 28) return 'Pick a date from 1 to 28, so it exists in every month.';
  if (kind === 'FUND' && !needsDay && toNumber(values.put) <= 0) return 'Add a monthly SIP or what you have put in so far.';
  if (kind === 'FD' || kind === 'RD') {
    if (toNumber(values.rate) > 20) return 'That interest rate looks too high. Check it once.';
    if (!Number.isInteger(toNumber(values.months)) || toNumber(values.months) > 240) return 'Months should be a whole number, up to 240.';
    if (!parseDate(values.date)) return 'Write the date as day/month/year, like 05/01/2027.';
  }
  return null;
};

const buildInvestment = (kind: InvestmentKind, name: string, values: Record<FieldName, string>): Omit<Investment, 'id'> => {
  const isDeposit = kind === 'FD' || kind === 'RD';
  const startDate = (isDeposit ? parseDate(values.date) : null) ?? new Date();
  return {
    name: name.trim(),
    type: kind === 'FUND' ? 'SIP' : kind === 'SHARES' ? 'Stocks' : kind,
    monthly_amount: kind === 'FUND' || kind === 'RD' ? toNumber(values.amount) : 0,
    invested_amount: kind === 'RD' ? null : toNumber(values.put),
    current_value: !isDeposit && values.worth ? toNumber(values.worth) : null,
    startDate: startDate.toISOString(),
    tenureMonths: isDeposit ? toNumber(values.months) : 0,
    expected_annual_return: isDeposit ? toNumber(values.rate) : 0,
    compounding_frequency: 'quarterly',
    step_up_enabled: false, step_up_rate: 0, step_up_frequency: 12,
    sip_day: kind === 'FUND' ? toNumber(values.day) || 1 : startDate.getDate(),
  };
};

export const AddInvestmentScreen = () => {
  const navigation = useNavigation<any>();
  const params = (useRoute().params ?? {}) as { kind?: Kind; name?: string };
  const palette = usePalette();
  const { formatMoney, groupDigits, symbol } = useFinance();
  const { preferences, setPreferences } = useAppStore();
  const { mutate: addInvestment, isPending } = useAddInvestmentMutation();

  const pf = preferences.pfConfig;
  const [kind, setKind] = useState<Kind>(params.kind ?? 'FUND');
  const [name, setName] = useState(params.name ?? '');
  const [showProblem, setShowProblem] = useState(false);
  const emptyValues: Record<FieldName, string> = { amount: '', day: '', put: '', worth: '', rate: '', months: '', date: format(new Date(), DATE_FORMAT) };
  const pfValues: Record<FieldName, string> = {
    ...emptyValues,
    amount: pf ? groupDigits(String(pf.monthlyContribution)) : '',
    put: pf ? groupDigits(String(computeDynamicPFBalance(pf).currentBalance)) : '',
  };
  const [values, setValues] = useState(params.kind === 'PF' ? pfValues : emptyValues);

  const chooseKind = (next: Kind) => {
    setKind(next);
    setShowProblem(false);
    setValues(next === 'PF' ? pfValues : emptyValues);
  };
  const setValue = (field: FieldName, text: string) =>
    setValues((current) => ({ ...current, [field]: MONEY_FIELDS.includes(field) ? groupDigits(text) : field === 'date' ? text : text.replace(/[^0-9.]/g, '').slice(0, 5) }));

  const problem = findProblem(kind, name, values);
  // Entering a balance restarts the PF record from today, so past months are not added again
  const pfConfig = { initialBalance: toNumber(values.put), monthlyContribution: toNumber(values.amount), contributionDay: pf?.contributionDay ?? PF_CONTRIBUTION_DAY, setupDate: new Date().toISOString() };

  const save = () => {
    if (problem) { setShowProblem(true); return; }
    if (kind === 'PF') {
      setPreferences({ ...preferences, pfConfig });
      navigation.goBack();
      return;
    }
    addInvestment(buildInvestment(kind, name, values), { onSuccess: () => navigation.goBack() });
  };

  const summary = () => {
    if (kind === 'PF') {
      const inAYear = new Date();
      inAYear.setFullYear(inAYear.getFullYear() + 1);
      const { rate } = epfRate();
      const { currentBalance, interest } = computeDynamicPFBalance(pfConfig, inAYear);
      return { title: 'In a year, about', amount: currentBalance, note: `${formatMoney(interest)} of it is interest, if the rate stays ${rate}%` };
    }
    const valuation = valueInvestment({ id: '', ...buildInvestment(kind, name, values) });
    if (valuation.matures) {
      const added = kind === 'RD' ? toNumber(values.amount) * toNumber(values.months) : valuation.invested;
      return { title: `On ${shortDate(valuation.matures.on)} you get`, amount: valuation.matures.value, note: `${formatMoney(valuation.matures.value - added)} of it is interest, before tax` };
    }
    return { title: 'Worth now', amount: valuation.value, note: valuation.valuedOn ? gainText(valuation, formatMoney) : 'Add its worth to see the gain or loss' };
  };
  const { title, amount, note } = summary();

  const footer = (
    <>
      {problem ? (
        <T color={palette.onLeaf} accessibilityLiveRegion="polite">{showProblem ? problem : NOTES[kind]}</T>
      ) : (
        <View>
          <T size={18} weight={600} color={palette.onLeaf}>{title}</T>
          <T size={48} weight={800} color={palette.onLeaf} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(amount)}</T>
          <T color={palette.onLeaf}>{note}</T>
        </View>
      )}
      <Button kind="marigold" label="Save" disabled={isPending} onPress={save} />
    </>
  );

  return (
    <Screen footer={footer} footerTone="leaf">
      <IconButton icon="x" label="Close" onPress={() => navigation.goBack()} />
      <T size={30} weight={700}>Add an investment</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, marginBottom: 8 }}>
        {KINDS.map((option) => <Chip key={option.kind} label={option.label} selected={kind === option.kind} onPress={() => chooseKind(option.kind)} />)}
      </View>
      {kind !== 'PF' && <Field label="Name" placeholder={kind === 'SHARES' ? 'Infosys' : kind === 'FUND' ? 'Nifty 50' : `HDFC ${kind}`} value={name} onChangeText={setName} maxLength={40} />}
      {FIELDS[kind].filter((field) => field.name !== 'day' || toNumber(values.amount) > 0).map((field) => (
        <Field
          key={field.name}
          label={MONEY_FIELDS.includes(field.name) ? `${field.label}, ${symbol}` : field.label}
          hint={field.hint}
          value={values[field.name]}
          onChangeText={(text) => setValue(field.name, text)}
          keyboardType={field.name === 'date' ? 'numbers-and-punctuation' : 'decimal-pad'}
          placeholder={field.name === 'date' ? '05/01/2027' : '0'}
        />
      ))}
      {!problem && <T size={16} color={palette.muted} style={{ marginTop: 14 }}>{NOTES[kind]}</T>}
    </Screen>
  );
};

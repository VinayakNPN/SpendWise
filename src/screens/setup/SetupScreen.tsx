import React, { useCallback, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { differenceInCalendarDays } from 'date-fns';
import { useAppStore } from '../../state/AppStore';
import { useAddIncomeMutation, useCategoriesQuery, useUpdateCategoryMutation } from '../../state/queries';
import type { BudgetSplit, CurrencyCode, HelpTopic } from '../../state/types';
import { useSaveSplit } from '../../state/useSaveSplit';
import { Button, Field, IconButton, Rise, RollingNumber, Screen, SplitBar, T, TextButton, usePalette } from '../../ui';
import { Abroad, AbroadFields, abroadTotal, emptyAbroad } from '../../ui/AbroadFields';
import { haptics } from '../../ui/haptics';
import { Choice, DayPicker, MoneyField, ToggleRow } from '../../ui/inputs';
import { SPLIT_ON_MARIGOLD } from '../../ui/palette';
import { leftToSpend, SplitEditor } from '../../ui/SplitEditor';
import { getBudgetCycle } from '../../utils/finance';
import { CURRENCIES, toNumber } from '../../utils/money';
import { fitLimits, suggestSplit } from '../../utils/plan';
import { useFinance } from '../../utils/useFinance';
import { ordinal } from '../invest/shared';
import { currencyOptions } from '../settings/ProfileScreen';

const TOPICS: { id: HelpTopic; label: string }[] = [
  { id: 'less', label: 'Stop running out before payday' },
  { id: 'see', label: 'See where it all goes' },
  { id: 'invest', label: 'Invest every month' },
  { id: 'save', label: 'Save for something big' },
  { id: 'loan', label: 'Clear a loan' },
];
const NOTHING_SET_ASIDE = { bills: 0, invest: 0, goals: 0 };
/** A month's spending to start from when someone would rather not say what they earn. */
const STARTING_LIMIT: Record<CurrencyCode, number> = { INR: 30000, USD: 2000, EUR: 2000, GBP: 1800, AED: 6000 };
const QUESTIONS = 4;

const Dots = ({ step }: { step: number }) => {
  const palette = usePalette();
  return (
    <View accessible accessibilityLabel={`Question ${step + 1} of ${QUESTIONS}`} style={{ flexDirection: 'row', gap: 8 }}>
      {Array.from({ length: QUESTIONS }, (_, index) => <View key={index} style={{ width: index === step ? 24 : 8, height: 8, borderRadius: 8, backgroundColor: palette.onMarigold, opacity: index <= step ? 1 : 0.3 }} />)}
    </View>
  );
};

/** Four questions and the number they lead to. Back keeps every answer, and Skip fills in the rest. */
export const SetupScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { budget, setBudget, preferences, setPreferences } = useAppStore();
  const { data: categories = [] } = useCategoriesQuery();
  const { mutate: updateCategory } = useUpdateCategoryMutation();
  const { mutate: addIncome } = useAddIncomeMutation();
  const saveSplit = useSaveSplit();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(preferences.name ?? '');
  const [helpWith, setHelpWith] = useState<HelpTopic[]>(preferences.helpWith ?? []);
  const [pay, setPay] = useState('');
  const [payday, setPayday] = useState(1);
  const [hasAbroad, setHasAbroad] = useState(false);
  const [abroad, setAbroad] = useState<Abroad>(() => emptyAbroad(preferences.currency));
  const [chosenSplit, setChosenSplit] = useState<BudgetSplit | null>(null);
  const [isTried, setIsTried] = useState(false);

  const fromAbroad = hasAbroad ? abroadTotal(abroad) : 0;
  const total = toNumber(pay) + fromAbroad;
  const split = chosenSplit ?? suggestSplit(total, helpWith);
  const spend = leftToSpend(total, split);
  const cycle = getBudgetCycle(payday);
  const aDay = Math.floor(Math.max(0, spend) / (differenceInCalendarDays(cycle.end, cycle.start) + 1));
  const problem = step === 2 && total <= 0 ? 'Add what you are paid, or tap Skip'
    : step === 2 && hasAbroad && fromAbroad <= 0 ? 'Add the amount from abroad and its rate, or turn it off' : null;

  const pickCurrency = (currency: CurrencyCode) => {
    setPreferences({ ...preferences, currency });
    setAbroad(emptyAbroad(currency));
  };
  const go = (to: number) => { setIsTried(false); setStep(to); };
  const next = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    go(step + 1);
  };

  const finish = ({ logFirst }: { logFirst: boolean }) => {
    const limit = total > 0 ? Math.max(0, spend) : STARTING_LIMIT[preferences.currency];
    const changes = { monthlyIncome: toNumber(pay) || undefined, paycheckDate: payday, monthlyLimit: limit, startedOn: new Date().toISOString() };
    if (total > 0 && spend >= 0) saveSplit(split, changes);
    else setBudget({ ...budget, ...changes });
    const ownNames = new Set(total > 0 ? split.own.map((part) => part.name) : []);
    fitLimits(categories.filter((category) => !ownNames.has(category.name)), limit).forEach(({ id, limit: amount }) => updateCategory({ id, patch: { monthly_limit: amount } }));
    if (fromAbroad > 0) {
      addIncome({ source: 'From abroad', amount: fromAbroad, date: cycle.start.toISOString(), is_recurring: true, notes: `${CURRENCIES[abroad.currency].symbol}${abroad.amount} at ${abroad.rate}` });
    }
    setPreferences({ ...preferences, name: name.trim() || undefined, helpWith, isSetUp: true });
    navigation.reset(logFirst ? { index: 1, routes: [{ name: 'Tabs' }, { name: 'Add' }] } : { index: 0, routes: [{ name: 'Tabs' }] });
  };

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      go(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step]));

  const ink = palette.onMarigold;
  if (step === QUESTIONS) {
    const aside = total - spend;
    return (
      <Screen
        key="ready"
        tone="marigold"
        footerTone="marigold"
        footer={(
          <>
            <Button kind="onMarigold" label="Log my first spend" onPress={() => finish({ logFirst: true })} />
            <Button kind="onMarigoldOutline" label="Later" onPress={() => finish({ logFirst: false })} />
          </>
        )}
      >
        <IconButton icon="arrow-left" label="Back" color={ink} onPress={() => go(step - 1)} />
        <View style={{ gap: 20, marginTop: 20 }}>
          <View accessible accessibilityLabel={`With everything set aside, you can spend about ${formatMoney(aDay)} a day`}>
            <T size={22} weight={700} color={ink}>{name.trim() ? `${name.trim()}, with` : 'With'} everything set aside, you can spend about</T>
            <RollingNumber size={88} weight={800} color={ink} value={aDay} from={0} duration={700} format={formatMoney} style={{ lineHeight: 96, letterSpacing: -3 }} />
            <T size={22} weight={700} color={ink}>a day</T>
          </View>
          <SplitBar height={32} parts={[
            { key: 'bills', amount: split.bills, color: SPLIT_ON_MARIGOLD.bills },
            { key: 'invest', amount: split.invest, color: SPLIT_ON_MARIGOLD.invest },
            { key: 'goals', amount: split.goals, color: SPLIT_ON_MARIGOLD.goals },
            { key: 'own', amount: split.own.reduce((sum, part) => sum + part.amount, 0), color: SPLIT_ON_MARIGOLD.own },
            { key: 'spend', amount: Math.max(0, spend), color: SPLIT_ON_MARIGOLD.spend },
          ]} />
          <Rise delay={200}>
            {[['Set aside first', aside], ['Yours to spend each month', spend]].map(([label, amount]) => (
              <View key={label} accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, paddingVertical: 8 }}>
                <T size={18} weight={600} color={ink}>{label}</T>
                <T size={18} weight={700} color={ink}>{formatMoney(amount)}</T>
              </View>
            ))}
          </Rise>
          <T color={ink}>Spend less one day and the next days get more.</T>
        </View>
      </Screen>
    );
  }

  const titles = [
    { title: 'What should we call you?' },
    { title: `${name.trim() ? `Hi ${name.trim()}. ` : ''}What should this app help with?`, detail: 'Pick any. It shapes the plan you start with.' },
    { title: 'What lands in your bank each month?', detail: 'Your take-home pay. PF is cut before this, so leave it out.' },
    { title: 'Give every part of it a job', detail: `${formatMoney(total)} a month. A starting point, so change anything.` },
  ][step];
  const header = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {step > 0 && <IconButton icon="arrow-left" label="Back" color={ink} onPress={() => go(step - 1)} />}
          <Dots step={step} />
        </View>
        <TextButton label="Skip" color={ink} onPress={() => finish({ logFirst: false })} />
      </View>
      <T size={30} weight={700} color={ink} accessibilityRole="header" style={{ marginTop: 12 }}>{titles.title}</T>
      {titles.detail && <T color={ink} style={{ marginTop: 4 }}>{titles.detail}</T>}
    </>
  );
  const isSplit = step === 3;
  const footer = (
    <>
      {isTried && problem ? <T weight={600} color={palette.down} accessibilityLiveRegion="assertive">{problem}</T> : null}
      {(isSplit || (step === 2 && total > 0)) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 }}>
          <T size={18} weight={600} color={isSplit && spend < 0 ? palette.down : undefined}>{!isSplit ? 'A usual month' : spend < 0 ? 'More than your pay by' : 'Left to spend'}</T>
          <T size={30} weight={800} color={isSplit && spend < 0 ? palette.down : undefined} accessibilityLiveRegion="polite">{formatMoney(Math.abs(isSplit ? spend : total))}</T>
        </View>
      )}
      <Button kind="marigold" label="Continue" disabled={isSplit && spend < 0} onPress={next} />
    </>
  );
  return (
    <Screen key={step} header={header} headerTone="marigold" footer={footer}>
      <Rise style={{ paddingTop: 12 }}>
        {step === 0 && (
          <>
            <Field label="Your name" placeholder="Optional" value={name} onChangeText={setName} maxLength={30} autoCapitalize="words" />
            <Choice label="Show my money in" options={currencyOptions} selected={preferences.currency} onPick={(id) => pickCurrency(id as CurrencyCode)} />
            <T color={palette.muted} style={{ marginTop: 20 }}>No sign-up. Everything you add stays on this phone.</T>
          </>
        )}
        {step === 1 && TOPICS.map(({ id, label }, index) => (
          <ToggleRow key={id} title={label} value={helpWith.includes(id)} isLast={index === TOPICS.length - 1} onChange={(isOn) => setHelpWith(isOn ? [...helpWith, id] : helpWith.filter((topic) => topic !== id))} />
        ))}
        {step === 2 && (
          <>
            <MoneyField label="Take-home" value={pay} onChange={setPay} />
            <ToggleRow title="I also get paid from abroad" detail="Freelance or overseas work, counted at the day's rate" value={hasAbroad} onChange={setHasAbroad} isLast />
            {hasAbroad && <AbroadFields value={abroad} onChange={setAbroad} isMonthly />}
            <View style={{ marginTop: 20, gap: 8 }}>
              <T size={18} weight={600}>Payday is the {ordinal(payday)}</T>
              <DayPicker day={payday} days={31} onChange={setPayday} />
            </View>
          </>
        )}
        {isSplit && <SplitEditor takeHome={total} split={split} committed={NOTHING_SET_ASIDE} billNames={categories.filter((category) => category.is_fixed).map((category) => category.name)} onChange={setChosenSplit} />}
      </Rise>
    </Screen>
  );
};

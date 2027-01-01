import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import type { BudgetSplit } from '../state/types';
import { useFinance } from '../utils/useFinance';
import { haptics } from './haptics';
import { IconButton, SplitBar, T, TextButton, usePalette } from './index';
import { Stepper } from './inputs';

type Committed = Pick<BudgetSplit, 'bills' | 'invest' | 'goals'>;

/** What is left for day-to-day spending once every part is set aside. */
export const leftToSpend = (takeHome: number, split: BudgetSplit) =>
  takeHome - split.bills - split.invest - split.goals - split.own.reduce((sum, part) => sum + part.amount, 0);

/** Bigger pay moves in bigger steps, so no part needs fifty taps. */
const stepFor = (takeHome: number) => (takeHome >= 200_000 ? 2000 : takeHome >= 80_000 ? 1000 : 500);

/** Gives every part of the pay a job. Parts that bills, SIPs or goals already use can't go below that. */
export const SplitEditor = ({ takeHome, split, committed, billNames, onChange }: { takeHome: number; split: BudgetSplit; committed: Committed; billNames: string[]; onChange: (split: BudgetSplit) => void }) => {
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const [newName, setNewName] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const spend = leftToSpend(takeHome, split);
  const step = stepFor(takeHome);

  const addOwn = () => {
    const typed = (newName ?? '').trim();
    const name = typed.charAt(0).toUpperCase() + typed.slice(1);
    if (!name) { setNewName(null); return; }
    const isSame = (other: string) => other.toLowerCase() === name.toLowerCase();
    if (billNames.some(isSame) || split.own.some((part) => isSame(part.name))) {
      setProblem(billNames.some(isSame) ? `${name} already counts under Rent and bills.` : `${name} is already there.`);
      haptics.problem();
      return;
    }
    onChange({ ...split, own: [...split.own, { name, amount: step * 4 }] });
    setNewName(null);
    setProblem(null);
  };
  const setOwn = (name: string, amount: number) => onChange({ ...split, own: split.own.map((part) => (part.name === name ? { ...part, amount } : part)) });

  const fixedParts: { key: keyof Committed; label: string; detail: string }[] = [
    { key: 'bills', label: 'Rent and bills', detail: committed.bills > 0 ? `${formatMoney(committed.bills)} added so far` : 'Rent, electricity, phone' },
    { key: 'invest', label: 'Invest', detail: committed.invest > 0 ? `${formatMoney(committed.invest)} in SIPs and deposits` : 'SIPs and deposits' },
    { key: 'goals', label: 'Goals', detail: committed.goals > 0 ? `${formatMoney(committed.goals)} for your goals` : 'A trip, a laptop, a safety net' },
  ];
  return (
    <View>
      <SplitBar height={32} parts={[
        ...fixedParts.map(({ key }) => ({ key, amount: split[key], color: palette.split[key] })),
        { key: 'own', amount: split.own.reduce((sum, part) => sum + part.amount, 0), color: palette.split.own },
        { key: 'spend', amount: Math.max(0, spend), color: palette.split.spend },
      ]} />
      <View style={{ marginTop: 12 }}>
        {fixedParts.map(({ key, label, detail }) => (
          <Stepper key={key} swatch={palette.split[key]} label={label} detail={detail} size={22} step={step} min={committed[key]} amount={split[key]} onChange={(amount) => onChange({ ...split, [key]: amount })} />
        ))}
        {split.own.map((part) => (
          <View key={part.name}>
            <Stepper swatch={palette.split.own} label={part.name} size={22} step={step} min={0} amount={part.amount} onChange={(amount) => setOwn(part.name, amount)} />
            {part.amount === 0 && <TextButton label={`Remove ${part.name}`} onPress={() => onChange({ ...split, own: split.own.filter((other) => other.name !== part.name) })} />}
          </View>
        ))}
        {newName === null ? <TextButton label="Add your own, like Parents" onPress={() => setNewName('')} /> : (
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 2, borderBottomColor: problem ? palette.down : palette.rule }}>
              <TextInput
                autoFocus
                accessibilityLabel="Name of your own part"
                value={newName}
                onChangeText={(text) => { setNewName(text); setProblem(null); }}
                onSubmitEditing={addOwn}
                placeholder="Parents"
                placeholderTextColor={palette.muted}
                maxLength={20}
                returnKeyType="done"
                style={{ flex: 1, minHeight: 56, padding: 0, color: palette.text, fontFamily: 'AnekLatin_600SemiBold', fontSize: 22 }}
              />
              <IconButton icon="check" label="Add this part" end onPress={addOwn} />
            </View>
            {problem && <T weight={600} color={palette.down} accessibilityLiveRegion="assertive" style={{ marginTop: 8 }}>{problem}</T>}
          </View>
        )}
      </View>
    </View>
  );
};

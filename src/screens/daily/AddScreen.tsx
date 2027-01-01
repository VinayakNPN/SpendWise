import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format, isToday, isYesterday } from 'date-fns';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { suggestForMerchant } from '../../services/merchantIntelligence';
import { useAccountsQuery, useAddExpenseMutation, useCategoriesQuery, useCheckInsQuery, useDeleteExpenseMutation, useExpensesQuery, useUndeleteExpenseMutation, useUndoAddExpenseMutation, useUpdateExpenseMutation } from '../../state/queries';
import type { Expense } from '../../state/types';
import { useToday } from '../../state/useToday';
import { Button, Chip, IconButton, Screen, T, usePalette } from '../../ui';
import { categoryIcon } from '../../ui/categoryIcon';
import { haptics } from '../../ui/haptics';
import { DURATION } from '../../ui/motion';
import { Sheet } from '../../ui/Sheet';
import { useSnackbar } from '../../ui/Snackbar';
import { Draft, draftFromEntry, entryFromDraft, EntryType, findDraftProblem, pressKey, timesLogged } from '../../utils/entry';
import { guessCategory, parseQuickAdd } from '../../utils/quickAdd';
import { streakInfo } from '../../utils/streak';
import { useFinance } from '../../utils/useFinance';
import { FirstSaveMoment } from './FirstSaveMoment';
import { Keypad } from './Keypad';

const TYPES: { type: EntryType; label: string }[] = [{ type: 'EXPENSE', label: 'Spent' }, { type: 'INCOME', label: 'Received' }, { type: 'TRANSFER', label: 'Moved' }];
const SURE_ENOUGH = 0.6;
const SHORT_SCREEN = 760;

const dayLabel = (date: Date) => (isToday(date) ? 'Today' : isYesterday(date) ? 'Yesterday' : format(date, 'EEE d MMM'));

/** A value that opens its choices when tapped. */
const Selector = ({ label, value, isOpen, onPress }: { label: string; value: string; isOpen?: boolean; onPress: () => void }) => {
  const palette = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} accessibilityState={{ expanded: isOpen }} onPress={onPress} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
      <T weight={600} numberOfLines={1} style={{ flex: 1 }}>{value}</T>
      <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={palette.muted} />
    </Pressable>
  );
};

/** One line of chips that scrolls to the picked one, so an automatic pick is always seen. */
const ChipLine = ({ options, selected, onPick }: { options: { id: string; label: string; icon?: keyof typeof Feather.glyphMap }[]; selected: string; onPick: (id: string) => void }) => {
  const scroller = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = places.current[selected];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - 24), animated: true });
  }, [selected]);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -24, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 24 }}>
      {options.map(({ id, label, icon }) => (
        <View key={id} onLayout={(event) => { places.current[id] = event.nativeEvent.layout.x; }}>
          <Chip label={label} icon={icon} selected={selected === id} onPress={() => onPick(id)} />
        </View>
      ))}
    </ScrollView>
  );
};

const EntrySheet = ({ entry }: { entry?: Expense }) => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { formatMoney } = useFinance();
  const showMessage = useSnackbar();
  const { data: categories = [] } = useCategoriesQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: checkIns = [] } = useCheckInsQuery();
  const { mutate: add, isPending } = useAddExpenseMutation();
  const { mutate: undoAdd } = useUndoAddExpenseMutation();
  const { mutate: update } = useUpdateExpenseMutation();
  const { mutate: remove } = useDeleteExpenseMutation();
  const { mutate: restore } = useUndeleteExpenseMutation();
  const plan = useToday();

  const isEditing = Boolean(entry);
  const initial = useMemo<Draft>(() => {
    if (entry) return draftFromEntry(entry);
    const lastUsed = expenses.find((expense) => expense.account_id)?.account_id ?? '';
    const accountId = accounts.some((account) => account.id === lastUsed) ? lastUsed : accounts[0]?.id ?? '';
    return { type: 'EXPENSE', text: '', amount: '', category: '', accountId, toAccountId: '', date: new Date() };
    // Only what was true when the sheet opened counts; later refreshes must not wipe what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [draft, setDraft] = useState(initial);
  const [hasPickedCategory, setHasPickedCategory] = useState(isEditing);
  const [openChoice, setOpenChoice] = useState<'from' | 'to' | null>(null);
  const [isProblemShown, setIsProblemShown] = useState(false);
  const [moment, setMoment] = useState<{ id: string; before: number; after: number; streakLength: number } | null>(null);
  const change = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  // The number pad makes room for the phone's keyboard while text is typed
  const input = useRef<TextInput>(null);
  const [isTyping, setIsTyping] = useState(!isEditing);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setIsTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setIsTyping(false));
    const focus = setTimeout(() => { if (!isEditing) input.current?.focus(); }, DURATION.enter);
    const withoutKeyboard = setTimeout(() => { if (!Keyboard.isVisible()) setIsTyping(false); }, DURATION.enter + 600);
    return () => { shown.remove(); hidden.remove(); clearTimeout(focus); clearTimeout(withoutKeyboard); };
  }, [isEditing]);

  const typeText = (text: string) => {
    if (isEditing) { change({ text }); return; }
    const { name, amount } = parseQuickAdd(text);
    const patch: Partial<Draft> = { text };
    if (amount !== null) patch.amount = String(amount);
    if (draft.type === 'EXPENSE' && !hasPickedCategory) {
      const learned = name.length > 2 ? suggestForMerchant(name) : { confidence: 0 };
      patch.category = (learned.confidence >= SURE_ENOUGH && learned.category) || guessCategory(name, categories) || '';
    }
    change(patch);
  };

  const pickDate = () => DateTimePickerAndroid.open({
    value: draft.date,
    mode: 'date',
    maximumDate: new Date(),
    onValueChange: (_event, date) => change({ date }),
  });

  // Most used first, in the order they had when the sheet opened
  const categoryOptions = useMemo(() => {
    const uses: Record<string, number> = {};
    expenses.forEach(({ category }) => { uses[category] = (uses[category] ?? 0) + 1; });
    const names = categories.map(({ name }) => name);
    if (entry?.category && initial.type === 'EXPENSE' && !names.includes(entry.category)) names.push(entry.category);
    return names.sort((a, b) => (uses[b] ?? 0) - (uses[a] ?? 0)).map((name) => ({ id: name, label: name, icon: categoryIcon(name) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);
  const accountOptions = accounts.map(({ id, name }) => ({ id, label: name }));
  const accountName = (id: string, fallback: string) => accounts.find((account) => account.id === id)?.name ?? fallback;

  const amount = Number(draft.amount) || 0;
  const countsToday = (item: Pick<Expense, 'type' | 'category' | 'source' | 'date'>) => (item.type === 'EXPENSE' || !item.type) && isToday(new Date(item.date)) && !plan.isBill(item as Expense);
  const leftWithoutThis = plan.left + (entry && countsToday(entry) ? entry.amount : 0);
  const isCounted = countsToday({ type: draft.type, category: draft.category, source: entry?.source, date: draft.date.toISOString() });
  const leftAfter = leftWithoutThis - (isCounted ? amount : 0);
  const isDirty = (Object.keys(initial) as (keyof Draft)[]).some((key) => String(draft[key]) !== String(initial[key]));
  const problem = findDraftProblem(draft);

  const save = (finish: () => void) => {
    if (problem) {
      setIsProblemShown(true);
      haptics.problem();
      return;
    }
    Keyboard.dismiss();
    const saved = entryFromDraft(draft, accounts, isEditing);
    if (entry) {
      const { id, name, category, date, type, account_id, from_account_id, to_account_id, merchant_name } = entry;
      const original = { name, amount: entry.amount, category, date, type, account_id, from_account_id, to_account_id, merchant_name };
      if (isDirty) {
        update({ id, patch: { ...saved, type: saved.type === 'EXPENSE' ? entry.type ?? 'EXPENSE' : saved.type } });
        haptics.saved();
        showMessage({ text: `${saved.name} changed`, onUndo: () => update({ id, patch: original }) });
      }
      finish();
      return;
    }
    const before = plan.left;
    const streakBefore = streakInfo(checkIns);
    const repeats = timesLogged(saved, expenses);
    add(saved, {
      onSuccess: (id) => {
        haptics.saved();
        if (saved.type === 'EXPENSE' && !streakBefore.isTodayDone) {
          setMoment({ id, before, after: leftAfter, streakLength: streakBefore.length + 1 });
          return;
        }
        showMessage({
          text: repeats > 0 ? `${saved.name}, ${formatMoney(saved.amount)} saved again. That makes ${repeats + 1} today.` : `${saved.name}, ${formatMoney(saved.amount)} saved`,
          onUndo: () => undoAdd(id),
        });
        finish();
      },
    });
  };

  const removeEntry = (finish: () => void) => {
    if (!entry) return;
    remove(entry.id);
    showMessage({ text: `${entry.name} deleted`, onUndo: () => restore(entry.id) });
    finish();
  };

  const confirmClose = (proceed: () => void) => {
    if (!isEditing || !isDirty) { proceed(); return; }
    Alert.alert('Drop your changes?', undefined, [{ text: 'Keep editing', style: 'cancel' }, { text: 'Drop', style: 'destructive', onPress: proceed }]);
  };

  const isShort = height < SHORT_SCREEN;
  const isTransfer = draft.type === 'TRANSFER';
  const shownAmount = `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const isBigAmount = !isShort && shownAmount.length <= 7;
  const needsAccounts = isTransfer && accounts.length < 2;

  return (
    <View style={{ flex: 1 }}>
      <Sheet
        confirmClose={confirmClose}
        header={({ close, finish }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 8 }}>
            <IconButton icon="x" label="Close" onPress={close} />
            {isEditing ? <T size={18} weight={700} accessibilityRole="header">Edit</T> : (
              <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 20 }}>
                {TYPES.map(({ type, label }) => {
                  const selected = draft.type === type;
                  return (
                    <Pressable key={type} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => { change({ type }); setOpenChoice(null); setIsProblemShown(false); }} style={{ minHeight: 48, justifyContent: 'center', borderBottomWidth: 4, borderTopWidth: 4, borderTopColor: 'transparent', borderBottomColor: selected ? palette.marigold : 'transparent' }}>
                      <T weight={selected ? 700 : 600} color={selected ? palette.text : palette.muted} maxFontSizeMultiplier={1.4}>{label}</T>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {isEditing && <IconButton icon="trash-2" label={`Delete ${entry?.name}`} end onPress={() => removeEntry(finish)} />}
          </View>
        )}
      >
        {({ finish }) => (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 8 }}>
              <T weight={600} color={palette.muted} style={{ marginTop: 8 }}>{isEditing ? 'Name' : 'Type it the way you\'d say it'}</T>
              <TextInput
                ref={input}
                accessibilityLabel={isEditing ? 'Name' : 'What and how much, like swiggy 340'}
                value={draft.text}
                onChangeText={typeText}
                placeholder={isTransfer ? 'to savings 5000' : draft.type === 'INCOME' ? 'salary 50000' : 'swiggy 340'}
                placeholderTextColor={palette.muted}
                returnKeyType="done"
                onSubmitEditing={() => save(finish)}
                maxLength={60}
                style={{ minHeight: 48, padding: 0, color: palette.text, fontFamily: 'AnekLatin_600SemiBold', fontSize: 22, borderBottomWidth: 2, borderBottomColor: isProblemShown && amount === 0 ? palette.down : palette.rule }}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={`Amount, ${shownAmount}. Opens the number pad`} onPress={() => { Keyboard.dismiss(); setIsTyping(false); }}>
                <T size={isBigAmount ? 88 : 48} weight={800} color={amount === 0 ? palette.muted : undefined} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit style={isBigAmount ? { lineHeight: 96, letterSpacing: -3, marginTop: 4 } : { marginTop: 8, marginBottom: 8 }}>{shownAmount}</T>
              </Pressable>
              {draft.type === 'EXPENSE' && <ChipLine options={categoryOptions} selected={draft.category} onPick={(category) => { setHasPickedCategory(true); change({ category }); }} />}
              {needsAccounts ? (
                <View style={{ gap: 12 }}>
                  <T>Moving money needs two accounts, such as your bank and cash.</T>
                  <Button kind="outline" label="Add an account" onPress={() => navigation.replace('Accounts')} />
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
                  {accounts.length > 0 && <Selector label={isTransfer ? 'From' : 'Account'} value={accountName(draft.accountId, isTransfer ? 'From' : 'No account')} isOpen={openChoice === 'from'} onPress={() => setOpenChoice(openChoice === 'from' ? null : 'from')} />}
                  {isTransfer && <Selector label="To" value={accountName(draft.toAccountId, 'To')} isOpen={openChoice === 'to'} onPress={() => setOpenChoice(openChoice === 'to' ? null : 'to')} />}
                  <Selector label="Date" value={dayLabel(draft.date)} onPress={pickDate} />
                </View>
              )}
              {openChoice && (
                <ChipLine
                  options={openChoice === 'to' ? accountOptions.filter(({ id }) => id !== draft.accountId) : isTransfer ? accountOptions : [...accountOptions, { id: '', label: 'No account' }]}
                  selected={openChoice === 'to' ? draft.toAccountId : draft.accountId}
                  onPick={(id) => { change(openChoice === 'to' ? { toAccountId: id } : { accountId: id }); setOpenChoice(null); }}
                />
              )}
            </ScrollView>
            {!isTyping && <Keypad rowHeight={isShort ? 48 : 56} onPress={(key) => change({ amount: pressKey(draft.amount, key) })} />}
            <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16 + (isTyping ? 0 : insets.bottom), gap: 12 }}>
              {isProblemShown && problem ? (
                <T weight={600} color={palette.down} accessibilityLiveRegion="assertive">{problem}</T>
              ) : isCounted && (
                <View accessible style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <T color={palette.muted}>After this, for today</T>
                  <T weight={600}>{formatMoney(Math.abs(leftAfter))} {leftAfter < 0 ? 'over' : 'left'}</T>
                </View>
              )}
              <Button kind="marigold" label="Save" disabled={isPending} onPress={() => save(finish)} />
            </View>
          </>
        )}
      </Sheet>
      {moment && (
        <FirstSaveMoment
          before={moment.before}
          after={moment.after}
          streakLength={moment.streakLength}
          onUndo={() => { undoAdd(moment.id); navigation.goBack(); }}
          onDone={() => navigation.goBack()}
        />
      )}
    </View>
  );
};

/** Adds an entry, or edits the one given by id. Both use the same sheet. */
export const AddScreen = () => {
  const navigation = useNavigation();
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: expenses = [] } = useExpensesQuery();
  const [entry] = useState(() => expenses.find((expense) => expense.id === id));
  if (id && !entry) return <Screen><IconButton icon="x" label="Close" onPress={() => navigation.goBack()} /><T>This entry was deleted.</T></Screen>;
  return <EntrySheet entry={entry} />;
};

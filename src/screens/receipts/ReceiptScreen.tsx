import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format, isToday } from 'date-fns';
import { suggestForMerchant } from '../../services/merchantIntelligence';
import { useAccountsQuery, useApprovePaymentQueueItemMutation, useCategoriesQuery, useExpensesQuery, usePaymentQueueQuery, useRejectPaymentQueueItemMutation, useUndoAddExpenseMutation, useUpdateExpenseMutation, useUpdatePaymentQueueItemMutation, useDeleteExpenseMutation, useUndeleteExpenseMutation } from '../../state/queries';
import type { Expense, PaymentQueueItem } from '../../state/types';
import { Button, Field, IconButton, Row, Screen, T, TextButton, usePalette } from '../../ui';
import { categoryIcon } from '../../ui/categoryIcon';
import { AccountChoice, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { Choice, DateField, MoneyField } from '../../ui/inputs';
import { useSnackbar } from '../../ui/Snackbar';
import { possibleRepeat } from '../../utils/entry';
import { toNumber } from '../../utils/money';
import { guessCategory } from '../../utils/quickAdd';
import { useFinance } from '../../utils/useFinance';

const PICTURE_HEIGHT = 220;
const OPENED_HEIGHT = 560;

/** `item` is a picture still to be logged. `entry` is a spend that was read from one and never confirmed. */
const ReceiptForm = ({ item, entry, position, total, nextId }: { item?: PaymentQueueItem; entry?: Expense; position: number; total: number; nextId?: string }) => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const showMessage = useSnackbar();
  const { formatMoney, groupDigits } = useFinance();
  const { data: categories = [] } = useCategoriesQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const { mutate: approve, isPending } = useApprovePaymentQueueItemMutation();
  const { mutate: reject } = useRejectPaymentQueueItemMutation();
  const { mutate: updateItem } = useUpdatePaymentQueueItemMutation();
  const { mutate: updateEntry } = useUpdateExpenseMutation();
  const { mutate: undoAdd } = useUndoAddExpenseMutation();
  const { mutate: removeEntry } = useDeleteExpenseMutation();
  const { mutate: restoreEntry } = useUndeleteExpenseMutation();

  const source = entry ?? item;
  const typedAmount = source?.amount ? groupDigits(String(Math.round(source.amount))) : '';
  const [name, setName] = useState(source?.name ?? '');
  const [amount, setAmount] = useState(typedAmount);
  const [date, setDate] = useState(() => new Date(source?.date ?? item?.created_at ?? Date.now()));
  const [category, setCategory] = useState(source?.category ?? '');
  const [hasPicked, setHasPicked] = useState(Boolean(source?.category));
  const [accountId, setAccountId] = useState(source?.account_id ?? accounts[0]?.id ?? '');
  const [isOpened, setIsOpened] = useState(false);
  const [isTried, setIsTried] = useState(false);

  const value = source?.amount && amount === typedAmount ? source.amount : toNumber(amount);
  const repeat = value > 0 ? possibleRepeat(value, date, expenses, entry?.id) : undefined;
  const problem = value <= 0 ? 'Type the amount from the picture' : !category ? 'Pick what it was for' : null;

  const typeName = (text: string) => {
    setName(text);
    if (hasPicked) return;
    const learned = text.trim().length > 2 ? suggestForMerchant(text) : { confidence: 0 };
    setCategory((learned.confidence >= 0.6 && learned.category) || guessCategory(text, categories) || '');
  };
  const goOn = () => (nextId ? navigation.replace('Receipt', { id: nextId }) : navigation.goBack());

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    const shop = name.trim();
    const details = { name: shop || category, amount: value, category, date: date.toISOString(), account_id: accountId || undefined };
    const text = `${details.name}, ${formatMoney(value)} saved`;
    if (entry) {
      const { id, status, name: oldName, amount: oldAmount, category: oldCategory, date: oldDate, account_id } = entry;
      updateEntry({ id, patch: { ...details, status: 'CLEARED' } });
      haptics.saved();
      showMessage({ text, onUndo: () => updateEntry({ id, patch: { name: oldName, amount: oldAmount, category: oldCategory, date: oldDate, account_id, status } }) });
      goOn();
      return;
    }
    if (!item) return;
    approve({ queueId: item.id, expenseData: { ...details, type: 'EXPENSE', status: 'CLEARED', source: 'SHARE_RECEIPT', merchant_name: shop || undefined } }, {
      onSuccess: (expenseId) => {
        haptics.saved();
        showMessage({ text, onUndo: () => { undoAdd(expenseId); updateItem({ id: item.id, patch: { status: 'PENDING' } }); } });
        goOn();
      },
    });
  };
  const setAside = () => {
    if (entry) {
      removeEntry(entry.id);
      showMessage({ text: `${entry.name} removed`, onUndo: () => restoreEntry(entry.id) });
    } else if (item) {
      reject(item.id);
      showMessage({ text: 'Set aside, not counted', onUndo: () => updateItem({ id: item.id, patch: { status: 'PENDING' } }) });
    }
    goOn();
  };

  const ink = palette.onLeaf;
  const header = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="arrow-left" label="Back" color={ink} onPress={() => navigation.goBack()} />
        {total > 1 && <T weight={600} color={ink}>{position} of {total} to check</T>}
      </View>
      {item && (
        <Pressable accessibilityRole="button" accessibilityLabel={isOpened ? 'Make the picture smaller' : 'Make the picture bigger'} onPress={() => setIsOpened(!isOpened)}>
          <Image source={{ uri: item.image_uri }} resizeMode="contain" style={{ height: isOpened ? OPENED_HEIGHT : PICTURE_HEIGHT, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.2)' }} />
        </Pressable>
      )}
      <T size={30} weight={700} color={ink} accessibilityRole="header" style={{ marginTop: 12 }}>{value > 0 ? `${formatMoney(value)}${name.trim() ? ` at ${name.trim()}` : ''}` : 'What does it say?'}</T>
      <T color={ink} style={{ marginTop: 4 }}>{item ? 'The picture stays on this phone. Tap it to make it bigger.' : 'Read from a screenshot you shared. Is it right?'}</T>
    </>
  );
  const footer = (
    <>
      {isTried && problem ? <T weight={600} color={palette.down} accessibilityLiveRegion="assertive">{problem}</T> : null}
      <Button kind="marigold" label={nextId ? 'Save and see next' : 'Save'} disabled={isPending} onPress={save} />
    </>
  );
  const names = [...new Set([...categories.map((option) => option.name), ...(source?.category ? [source.category] : [])])];
  return (
    <Screen header={header} footer={footer}>
      <MoneyField label="Amount" value={amount} onChange={setAmount} />
      <Field label="Paid to" placeholder="Sharma Medicals" value={name} onChangeText={typeName} maxLength={60} />
      <DateField label="When" value={date} maximumDate={new Date()} onChange={setDate} />
      <Choice label="Category" options={names.map((id) => ({ id, label: id, icon: categoryIcon(id) }))} selected={category} onPick={(id) => { setHasPicked(true); setCategory(id); }} />
      <AccountChoice label="Paid from" selected={accountId} onPick={setAccountId} />
      <View style={{ marginTop: 12 }}>
        {value > 0 && (repeat
          ? <Row icon="copy" title="Already logged?" detail={`${repeat.name}, ${isToday(new Date(repeat.date)) ? 'today' : format(new Date(repeat.date), 'EEE d MMM')}`} amount={formatMoney(repeat.amount)} noteColor={palette.down} isLast />
          : <Row icon="check" title="Not logged yet" detail="No spend of this amount within a day" isLast />)}
        <TextButton label={repeat ? 'It is the same one, leave it out' : 'Not an expense'} onPress={setAside} />
      </View>
    </Screen>
  );
};

export const ReceiptScreen = () => {
  const { id, expenseId } = (useRoute().params ?? {}) as { id?: string; expenseId?: string };
  const { data: queue = [] } = usePaymentQueueQuery();
  const { data: expenses = [] } = useExpensesQuery();
  // What was waiting when this opened. Saving changes the list, and must not change the form under the finger
  const [opened] = useState(() => {
    const waiting = queue.filter((item) => item.status === 'PENDING');
    const index = waiting.findIndex((item) => item.id === id);
    return {
      item: queue.find((item) => item.id === id), entry: expenses.find((expense) => expense.id === expenseId),
      position: index + 1, total: waiting.length, nextId: waiting.find((item) => item.id !== id)?.id,
    };
  });
  if (!opened.item && !opened.entry) return <Gone what="receipt" />;
  return <ReceiptForm {...opened} nextId={expenseId ? undefined : opened.nextId} />;
};

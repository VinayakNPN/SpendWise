import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { addDays } from 'date-fns';
import { useAddRecurringPaymentMutation, useCategoriesQuery, useDeleteExpenseMutation, useDeleteRecurringPaymentMutation, useMarkRecurringPaidMutation, useRecurringPaymentsQuery, useSkipRecurringMutation, useUpdateRecurringPaymentMutation } from '../../state/queries';
import type { RecurringPayment, RecurringPaymentFrequency } from '../../state/types';
import { Field, T, TextButton, usePalette } from '../../ui';
import { categoryIcon } from '../../ui/categoryIcon';
import { AccountChoice, confirmDelete, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { Choice, DateField, MoneyField } from '../../ui/inputs';
import { useSnackbar } from '../../ui/Snackbar';
import { toNumber } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';
import { dueText, FREQUENCIES, FREQUENCY_TEXT } from './shared';

const BillForm = ({ bill }: { bill?: RecurringPayment }) => {
  const navigation = useNavigation();
  const palette = usePalette();
  const showMessage = useSnackbar();
  const { formatMoney, groupDigits } = useFinance();
  const { data: categories = [] } = useCategoriesQuery();
  const { mutate: add, isPending } = useAddRecurringPaymentMutation();
  const { mutate: update } = useUpdateRecurringPaymentMutation();
  const { mutate: remove } = useDeleteRecurringPaymentMutation();
  const { mutate: markPaid, isPending: isPaying } = useMarkRecurringPaidMutation();
  const { mutate: skip } = useSkipRecurringMutation();
  const { mutate: deleteExpense } = useDeleteExpenseMutation();

  const [name, setName] = useState(bill?.name ?? '');
  const [amount, setAmount] = useState(bill ? groupDigits(String(Math.round(bill.amount))) : '');
  const [frequency, setFrequency] = useState<RecurringPaymentFrequency>(bill?.frequency ?? 'MONTHLY');
  const [due, setDue] = useState(() => (bill ? new Date(bill.next_due) : addDays(new Date(), 1)));
  const [category, setCategory] = useState(bill?.category || (categories.some(({ name: own }) => own === 'Bills') ? 'Bills' : categories[0]?.name ?? 'Bills'));
  const [accountId, setAccountId] = useState(bill?.account_id ?? '');
  const [isTried, setIsTried] = useState(false);

  // Paise in an untouched amount stay as they are
  const value = bill && amount === groupDigits(String(Math.round(bill.amount))) ? bill.amount : toNumber(amount);
  const isChanged = !bill || name.trim() !== bill.name || value !== bill.amount || frequency !== bill.frequency || due.getTime() !== new Date(bill.next_due).getTime() || category !== bill.category || accountId !== (bill.account_id ?? '');
  const problem = !name.trim() ? 'Give the bill a name, like Rent' : value <= 0 ? 'Add how much it usually is' : null;

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    const details = { name: name.trim(), amount: value, category, account_id: accountId || undefined, frequency, next_due: due.toISOString(), status: 'UPCOMING' as const };
    if (bill) update({ id: bill.id, patch: { ...details, account_id: (accountId || null) as string | undefined } });
    else add(details);
    haptics.saved();
    navigation.goBack();
  };

  const pay = () => {
    if (!bill) return;
    const { id, next_due, status } = bill;
    markPaid({ id }, {
      onSuccess: (expenseId) => {
        haptics.saved();
        showMessage({
          text: `${bill.name}, ${formatMoney(bill.amount)} paid`,
          onUndo: () => { deleteExpense(expenseId); update({ id, patch: { next_due, status } }); },
        });
        navigation.goBack();
      },
    });
  };
  const skipOnce = () => {
    if (!bill) return;
    const { id, next_due, status } = bill;
    skip(id);
    showMessage({ text: `${bill.name} skipped this time`, onUndo: () => update({ id, patch: { next_due, status } }) });
    navigation.goBack();
  };

  const names = [...new Set([...categories.map((option) => option.name), category])];
  return (
    <FormScreen
      title={bill ? bill.name : 'Add a bill'}
      detail={bill ? `${formatMoney(bill.amount)} ${FREQUENCY_TEXT[bill.frequency]}. ${dueText(new Date(bill.next_due))}.` : undefined}
      problem={isTried ? problem : null}
      action={isChanged ? 'Save' : `Mark ${formatMoney(value)} paid`}
      isBusy={isPending || isPaying}
      onAction={isChanged ? save : pay}
      deleteLabel={`Delete ${bill?.name}`}
      onDelete={bill && (() => confirmDelete(bill.name, 'Payments you already logged stay in Activity.', () => { remove(bill.id); navigation.goBack(); }))}
      footerNote={bill && !isChanged ? <T color={palette.muted}>Logs it today and moves the next date.</T> : undefined}
    >
      <Field label="Name" placeholder="Rent" value={name} onChangeText={setName} maxLength={40} />
      <MoneyField label="Amount" value={amount} onChange={setAmount} />
      <DateField label="Next due" value={due} onChange={setDue} />
      <Choice label="Repeats every" options={FREQUENCIES} selected={frequency} onPick={(id) => setFrequency(id as RecurringPaymentFrequency)} />
      <Choice label="Kind" options={names.map((id) => ({ id, label: id, icon: categoryIcon(id) }))} selected={category} onPick={setCategory} />
      <AccountChoice label="Paid from" selected={accountId} onPick={setAccountId} />
      {bill && <View style={{ marginTop: 12 }}><TextButton label="Skip it this time" onPress={skipOnce} /></View>}
    </FormScreen>
  );
};

/** Adds a bill, or opens the one given by id to pay, change or skip it. */
export const BillScreen = () => {
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: payments = [] } = useRecurringPaymentsQuery();
  const [bill] = useState(() => payments.find((payment) => payment.id === id));
  return id && !bill ? <Gone what="bill" /> : <BillForm bill={bill} />;
};

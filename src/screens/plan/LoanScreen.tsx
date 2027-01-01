import React, { useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { addMonths, format } from 'date-fns';
import { useAddDebtMutation, useAddDebtPaymentMutation, useDebtsQuery, useDeleteDebtMutation, useUpdateDebtMutation } from '../../state/queries';
import type { Debt } from '../../state/types';
import { Field, T, usePalette } from '../../ui';
import { AccountChoice, confirmDelete, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { DateField, MoneyField } from '../../ui/inputs';
import { useSnackbar } from '../../ui/Snackbar';
import { toNumber } from '../../utils/money';
import { loanPlan } from '../../utils/plan';
import { useFinance } from '../../utils/useFinance';

const LoanForm = ({ loan }: { loan?: Debt }) => {
  const navigation = useNavigation();
  const palette = usePalette();
  const showMessage = useSnackbar();
  const { formatMoney, groupDigits } = useFinance();
  const { mutate: add, isPending } = useAddDebtMutation();
  const { mutate: update } = useUpdateDebtMutation();
  const { mutate: remove } = useDeleteDebtMutation();
  const { mutate: pay, isPending: isPaying } = useAddDebtPaymentMutation();

  const typed = (amount: number | undefined) => (amount ? groupDigits(String(Math.round(amount))) : '');
  const initial = { name: loan?.name ?? '', left: typed(loan?.outstanding), rate: loan?.interest_rate ? String(loan.interest_rate) : '', payment: typed(loan?.min_payment) };
  const [form, setForm] = useState(initial);
  const [next, setNext] = useState(() => (loan ? new Date(loan.next_payment_date) : addMonths(new Date(), 1)));
  const [accountId, setAccountId] = useState('');
  const [isTried, setIsTried] = useState(false);
  const change = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const isChanged = !loan || (Object.keys(initial) as (keyof typeof initial)[]).some((key) => form[key].trim() !== initial[key]) || next.getTime() !== new Date(loan.next_payment_date).getTime();
  const left = toNumber(form.left);
  const payment = toNumber(form.payment);
  const rate = toNumber(form.rate);
  const problem = !form.name.trim() ? 'Give the loan a name, like Bike loan' : left <= 0 ? 'Add what is left to pay' : rate > 60 ? 'That interest rate looks too high. Check it once.' : null;
  const plan = left > 0 && payment > 0 ? loanPlan({ outstanding: left, interest_rate: rate, min_payment: payment, frequency: loan?.frequency ?? 'MONTHLY' }) : null;
  const canPay = Boolean(loan && !isChanged && loan.outstanding > 0 && loan.min_payment > 0);
  const paying = loan ? Math.min(loan.min_payment, loan.outstanding) : 0;

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    const details = { name: form.name.trim(), outstanding: left, interest_rate: rate, min_payment: payment, due_day: next.getDate(), next_payment_date: next.toISOString() };
    if (loan) update({ id: loan.id, patch: details });
    else add({ ...details, principal: left, frequency: 'MONTHLY' });
    haptics.saved();
    navigation.goBack();
  };
  const payNow = () => {
    if (!loan) return;
    pay({ debtId: loan.id, amount: paying, accountId: accountId || undefined }, {
      onSuccess: () => {
        haptics.saved();
        showMessage({ text: paying >= loan.outstanding ? `${loan.name} is cleared` : `${formatMoney(paying)} paid on ${loan.name}` });
        navigation.goBack();
      },
    });
  };

  const note = plan
    ? <T>Ends {format(plan.endsOn, 'MMMM yyyy')}{plan.interest > 0 ? `, with about ${formatMoney(plan.interest)} more in interest` : ''}.</T>
    : left > 0 && payment > 0 && (loan?.frequency ?? 'MONTHLY') === 'MONTHLY' ? <T color={palette.down}>This payment does not cover the interest, so the loan never ends. Pay more than {formatMoney(Math.ceil((left * rate) / 1200))} a month.</T> : undefined;
  return (
    <FormScreen
      title={loan ? loan.name : 'Add a loan'}
      detail={loan && loan.principal > loan.outstanding ? `${formatMoney(loan.principal - loan.outstanding)} of ${formatMoney(loan.principal)} paid` : undefined}
      problem={isTried ? problem : null}
      action={canPay ? `Log a payment of ${formatMoney(paying)}` : 'Save'}
      isBusy={isPending || isPaying}
      onAction={canPay ? payNow : save}
      deleteLabel={`Delete ${loan?.name}`}
      onDelete={loan && (() => confirmDelete(loan.name, 'Payments you already logged stay in Activity.', () => { remove(loan.id); navigation.goBack(); }))}
      footerNote={note}
    >
      <Field label="Name" placeholder="Bike loan" value={form.name} onChangeText={(name) => change({ name })} maxLength={40} />
      <MoneyField label="Left to pay" value={form.left} onChange={(value) => change({ left: value })} />
      <Field label="Interest, % a year" hint="0 if there is none" placeholder="0" keyboardType="decimal-pad" value={form.rate} onChangeText={(text) => change({ rate: text.replace(/[^0-9.]/g, '').slice(0, 5) })} />
      <MoneyField label="Each month" value={form.payment} onChange={(value) => change({ payment: value })} />
      <DateField label="Next payment" value={next} onChange={setNext} />
      {canPay && <AccountChoice label="Paid from" selected={accountId} onPick={setAccountId} />}
    </FormScreen>
  );
};

/** Adds a loan, or opens the one given by id to change it or log a payment. */
export const LoanScreen = () => {
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: debts = [] } = useDebtsQuery();
  const [loan] = useState(() => debts.find((debt) => debt.id === id));
  return id && !loan ? <Gone what="loan" /> : <LoanForm loan={loan} />;
};

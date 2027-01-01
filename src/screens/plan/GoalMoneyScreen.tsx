import React, { useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAccountsQuery, useAddExpenseMutation, useExpensesQuery, useGoalsQuery, useUndoAddExpenseMutation } from '../../state/queries';
import type { Goal } from '../../state/types';
import { T } from '../../ui';
import { AccountChoice, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { MoneyField } from '../../ui/inputs';
import { useSnackbar } from '../../ui/Snackbar';
import { toNumber } from '../../utils/money';
import { goalProgress } from '../../utils/plan';
import { useFinance } from '../../utils/useFinance';

const MoneyForm = ({ goal, suggested }: { goal: Goal; suggested?: number }) => {
  const navigation = useNavigation();
  const showMessage = useSnackbar();
  const { formatMoney, groupDigits } = useFinance();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { mutate: add, isPending } = useAddExpenseMutation();
  const { mutate: undoAdd } = useUndoAddExpenseMutation();

  const progress = goalProgress(goal, expenses);
  const start = Math.min(progress.left, suggested ?? progress.monthly);
  const [amount, setAmount] = useState(start > 0 ? groupDigits(String(Math.round(start))) : '');
  const [from, setFrom] = useState(accounts.find(({ id }) => id !== goal.account_id)?.id ?? '');
  const [isTried, setIsTried] = useState(false);
  const value = toNumber(amount);
  const isSameAccount = Boolean(goal.account_id) && from === goal.account_id;
  const problem = value <= 0 ? 'Add how much you put aside' : isSameAccount ? `${goal.title} is kept in that account. Pick where the money came from.` : null;

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    add({ name: goal.title, amount: value, category: 'Transfer', type: 'TRANSFER', date: new Date().toISOString(), from_account_id: from || undefined, to_account_id: goal.account_id || goal.id }, {
      onSuccess: (id) => {
        haptics.saved();
        showMessage({ text: value >= progress.left ? `You have all of ${goal.title}` : `${formatMoney(value)} added to ${goal.title}`, onUndo: () => undoAdd(id) });
        navigation.goBack();
      },
    });
  };
  const after = goalProgress({ ...goal, savedAmount: (goal.savedAmount ?? 0) + value }, expenses);
  return (
    <FormScreen
      title={`Add to ${goal.title}`}
      detail={`${formatMoney(progress.saved)} of ${formatMoney(goal.targetAmount)} saved`}
      problem={isTried ? problem : null}
      action="Save"
      isBusy={isPending}
      onAction={save}
      footerNote={value > 0 ? <T>{after.left === 0 ? 'That completes it.' : `Then ${formatMoney(after.left)} to go${after.readyOn ? `, ready by ${format(after.readyOn, 'MMMM yyyy')}` : ''}.`}</T> : undefined}
    >
      <MoneyField label="You put aside" autoFocus value={amount} onChange={setAmount} />
      <AccountChoice label="From" selected={from} onPick={setFrom} />
    </FormScreen>
  );
};

/** Moves money towards a goal. It is not counted as spending. */
export const GoalMoneyScreen = () => {
  const { id, amount } = (useRoute().params ?? {}) as { id?: string; amount?: number };
  const { data: goals = [] } = useGoalsQuery();
  const [goal] = useState(() => goals.find((item) => item.id === id));
  return goal ? <MoneyForm goal={goal} suggested={amount} /> : <Gone what="goal" />;
};

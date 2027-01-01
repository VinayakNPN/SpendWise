import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import { useAddGoalMutation, useDeleteGoalMutation, useExpensesQuery, useGoalsQuery, useUpdateGoalMutation } from '../../state/queries';
import type { Goal } from '../../state/types';
import { useToday } from '../../state/useToday';
import { Field, T, TextButton } from '../../ui';
import { AccountChoice, confirmDelete, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { MoneyField } from '../../ui/inputs';
import { toNumber } from '../../utils/money';
import { goalProgress } from '../../utils/plan';
import { useFinance } from '../../utils/useFinance';

const GoalForm = ({ goal }: { goal?: Goal }) => {
  const navigation = useNavigation<any>();
  const { formatMoney, groupDigits } = useFinance();
  const { data: expenses = [] } = useExpensesQuery();
  const { mutate: add, isPending } = useAddGoalMutation();
  const { mutate: update } = useUpdateGoalMutation();
  const { mutate: remove } = useDeleteGoalMutation();
  const plan = useToday();

  const typed = (amount: number | undefined) => (amount ? groupDigits(String(Math.round(amount))) : '');
  const [title, setTitle] = useState(goal?.title ?? '');
  const [target, setTarget] = useState(typed(goal?.targetAmount));
  const [already, setAlready] = useState(typed(goal?.savedAmount));
  const [monthly, setMonthly] = useState(typed(goal?.monthly_contribution));
  const [accountId, setAccountId] = useState(goal?.account_id ?? '');
  const [isTried, setIsTried] = useState(false);

  const draft: Goal = {
    id: goal?.id ?? 'new', title: title.trim(), targetAmount: toNumber(target), savedAmount: toNumber(already), monthly_contribution: toNumber(monthly),
    account_id: accountId || undefined, timelineMonths: 0, category: goal?.category ?? 'Wants', priority: goal?.priority ?? 'Medium', isDebt: goal?.isDebt ?? false, completed: goal?.completed ?? false, createdAt: goal?.createdAt ?? '',
  };
  const { left, months, readyOn } = goalProgress(draft, expenses);
  const problem = !draft.title ? 'Give the goal a name, like Goa trip' : draft.targetAmount <= 0 ? 'Add how much it needs' : null;
  const more = draft.monthly_contribution! - (goal?.completed ? 0 : goal?.monthly_contribution ?? 0);
  const leavesForSpending = plan.parts ? plan.spend - Math.max(0, more - Math.max(0, plan.parts.goals - plan.committed.goals)) : null;

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    const details = { title: draft.title, targetAmount: draft.targetAmount, savedAmount: draft.savedAmount, monthly_contribution: draft.monthly_contribution, timelineMonths: months ?? 0 };
    if (goal) update({ id: goal.id, patch: { ...details, account_id: (accountId || null) as string | undefined } });
    else add({ ...details, account_id: accountId || undefined, category: draft.category, priority: draft.priority, isDebt: false, completed: false });
    haptics.saved();
    navigation.goBack();
  };
  const setDone = (completed: boolean) => {
    if (!goal) return;
    update({ id: goal.id, patch: { completed } });
    if (completed) haptics.saved();
    navigation.goBack();
  };

  const note = draft.targetAmount > 0 && (
    <View>
      <T size={18} weight={700}>{left === 0 ? 'You have all of it' : readyOn ? `Ready by ${format(readyOn, 'MMMM yyyy')}` : 'Add a monthly amount to see when'}</T>
      {leavesForSpending !== null && draft.monthly_contribution! > 0 && left > 0 && <T>{leavesForSpending < 0 ? `That is ${formatMoney(-leavesForSpending)} more than you have left` : `Leaves ${formatMoney(leavesForSpending)} a month to spend`}</T>}
    </View>
  );
  return (
    <FormScreen
      title={goal ? goal.title : 'Add a goal'}
      problem={isTried ? problem : null}
      action="Save"
      isBusy={isPending}
      onAction={save}
      deleteLabel={`Delete ${goal?.title}`}
      onDelete={goal && (() => confirmDelete(goal.title, 'Money you moved to it stays in Activity.', () => { remove(goal.id); navigation.goBack(); }))}
      footerNote={note || undefined}
    >
      <Field label="What for" placeholder="Goa trip" value={title} onChangeText={setTitle} maxLength={40} />
      <MoneyField label="It needs" value={target} onChange={setTarget} />
      <MoneyField label="Already saved" hint="Before you started here" value={already} onChange={setAlready} />
      <MoneyField label="Each month" value={monthly} onChange={setMonthly} />
      <AccountChoice label="Kept in" selected={accountId} onPick={setAccountId} />
      {goal && (
        <View style={{ marginTop: 12 }}>
          {!goal.completed && goal.targetAmount > 0 && <TextButton label={`Add money to ${goal.title}`} onPress={() => navigation.replace('GoalMoney', { id: goal.id })} />}
          {!goal.completed && left > 0 && <TextButton label="Invest for it with a SIP" onPress={() => navigation.replace('AddInvestment', { kind: 'FUND', name: goal.title })} />}
          <TextButton label={goal.completed ? 'Open it again' : 'Mark it done'} onPress={() => setDone(!goal.completed)} />
        </View>
      )}
    </FormScreen>
  );
};

/** Adds a goal, or changes the one given by id. */
export const GoalScreen = () => {
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: goals = [] } = useGoalsQuery();
  const [goal] = useState(() => goals.find((item) => item.id === id));
  return id && !goal ? <Gone what="goal" /> : <GoalForm goal={goal} />;
};

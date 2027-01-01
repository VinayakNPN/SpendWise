import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAccountsQuery, useAddExpenseMutation, useExpensesQuery, useUndoAddExpenseMutation, useUpdateAccountMutation } from '../../state/queries';
import type { Account } from '../../state/types';
import { Row, T, TextButton } from '../../ui';
import { FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { MoneyField } from '../../ui/inputs';
import { useSnackbar } from '../../ui/Snackbar';
import { calculateAccountBalance } from '../../utils/finance';
import { toNumber } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';

const CheckForm = ({ account }: { account: Account }) => {
  const navigation = useNavigation<any>();
  const showMessage = useSnackbar();
  const { formatMoney } = useFinance();
  const { data: expenses = [] } = useExpensesQuery();
  const { mutate: update } = useUpdateAccountMutation();
  const { mutate: add, isPending } = useAddExpenseMutation();
  const { mutate: undoAdd } = useUndoAddExpenseMutation();
  const [typed, setTyped] = useState('');
  const [isTried, setIsTried] = useState(false);

  const expected = calculateAccountBalance(account, expenses);
  const real = toNumber(typed);
  // The field takes whole amounts, so a difference in paise is not a difference
  const difference = typed ? real - Math.round(expected) : 0;
  const matches = typed !== '' && difference === 0;

  const finish = () => {
    update({ id: account.id, patch: { last_reconciled_date: new Date().toISOString(), actual_balance: real } });
    haptics.saved();
    navigation.goBack();
  };
  const save = () => {
    if (!typed) { setIsTried(true); haptics.problem(); return; }
    if (matches) { finish(); return; }
    // An adjustment corrects this account only. It is not spending, so today's number stays as it is
    add({
      name: 'Balance correction', amount: Math.abs(difference), category: 'Adjustment', type: difference > 0 ? 'INCOME' : 'ADJUSTMENT',
      date: new Date().toISOString(), account_id: account.id, note: 'Made while checking the balance',
    }, {
      onSuccess: (id) => {
        showMessage({ text: `${account.name} now matches`, onUndo: () => undoAdd(id) });
        finish();
      },
    });
  };
  return (
    <FormScreen
      title={`Check ${account.name}`}
      detail="Open your bank app or count the cash, and type what is really there."
      problem={isTried && !typed ? 'Type the real balance' : null}
      action={!typed ? 'Check' : matches ? 'It matches, done' : 'Correct the balance'}
      isBusy={isPending}
      onAction={save}
      footerNote={typed && !matches ? <T>{formatMoney(Math.abs(difference))} {difference > 0 ? 'more is there than you logged. Something that came in may be missing.' : 'less is there than you logged. A spend may be missing.'}</T> : undefined}
    >
      <Row title="Logged here" amount={formatMoney(expected)} />
      <MoneyField label="Really there" autoFocus value={typed} onChange={setTyped} />
      {typed !== '' && !matches && <View style={{ marginTop: 12 }}><TextButton label="Log what is missing instead" onPress={() => navigation.navigate('Add')} /></View>}
    </FormScreen>
  );
};

/** Compares an account with the real balance, and closes the gap. */
export const ReconcileScreen = () => {
  const { accountId } = (useRoute().params ?? {}) as { accountId?: string };
  const { data: accounts = [] } = useAccountsQuery();
  const account = accounts.find((item) => item.id === accountId);
  return account ? <CheckForm account={account} /> : <Gone what="account" />;
};

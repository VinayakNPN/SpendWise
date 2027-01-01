import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAccountsQuery, useAddAccountMutation, useDeleteAccountMutation, useExpensesQuery, useUpdateAccountMutation } from '../../state/queries';
import type { Account, AccountType } from '../../state/types';
import { Field } from '../../ui';
import { confirmDelete, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { Choice, MoneyField } from '../../ui/inputs';
import { toNumber } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';
import { ACCOUNT_KINDS } from './accountKinds';

const AccountForm = ({ account }: { account?: Account }) => {
  const navigation = useNavigation<any>();
  const { groupDigits } = useFinance();
  const { data: expenses = [] } = useExpensesQuery();
  const { mutate: add, isPending } = useAddAccountMutation();
  const { mutate: update } = useUpdateAccountMutation();
  const { mutate: remove } = useDeleteAccountMutation();

  const opening = account?.opening_balance ?? account?.balance ?? 0;
  const typedOpening = opening ? groupDigits(String(Math.round(opening))) : '';
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'BANK');
  const [balance, setBalance] = useState(typedOpening);
  const [isTried, setIsTried] = useState(false);
  const problem = name.trim() ? null : 'Give it a name, like HDFC savings';

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    // An untouched balance keeps its paise
    const amount = account && balance === typedOpening ? opening : toNumber(balance);
    const details = { name: name.trim(), type, balance: amount, opening_balance: amount };
    if (account) update({ id: account.id, patch: details });
    else add(details);
    haptics.saved();
    navigation.goBack();
  };
  const askDelete = () => {
    if (!account) return;
    const used = expenses.filter((entry) => [entry.account_id, entry.from_account_id, entry.to_account_id].includes(account.id)).length;
    if (used > 0) {
      Alert.alert(`${account.name} is in use`, `${used} ${used === 1 ? 'entry uses' : 'entries use'} it. Move or delete ${used === 1 ? 'it' : 'them'} first, or keep the account.`);
      return;
    }
    confirmDelete(account.name, 'Nothing is logged from it.', () => { remove(account.id); navigation.navigate('Accounts'); });
  };
  return (
    <FormScreen title={account ? account.name : 'Add an account'} problem={isTried ? problem : null} action="Save" isBusy={isPending} onAction={save} onDelete={account && askDelete} deleteLabel={`Delete ${account?.name}`}>
      <Field label="Name" placeholder="HDFC savings" value={name} onChangeText={setName} maxLength={40} />
      <MoneyField label={account ? 'Started with' : 'In it now'} hint={account ? 'Before the first entry here' : undefined} value={balance} onChange={setBalance} />
      <Choice label="Kind" options={ACCOUNT_KINDS} selected={type} onPick={(id) => setType(id as AccountType)} />
    </FormScreen>
  );
};

export const AccountEditScreen = () => {
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: accounts = [] } = useAccountsQuery();
  const [account] = useState(() => accounts.find((item) => item.id === id));
  return id && !account ? <Gone what="account" /> : <AccountForm account={account} />;
};

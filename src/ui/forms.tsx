import React from 'react';
import { Alert, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAccountsQuery } from '../state/queries';
import { Button, IconButton, PageTitle, Screen, T, usePalette } from './index';
import { Choice } from './inputs';

/** Asks before something is gone for good. */
export const confirmDelete = (name: string, body: string, onDelete: () => void) =>
  Alert.alert(`Delete ${name}?`, body, [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: onDelete }]);

type Props = {
  title: string;
  detail?: string;
  children: React.ReactNode;
  /** What is missing. Shown once the person has tried to save. */
  problem?: string | null;
  action: string;
  onAction: () => void;
  isBusy?: boolean;
  onDelete?: () => void;
  deleteLabel?: string;
  /** Above the button, when there is something to say. */
  footerNote?: React.ReactNode;
};

/** A page with a few answers and one button, used for everything that is added or edited. */
export const FormScreen = ({ title, detail, children, problem, action, onAction, isBusy = false, onDelete, deleteLabel, footerNote }: Props) => {
  const navigation = useNavigation();
  const palette = usePalette();
  const footer = (
    <>
      {problem ? <T weight={600} color={palette.down} accessibilityLiveRegion="assertive">{problem}</T> : footerNote}
      <Button kind="marigold" label={action} disabled={isBusy} onPress={onAction} />
    </>
  );
  return (
    <Screen footer={footer}>
      <PageTitle
        icon="x"
        title={title}
        detail={detail}
        onBack={() => navigation.goBack()}
        action={onDelete && <IconButton icon="trash-2" label={deleteLabel ?? 'Delete'} end onPress={onDelete} />}
      />
      {children}
    </Screen>
  );
};

/** Which account the money leaves or enters. Hidden until there is one. */
export const AccountChoice = ({ label, selected, onPick, allowNone = true }: { label: string; selected: string; onPick: (id: string) => void; allowNone?: boolean }) => {
  const { data: accounts = [] } = useAccountsQuery();
  if (accounts.length === 0) return null;
  const options = accounts.map(({ id, name }) => ({ id, label: name }));
  return <Choice label={label} options={allowNone ? [...options, { id: '', label: 'No account' }] : options} selected={selected} onPick={onPick} />;
};

/** A screen for something that was deleted while it was open. */
export const Gone = ({ what }: { what: string }) => {
  const navigation = useNavigation();
  return (
    <Screen>
      <PageTitle title={`This ${what} is gone`} detail="It was deleted." onBack={() => navigation.goBack()} />
      <View />
    </Screen>
  );
};

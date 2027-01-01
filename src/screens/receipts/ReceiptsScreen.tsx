import React from 'react';
import { Alert, Image, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { PressableScale } from '../../components/PressableScale';
import { useDeletePaymentQueueItemMutation, useExpensesQuery, usePaymentQueueQuery } from '../../state/queries';
import type { PaymentQueueItem } from '../../state/types';
import { Button, PageTitle, Row, Screen, SectionTitle, T, TextButton, usePalette } from '../../ui';
import { useFinance } from '../../utils/useFinance';

/** Payment pictures shared to the app, waiting to be looked over once. */
export const ReceiptsScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { data: queue = [] } = usePaymentQueueQuery();
  const { data: expenses = [] } = useExpensesQuery();
  const { mutate: remove } = useDeletePaymentQueueItemMutation();

  const waiting = queue.filter((item) => item.status === 'PENDING');
  const unconfirmed = expenses.filter((entry) => entry.status === 'PENDING');
  const done = queue.filter((item) => item.status !== 'PENDING');
  const count = waiting.length + unconfirmed.length;

  const clearDone = () => Alert.alert('Delete these pictures?', 'The spends you saved from them stay.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => done.forEach(({ id }) => remove(id)) },
  ]);
  const picture = (item: PaymentQueueItem) => (
    <PressableScale key={item.id} accessibilityRole="button" accessibilityLabel={`Picture from ${format(new Date(item.created_at), 'd MMMM')}, not checked yet`} onPress={() => navigation.navigate('Receipt', { id: item.id })} style={{ width: '47%', gap: 8 }}>
      <Image source={{ uri: item.image_uri }} resizeMode="cover" style={{ height: 180, borderRadius: 16, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.soft }} />
      <T weight={600}>{item.name || 'To check'}</T>
      <T size={14} color={palette.muted}>Shared {format(new Date(item.created_at), 'EEE d MMM')}</T>
    </PressableScale>
  );
  return (
    <Screen>
      <PageTitle title={count > 0 ? `${count} to check` : 'Receipts'} detail={count > 0 ? 'Nothing counts until you have looked at it.' : undefined} onBack={() => navigation.goBack()} />
      {count === 0 && (
        <View style={{ gap: 12 }}>
          <T size={22} weight={700}>Nothing to check</T>
          <T color={palette.muted}>In any payment app, take a screenshot, tap Share and pick this app. The picture waits here and never leaves your phone.</T>
          <Button kind="outline" label="Log a spend by hand" onPress={() => navigation.navigate('Add')} />
        </View>
      )}
      <View style={{ gap: 20 }}>
        {waiting.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 }}>{waiting.map(picture)}</View>}
        {unconfirmed.length > 0 && (
          <View>
            {unconfirmed.map((entry, index) => <Row key={entry.id} title={entry.name} detail={format(new Date(entry.date), 'EEE d MMM')} amount={formatMoney(entry.amount)} onPress={() => navigation.navigate('Receipt', { expenseId: entry.id })} isLast={index === unconfirmed.length - 1} />)}
          </View>
        )}
        {done.length > 0 && (
          <View>
            <SectionTitle title="Looked at" />
            <T color={palette.muted}>{done.length} {done.length === 1 ? 'picture is' : 'pictures are'} still taking up space.</T>
            <TextButton label="Delete these pictures" onPress={clearDone} />
          </View>
        )}
      </View>
    </Screen>
  );
};

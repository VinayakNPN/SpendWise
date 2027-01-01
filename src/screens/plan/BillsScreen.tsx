import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { endOfDay, format } from 'date-fns';
import { useRecurringPaymentsQuery } from '../../state/queries';
import type { RecurringPayment } from '../../state/types';
import { Button, PageTitle, Row, Screen, SectionTitle, T, usePalette } from '../../ui';
import { categoryIcon } from '../../ui/categoryIcon';
import { useFinance } from '../../utils/useFinance';
import { dueText, FREQUENCY_TEXT } from './shared';

/** Everything that repeats, the next to pay first. */
export const BillsScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { data: payments = [] } = useRecurringPaymentsQuery();

  const today = endOfDay(new Date());
  const isDue = (payment: RecurringPayment) => new Date(payment.next_due) <= today;
  const due = payments.filter(isDue);
  const later = payments.filter((payment) => !isDue(payment));

  const rows = (items: RecurringPayment[]) => items.map((payment, index) => (
    <Row
      key={payment.id}
      icon={categoryIcon(payment.category)}
      title={payment.name}
      detail={dueText(new Date(payment.next_due))}
      amount={formatMoney(payment.amount)}
      note={FREQUENCY_TEXT[payment.frequency]}
      onPress={() => navigation.navigate('Bill', { id: payment.id })}
      isLast={index === items.length - 1}
    />
  ));
  return (
    <Screen footer={<Button kind="marigold" label="Add a bill" onPress={() => navigation.navigate('Bill')} />}>
      <PageTitle title="Rent and bills" detail="Set aside before you see your number for the day" onBack={() => navigation.goBack()} />
      {payments.length === 0 && (
        <View style={{ gap: 12 }}>
          <T size={22} weight={700}>No bills yet</T>
          <T color={palette.muted}>Add rent, electricity, phone and subscriptions. You get a reminder the evening before, and your number for the day stays honest.</T>
        </View>
      )}
      <View style={{ gap: 20 }}>
        {due.length > 0 && <View><SectionTitle title="To pay now" />{rows(due)}</View>}
        {later.length > 0 && <View><SectionTitle title="Coming up" />{rows(later)}</View>}
      </View>
    </Screen>
  );
};

import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { useDebtsQuery } from '../../state/queries';
import { Button, PageTitle, Row, Screen, T, usePalette } from '../../ui';
import { loanPlan } from '../../utils/plan';
import { useFinance } from '../../utils/useFinance';

/** What is still owed, and when each loan ends. */
export const LoansScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney } = useFinance();
  const { data: debts = [] } = useDebtsQuery();
  const total = debts.reduce((sum, debt) => sum + debt.outstanding, 0);

  return (
    <Screen footer={<Button kind="marigold" label="Add a loan" onPress={() => navigation.navigate('Loan')} />}>
      <PageTitle title="Loans" onBack={() => navigation.goBack()} />
      {debts.length === 0 ? (
        <View style={{ gap: 12 }}>
          <T size={22} weight={700}>No loans here</T>
          <T color={palette.muted}>Add an EMI, a card balance or money you owe someone. The payment is set aside each month and you see the month it ends.</T>
        </View>
      ) : (
        <>
          <View accessible style={{ marginBottom: 12 }}>
            <T size={18} weight={600}>Left to pay</T>
            <T size={48} weight={800} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{formatMoney(total)}</T>
          </View>
          {debts.map((debt, index) => {
            const plan = loanPlan(debt);
            return (
              <Row
                key={debt.id}
                icon="credit-card"
                title={debt.name}
                detail={debt.outstanding <= 0 ? 'Cleared' : plan ? `Ends ${format(plan.endsOn, 'MMM yyyy')}` : debt.min_payment > 0 ? 'The payment does not cover the interest' : 'No monthly payment set'}
                amount={formatMoney(debt.outstanding)}
                note={debt.outstanding > 0 && debt.min_payment > 0 ? `${formatMoney(debt.min_payment)} a month` : undefined}
                onPress={() => navigation.navigate('Loan', { id: debt.id })}
                isLast={index === debts.length - 1}
              />
            );
          })}
        </>
      )}
    </Screen>
  );
};

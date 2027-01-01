import { useMemo } from 'react';
import { planToday } from '../utils/today';
import { useAppStore } from './AppStore';
import { useCategoriesQuery, useDebtsQuery, useExpensesQuery, useGoalsQuery, useInvestmentsQuery, useRecurringPaymentsQuery } from './queries';

/** Today's number and everything it is made of, from what is saved on the phone. */
export const useToday = () => {
  const { budget } = useAppStore();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: categories = [] } = useCategoriesQuery();
  const { data: payments = [] } = useRecurringPaymentsQuery();
  const { data: debts = [] } = useDebtsQuery();
  const { data: goals = [] } = useGoalsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  return useMemo(
    () => planToday({ budget, expenses, categories, payments, debts, goals, investments }),
    [budget, expenses, categories, payments, debts, goals, investments],
  );
};

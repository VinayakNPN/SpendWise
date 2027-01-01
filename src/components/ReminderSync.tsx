import { useEffect } from 'react';
import { AppState } from 'react-native';
import { syncReminders } from '../services/notifications';
import { useAppStore } from '../state/AppStore';
import { useExpensesQuery, useInvestmentsQuery, useRecurringPaymentsQuery } from '../state/queries';
import { planReminders } from '../utils/reminders';

/** Keeps the phone's reminder queue in step with the data. Renders nothing. */
export const ReminderSync = () => {
  const { preferences } = useAppStore();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: payments = [] } = useRecurringPaymentsQuery();
  const { data: investments = [] } = useInvestmentsQuery();
  const { dailyReminder, isPrivacyEnabled, currency } = preferences;

  useEffect(() => {
    const sync = () => {
      const reminders = planReminders({ now: new Date(), expenses, payments, investments, eveningReminder: dailyReminder, hideAmounts: isPrivacyEnabled, currency });
      // Ask for permission only once the app has been used, when a reminder makes sense
      syncReminders(reminders, expenses.length + payments.length + investments.length > 0);
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') sync(); });
    return () => subscription.remove();
  }, [expenses, payments, investments, dailyReminder, isPrivacyEnabled, currency]);

  return null;
};

import { useAppStore } from '../state/AppStore';
import { CURRENCIES, formatMoney, groupDigits } from './money';

/** Money as this person wants to see it: their currency, and hidden when they asked for that. */
export const useFinance = () => {
  const { preferences } = useAppStore();
  const currency = preferences.currency ?? 'INR';
  return {
    currency,
    symbol: CURRENCIES[currency].symbol.trim(),
    formatMoney: (value: number | string | undefined | null) => formatMoney(value, preferences.isPrivacyEnabled, currency),
    groupDigits: (text: string) => groupDigits(text, currency),
  };
};

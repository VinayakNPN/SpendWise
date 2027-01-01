import type { CurrencyCode } from '../state/types';

export const CURRENCIES: Record<CurrencyCode, { symbol: string; name: string; locale: string }> = {
  INR: { symbol: '₹', name: 'Indian rupee', locale: 'en-IN' },
  USD: { symbol: '$', name: 'US dollar', locale: 'en-US' },
  EUR: { symbol: '€', name: 'Euro', locale: 'en-US' },
  GBP: { symbol: '£', name: 'British pound', locale: 'en-GB' },
  AED: { symbol: 'AED ', name: 'UAE dirham', locale: 'en-US' },
};
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

const HIDDEN = '•••••';

export const formatMoney = (value: number | string | undefined | null, isHidden = false, currency: CurrencyCode = 'INR'): string => {
  const { symbol, locale } = CURRENCIES[currency];
  if (isHidden) return `${symbol}${HIDDEN}`;
  const amount = Math.round(Number(value)) || 0;
  return `${symbol}${amount.toLocaleString(locale)}`;
};

/** Digits only, grouped while typing: 109870 becomes 1,09,870 for rupees. */
export const groupDigits = (text: string, currency: CurrencyCode = 'INR'): string => {
  const digits = text.replace(/[^0-9]/g, '').slice(0, 10);
  return digits ? Number(digits).toLocaleString(CURRENCIES[currency].locale) : '';
};

export const toNumber = (text: string): number => Number(text.replace(/[^0-9.]/g, '')) || 0;

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CurrencyCode } from '../state/types';

export type Rate = { rate: number; /** "2027-01-14", the day the bank published it. */ date: string };

const TIMEOUT_MS = 8000;
const storageKey = (from: CurrencyCode, to: CurrencyCode) => `rate-${from}-${to}`;

/** The European Central Bank's latest rate. Only the two currency codes are sent. */
const fetchRate = async (from: CurrencyCode, to: CurrencyCode): Promise<Rate> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Rate service answered ${response.status}`);
    const body = await response.json();
    const rate = body?.rates?.[to];
    if (!(rate > 0) || typeof body.date !== 'string') throw new Error('Rate service sent no rate');
    return { rate, date: body.date };
  } finally {
    clearTimeout(timer);
  }
};

/** Today's rate, or the last one saved on this phone when there is no internet. Null when there is neither. */
export const getRate = async (from: CurrencyCode, to: CurrencyCode): Promise<(Rate & { isSaved: boolean }) | null> => {
  try {
    const latest = await fetchRate(from, to);
    await AsyncStorage.setItem(storageKey(from, to), JSON.stringify(latest));
    return { ...latest, isSaved: false };
  } catch (error) {
    console.warn('Using the saved exchange rate:', error);
    const saved = await AsyncStorage.getItem(storageKey(from, to));
    return saved ? { ...(JSON.parse(saved) as Rate), isSaved: true } : null;
  }
};

import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { format, parseISO } from 'date-fns';
import { getRate } from '../services/rates';
import type { CurrencyCode } from '../state/types';
import { CURRENCIES, CURRENCY_CODES, groupDigits, toNumber } from '../utils/money';
import { useFinance } from '../utils/useFinance';
import { Field, T, usePalette } from './index';
import { Choice, MoneyField } from './inputs';

export type Abroad = { currency: CurrencyCode; amount: string; rate: string; reached: string };

export const emptyAbroad = (home: CurrencyCode): Abroad => ({ currency: home === 'USD' ? 'EUR' : 'USD', amount: '', rate: '', reached: '' });

/** What foreign money counts as at home: what reached the bank if that is known, or the amount at the rate. */
export const abroadTotal = ({ amount, rate, reached }: Abroad) => toNumber(reached) || Math.round(toNumber(amount) * toNumber(rate));

/** Money earned in another currency. The latest rate is filled in, and a typed one wins. */
export const AbroadFields = ({ value, onChange, isMonthly = false }: { value: Abroad; onChange: (value: Abroad) => void; isMonthly?: boolean }) => {
  const palette = usePalette();
  const { currency: home, symbol } = useFinance();
  const [found, setFound] = useState<Awaited<ReturnType<typeof getRate>> | 'loading'>('loading');
  const { currency } = value;

  useEffect(() => {
    let isCurrent = true;
    setFound('loading');
    getRate(currency, home).then((rate) => { if (isCurrent) setFound(rate); });
    return () => { isCurrent = false; };
  }, [currency, home]);

  const rateFound = found !== 'loading' && found ? found.rate.toFixed(2) : '';
  // Fills an empty rate once it arrives, and never replaces one that was typed
  useEffect(() => { if (rateFound && !value.rate) onChange({ ...value, rate: rateFound }); }, [rateFound]); // eslint-disable-line react-hooks/exhaustive-deps

  const hint = value.rate && value.rate !== rateFound ? 'The rate you typed'
    : found === 'loading' ? 'Looking up the latest rate'
      : found ? `European Central Bank, ${format(parseISO(found.date), 'd MMM')}${found.isSaved ? ', saved earlier' : ''}` : 'No rate found. Type the one you got.';
  const foreign = CURRENCIES[currency];
  return (
    <View>
      <Choice label="Paid in" options={CURRENCY_CODES.filter((code) => code !== home).map((code) => ({ id: code, label: code === 'AED' ? code : `${CURRENCIES[code].symbol} ${code}` }))} selected={currency} onPick={(id) => onChange({ ...value, currency: id as CurrencyCode, rate: '' })} />
      <Field label={`${isMonthly ? 'In a usual month' : 'They paid'}, ${foreign.symbol.trim()}`} placeholder="0" keyboardType="number-pad" value={value.amount} onChangeText={(text) => onChange({ ...value, amount: groupDigits(text, currency) })} />
      <Field label={`Rate, ${symbol} for ${foreign.symbol}1`} hint={hint} placeholder="0" keyboardType="decimal-pad" value={value.rate} onChangeText={(text) => onChange({ ...value, rate: text.replace(/[^0-9.]/g, '').slice(0, 8) })} />
      {!isMonthly && <MoneyField label="Reached your bank" hint="After fees, if you know it" value={value.reached} onChange={(reached) => onChange({ ...value, reached })} />}
      {toNumber(value.reached) > 0 && toNumber(value.amount) * toNumber(value.rate) > toNumber(value.reached) && (
        <T color={palette.muted} style={{ marginTop: 8 }}>The bank or transfer app kept {symbol}{groupDigits(String(Math.round(toNumber(value.amount) * toNumber(value.rate) - toNumber(value.reached))), home)}.</T>
      )}
    </View>
  );
};

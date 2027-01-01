import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useAppStore } from '../../state/AppStore';
import type { CurrencyCode } from '../../state/types';
import { Field, T, usePalette } from '../../ui';
import { FormScreen } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { Choice } from '../../ui/inputs';
import { CURRENCIES, CURRENCY_CODES } from '../../utils/money';

export const currencyOptions = CURRENCY_CODES.map((code) => ({ id: code, label: code === 'AED' ? code : `${CURRENCIES[code].symbol} ${code}` }));

export const ProfileScreen = () => {
  const navigation = useNavigation();
  const palette = usePalette();
  const { preferences, setPreferences } = useAppStore();
  const [name, setName] = useState(preferences.name ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(preferences.currency);
  const save = () => {
    setPreferences({ ...preferences, name: name.trim() || undefined, currency });
    haptics.saved();
    navigation.goBack();
  };
  return (
    <FormScreen title="Name and currency" action="Save" onAction={save}>
      <Field label="Your name" placeholder="Optional" value={name} onChangeText={setName} maxLength={30} autoCapitalize="words" />
      <Choice label="Show my money in" options={currencyOptions} selected={currency} onPick={(id) => setCurrency(id as CurrencyCode)} />
      {currency !== preferences.currency && <T color={palette.muted} style={{ marginTop: 12 }}>Only the sign changes. Amounts you already entered are not converted.</T>}
    </FormScreen>
  );
};

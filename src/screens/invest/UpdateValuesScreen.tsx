import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useInvestmentsQuery, useSaveInvestmentValuesMutation } from '../../state/queries';
import { Button, IconButton, Screen, T, usePalette } from '../../ui';
import { kindOf, valueInvestment } from '../../utils/investments';
import { useFinance } from '../../utils/useFinance';
import { dayAndMonth, gainText, toNumber } from './shared';

/** One screen for every fund and share, so a monthly update takes under a minute. */
export const UpdateValuesScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { formatMoney, groupDigits, symbol } = useFinance();
  const { data: investments = [] } = useInvestmentsQuery();
  const { mutate: saveValues, isPending } = useSaveInvestmentValuesMutation();
  const [typed, setTyped] = useState<Record<string, string>>({});

  const rows = investments
    .filter((investment) => kindOf(investment) === 'FUND' || kindOf(investment) === 'SHARES')
    .map((investment) => {
      const valuation = valueInvestment(investment);
      const entered = typed[investment.id];
      const value = entered ? toNumber(entered) : valuation.value;
      return { investment, entered, value, invested: valuation.invested, isKnown: Boolean(entered || valuation.valuedOn), valuedOn: valuation.valuedOn };
    });
  const changed = rows.filter((row) => row.entered).map((row) => ({ id: row.investment.id, value: row.value }));
  const total = { value: rows.reduce((sum, row) => sum + row.value, 0), invested: rows.reduce((sum, row) => sum + row.invested, 0) };

  const footer = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flexShrink: 1 }}>
          <T weight={600} color={palette.onLeaf}>Together</T>
          <T weight={600} color={palette.onLeaf}>{gainText(total, formatMoney)}</T>
        </View>
        <T size={48} weight={800} color={palette.onLeaf} numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{formatMoney(total.value)}</T>
      </View>
      <Button kind="marigold" label={`Save for ${dayAndMonth(new Date())}`} disabled={changed.length === 0 || isPending} onPress={() => saveValues(changed, { onSuccess: () => navigation.goBack() })} />
    </>
  );

  return (
    <Screen footer={footer} footerTone="leaf">
      <IconButton icon="x" label="Close" onPress={() => navigation.goBack()} />
      <T size={30} weight={700}>What are they worth today?</T>
      <T color={palette.muted} style={{ marginTop: 8, marginBottom: 10 }}>Copy the current value from Groww, Zerodha or your app. Once a month is enough.</T>
      {rows.map(({ investment, entered, value, invested, isKnown, valuedOn }) => (
        <View key={investment.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, borderBottomWidth: 1, borderBottomColor: palette.line }}>
          <View style={{ flex: 1 }}>
            <T size={18} weight={600}>{investment.name}</T>
            <T size={14} weight={600} color={!isKnown ? palette.muted : value < invested ? palette.down : palette.up}>
              {isKnown ? `${gainText({ value, invested }, formatMoney)} on ${formatMoney(invested)}` : `You put in ${formatMoney(invested)}`}
            </T>
            {valuedOn && !entered && <T size={14} color={palette.muted}>Last updated {dayAndMonth(valuedOn)}</T>}
          </View>
          <T size={22} weight={700}>{symbol}</T>
          <TextInput
            accessibilityLabel={`Worth of ${investment.name} today`}
            keyboardType="number-pad"
            value={entered ?? ''}
            placeholder={groupDigits(String(Math.round(value)))}
            placeholderTextColor={palette.muted}
            onChangeText={(text) => setTyped((current) => ({ ...current, [investment.id]: groupDigits(text) }))}
            style={{ width: 120, minHeight: 56, padding: 0, textAlign: 'right', color: palette.text, fontFamily: 'AnekLatin_600SemiBold', fontSize: 22, borderBottomWidth: 2, borderBottomColor: palette.rule }}
          />
        </View>
      ))}
    </Screen>
  );
};

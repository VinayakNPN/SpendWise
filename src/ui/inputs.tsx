import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInputProps, useWindowDimensions, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { format, isToday } from 'date-fns';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { PressableScale } from '../components/PressableScale';
import { useFinance } from '../utils/useFinance';
import { haptics } from './haptics';
import { Chip, Field, T, usePalette } from './index';
import { DURATION, move, useLargeText } from './motion';

type IconName = keyof typeof Feather.glyphMap;

/** A value that opens its choices when tapped. */
export const Selector = ({ label, value, isOpen, onPress }: { label: string; value: string; isOpen?: boolean; onPress: () => void }) => {
  const palette = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} accessibilityState={{ expanded: isOpen }} onPress={onPress} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
      <T weight={600} numberOfLines={1} style={{ flex: 1 }}>{value}</T>
      <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={palette.muted} />
    </Pressable>
  );
};

export type Option = { id: string; label: string; icon?: IconName };

/** One line of chips that scrolls to the picked one, so an automatic pick is always seen. */
export const ChipLine = ({ options, selected, onPick }: { options: Option[]; selected: string; onPick: (id: string) => void }) => {
  const gutter = useWindowDimensions().width < 380 ? 16 : 24;
  const scroller = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = places.current[selected];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - gutter), animated: true });
  }, [selected, gutter]);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -gutter, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
      {options.map(({ id, label, icon }) => (
        <View key={id} onLayout={(event) => {
          const { x } = event.nativeEvent.layout;
          // What was picked before the line opened is scrolled to as soon as its place is known
          if (places.current[id] === undefined && id === selected) scroller.current?.scrollTo({ x: Math.max(0, x - gutter), animated: false });
          places.current[id] = x;
        }}>
          <Chip label={label} icon={icon} selected={selected === id} onPress={() => onPick(id)} />
        </View>
      ))}
    </ScrollView>
  );
};

/** A question answered by picking one of a few. */
export const Choice = ({ label, ...line }: { label: string } & React.ComponentProps<typeof ChipLine>) => (
  <View style={{ gap: 8, paddingTop: 20 }}>
    <T size={18} weight={600}>{label}</T>
    <ChipLine {...line} />
  </View>
);

/** Two or three views of the same thing, all visible at once. */
export const Segments = <Id extends string>({ options, selected, onPick, tint }: { options: { id: Id; label: string }[]; selected: Id; onPick: (id: Id) => void; tint?: { track: string; text: string; picked: string; onPicked: string } }) => {
  const palette = usePalette();
  const look = tint ?? { track: palette.soft, text: palette.text, picked: palette.strong, onPicked: palette.onStrong };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: look.track, borderRadius: 16 }}>
      {options.map(({ id, label }) => (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: id === selected }} onPress={() => onPick(id)} style={{ flexGrow: 1, minHeight: 48, paddingHorizontal: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: id === selected ? look.picked : 'transparent' }}>
          <T weight={600} color={id === selected ? look.onPicked : look.text} maxFontSizeMultiplier={1.5}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
};

/** Money, grouped while it is typed. */
export const MoneyField = ({ label, value, onChange, ...rest }: Omit<TextInputProps, 'onChange' | 'value'> & { label: string; hint?: string; value: string; onChange: (text: string) => void }) => {
  const { symbol, groupDigits } = useFinance();
  return <Field placeholder="0" keyboardType="number-pad" {...rest} label={`${label}, ${symbol}`} value={value} onChangeText={(text) => onChange(groupDigits(text))} />;
};

/** Opens the phone's own calendar. */
export const DateField = ({ label, hint, value, onChange, minimumDate, maximumDate }: { label: string; hint?: string; value: Date; onChange: (date: Date) => void; minimumDate?: Date; maximumDate?: Date }) => {
  const palette = usePalette();
  const shown = isToday(value) ? 'Today' : format(value, 'd MMM yyyy');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${shown}`}
      onPress={() => DateTimePickerAndroid.open({ value, mode: 'date', minimumDate, maximumDate, onValueChange: (_event, date) => onChange(date) })}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 12, borderBottomWidth: 2, borderBottomColor: palette.rule }}
    >
      <View style={{ flex: 1 }}>
        <T size={18} weight={600}>{label}</T>
        {hint ? <T size={14} color={palette.muted}>{hint}</T> : null}
      </View>
      <T size={22} weight={600}>{shown}</T>
      <Feather name="calendar" size={20} color={palette.muted} />
    </Pressable>
  );
};

/** A setting that is on or off. The whole line can be tapped. */
export const ToggleRow = ({ icon, title, detail, value, onChange, isLast = false }: { icon?: IconName; title: string; detail?: string; value: boolean; onChange: (value: boolean) => void; isLast?: boolean }) => {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: detail ? 72 : 56, paddingVertical: 8, borderBottomWidth: isLast ? 0 : 1, borderBottomColor: palette.line }}
    >
      {icon && <Feather name={icon} size={20} color={palette.muted} />}
      <View style={{ flex: 1 }}>
        <T weight={600}>{title}</T>
        {detail ? <T size={14} color={palette.muted}>{detail}</T> : null}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} trackColor={{ true: palette.up, false: palette.soft }} thumbColor={value ? '#FFFFFF' : palette.muted} />
      </View>
    </Pressable>
  );
};

const AMOUNT_STEP = 500;

/** An amount changed in steps, or typed by a tap elsewhere. Each step gives a light tick. */
export const Stepper = ({ label = 'Each month', detail, swatch, amount, min = AMOUNT_STEP, step = AMOUNT_STEP, size = 30, onChange }: { label?: string; detail?: string; swatch?: string; amount: number; min?: number; step?: number; size?: 30 | 22; onChange: (amount: number) => void }) => {
  const palette = usePalette();
  const isLarge = useLargeText();
  const { formatMoney } = useFinance();
  const canLower = amount > min;
  const button = (by: number, name: string, sign: string, isOff = false) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: isOff }}
      disabled={isOff}
      // Lands on round steps even when the starting amount is not one
      onPress={() => { haptics.tick(); onChange(Math.max(min, by > 0 ? (Math.floor(amount / step) + 1) * step : (Math.ceil(amount / step) - 1) * step)); }}
      style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: palette.soft, alignItems: 'center', justifyContent: 'center' }}
    >
      <T size={22} weight={700} maxFontSizeMultiplier={1.4} style={{ opacity: isOff ? 0.35 : 1 }}>{sign}</T>
    </PressableScale>
  );
  return (
    <View style={{ flexDirection: isLarge ? 'column' : 'row', alignItems: isLarge ? 'flex-start' : 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8 }}>
      <View style={{ flex: isLarge ? undefined : 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {swatch && <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: swatch }} />}
        <View style={{ flexShrink: 1 }}>
          <T size={size === 30 ? 18 : 16} weight={600}>{label}</T>
          {detail ? <T size={14} color={palette.muted}>{detail}</T> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {button(-step, `Lower ${label} by ${step}`, '−', !canLower)}
        <T size={size} weight={700} style={{ minWidth: size === 30 ? 104 : 80, textAlign: 'center' }} accessibilityLiveRegion="polite" accessibilityLabel={`${label}, ${formatMoney(amount)}`}>{formatMoney(amount)}</T>
        {button(step, `Raise ${label} by ${step}`, '+')}
      </View>
    </View>
  );
};

const DAY_HEIGHT = 48;

/** Days of a month. The marker slides to the picked day. Days 1 to 28 exist in every month. */
export const DayPicker = ({ day, days = 28, onChange }: { day: number; days?: 28 | 31; onChange: (day: number) => void }) => {
  const palette = usePalette();
  const [cell, setCell] = useState(0);
  const x = ((day - 1) % 7) * cell;
  const y = Math.floor((day - 1) / 7) * DAY_HEIGHT;
  const markerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: withTiming(x, move(DURATION.change)) }, { translateY: withTiming(y, move(DURATION.change)) }],
  }));
  return (
    <View onLayout={(event) => setCell(event.nativeEvent.layout.width / 7)} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {cell > 0 && <Animated.View key={cell} style={[{ position: 'absolute', width: cell, height: DAY_HEIGHT, borderRadius: 16, backgroundColor: palette.leaf }, markerStyle]} />}
      {Array.from({ length: days }, (_, index) => index + 1).map((option) => {
        const selected = option === day;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={`Day ${option}`}
            accessibilityState={{ selected }}
            onPress={() => { if (!selected) { haptics.tick(); onChange(option); } }}
            style={{ width: `${100 / 7}%`, height: DAY_HEIGHT, alignItems: 'center', justifyContent: 'center' }}
          >
            <T weight={selected ? 600 : 500} color={selected ? palette.onLeaf : palette.text} maxFontSizeMultiplier={1.5}>{option}</T>
          </Pressable>
        );
      })}
    </View>
  );
};

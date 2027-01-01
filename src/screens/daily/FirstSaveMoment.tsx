import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, RollingNumber, T, usePalette } from '../../ui';
import { Flower } from '../../ui/Garland';
import { DURATION } from '../../ui/motion';
import { useFinance } from '../../utils/useFinance';

type Props = { before: number; after: number; streakLength: number; onUndo: () => void; onDone: () => void };

/** Shown once a day, after the first spend. It waits for the person, and a tap skips the counting. */
export const FirstSaveMoment = ({ before, after, streakLength, onUndo, onDone }: Props) => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { formatMoney } = useFinance();
  const [isSkipped, setIsSkipped] = useState(false);
  const [target, setTarget] = useState(before);
  useEffect(() => {
    const timer = setTimeout(() => setTarget(after), DURATION.enter); // the flower opens first
    return () => clearTimeout(timer);
  }, [after]);

  const isOver = after < 0;
  const title = isOver ? 'Saved. Over today by' : 'Saved. Still yours today';
  return (
    <Animated.View entering={FadeIn.duration(DURATION.change)} style={[StyleSheet.absoluteFill, { backgroundColor: palette.marigold }]}>
      <StatusBar style="dark" />
      <Pressable
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${title}, ${formatMoney(Math.abs(after))}. Day ${streakLength} is on your garland.`}
        onPress={() => { setIsSkipped(true); setTarget(after); }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top, paddingHorizontal: 24 }}
      >
        <Flower size={192} />
        <T size={22} weight={700} color={palette.onMarigold} style={{ marginTop: 24, textAlign: 'center' }}>{title}</T>
        <RollingNumber
          size={88}
          weight={800}
          color={palette.onMarigold}
          from={before}
          value={target}
          duration={isSkipped ? 1 : DURATION.moment}
          format={(value) => formatMoney(Math.abs(value))}
          style={{ lineHeight: 96, letterSpacing: -3 }}
        />
        <T size={18} weight={600} color={palette.onMarigold} style={{ marginTop: 8, textAlign: 'center' }}>Day {streakLength} is on your garland</T>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingBottom: insets.bottom + 24 }}>
        <View style={{ flex: 1 }}>
          <Button kind="onMarigoldOutline" label="Undo" onPress={onUndo} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="onMarigold" label="Done" onPress={onDone} />
        </View>
      </View>
    </Animated.View>
  );
};

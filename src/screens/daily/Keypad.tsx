import React from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { T, usePalette } from '../../ui';
import { haptics } from '../../ui/haptics';
import { DURATION, fade } from '../../ui/motion';

const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['00', '0', 'back']];

const Key = ({ name, onPress }: { name: string; onPress: (key: string) => void }) => {
  const palette = usePalette();
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ opacity: pressed.value * 0.12 }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name === 'back' ? 'Delete last digit' : name}
      onPressIn={() => { haptics.key(); pressed.value = 1; }}
      onPressOut={() => { pressed.value = withTiming(0, fade(DURATION.press)); }}
      onPress={() => onPress(name)}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={[{ position: 'absolute', top: 4, bottom: 4, left: 4, right: 4, borderRadius: 16, backgroundColor: palette.text }, style]} />
      {name === 'back' ? <Feather name="delete" size={24} color={palette.text} /> : <T size={30} weight={600} maxFontSizeMultiplier={1.2}>{name}</T>}
    </Pressable>
  );
};

/** Whole rupees. Paise can be typed in the text line. */
export const Keypad = ({ rowHeight, onPress }: { rowHeight: number; onPress: (key: string) => void }) => {
  const palette = usePalette();
  return (
    <View style={{ backgroundColor: palette.soft }}>
      {ROWS.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', height: rowHeight }}>
          {row.map((name) => <Key key={name} name={name} onPress={onPress} />)}
        </View>
      ))}
    </View>
  );
};

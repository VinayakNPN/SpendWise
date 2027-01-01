import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { DURATION, move } from '../ui/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESSED_SCALE = 0.97;

type Props = Omit<PressableProps, 'style'> & { children: React.ReactNode; style?: StyleProp<ViewStyle> };

/** A button that gives way slightly under the finger. It does not vibrate: a scroll can start on it. */
export const PressableScale = ({ children, style, ...rest }: Props) => {
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={() => { scale.value = withTiming(PRESSED_SCALE, move(DURATION.press)); }}
      onPressOut={() => { scale.value = withTiming(1, move(DURATION.press)); }}
      style={[style, pressStyle]}
    >
      {children}
    </AnimatedPressable>
  );
};

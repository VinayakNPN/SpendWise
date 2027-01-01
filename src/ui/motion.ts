import { useWindowDimensions } from 'react-native';
import { Easing, ReduceMotion, WithTimingConfig } from 'react-native-reanimated';

/** The one curve of the app: quick start, soft landing, never a bounce. */
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

export const DURATION = { press: 120, change: 200, enter: 320, moment: 480 } as const;

/** Movement. Jumps straight to the end when the phone is set to reduce motion. */
export const move = (duration: number): WithTimingConfig => ({ duration, easing: EASE, reduceMotion: ReduceMotion.System });

/** Fades stay on with reduced motion: nothing travels, so nothing makes people dizzy. */
export const fade = (duration: number): WithTimingConfig => ({ duration, easing: EASE, reduceMotion: ReduceMotion.Never });

/** With large text, amounts move below their labels instead of squeezing them. */
export const useLargeText = () => useWindowDimensions().fontScale >= 1.4;

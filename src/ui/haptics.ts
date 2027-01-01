import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const play = (type: Haptics.AndroidHaptics) => () => {
  if (Platform.OS === 'android') Haptics.performAndroidHapticsAsync(type).catch(() => {});
};

/** Vibrations follow the phone's own touch feedback setting. Plain buttons have none. */
export const haptics = {
  saved: play(Haptics.AndroidHaptics.Confirm),
  problem: play(Haptics.AndroidHaptics.Reject),
  tick: play(Haptics.AndroidHaptics.Segment_Tick),
  key: play(Haptics.AndroidHaptics.Keyboard_Tap),
};

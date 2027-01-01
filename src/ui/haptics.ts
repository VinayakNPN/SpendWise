import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

let isOn = true;
/** Set from Settings. */
export const setVibration = (on: boolean) => { isOn = on; };

const play = (type: Haptics.AndroidHaptics) => () => {
  if (isOn && Platform.OS === 'android') Haptics.performAndroidHapticsAsync(type).catch(() => {});
};

/** Vibrations follow the phone's own touch feedback setting. Plain buttons have none. */
export const haptics = {
  saved: play(Haptics.AndroidHaptics.Confirm),
  problem: play(Haptics.AndroidHaptics.Reject),
  tick: play(Haptics.AndroidHaptics.Segment_Tick),
  key: play(Haptics.AndroidHaptics.Keyboard_Tap),
};

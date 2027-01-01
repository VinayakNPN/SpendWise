import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DURATION, EASE } from './motion';
import { usePalette } from './palette';
import { T, TextButton } from './index';

type Message = { text: string; onUndo?: () => void };

const VISIBLE_FOR = 10_000; // long enough to read it, notice the mistake and reach the button
const ABOVE_TAB_BAR = 100;

const SnackbarContext = createContext<(message: Message) => void>(() => {});

/** Shows one short message at the bottom. A new one replaces the old one. */
export const useSnackbar = () => useContext(SnackbarContext);

export const SnackbarProvider = ({ children }: { children: React.ReactNode }) => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const isReduced = useReducedMotion();
  const [message, setMessage] = useState<(Message & { id: number }) | null>(null);

  const show = useCallback((next: Message) => setMessage((current) => ({ ...next, id: (current?.id ?? 0) + 1 })), []);
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), VISIBLE_FOR);
    return () => clearTimeout(timer);
  }, [message]);

  const undo = () => {
    message?.onUndo?.();
    setMessage(null);
  };

  return (
    <SnackbarContext.Provider value={useMemo(() => show, [show])}>
      {children}
      {message && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + ABOVE_TAB_BAR }}>
          <Animated.View
            key={message.id}
            entering={(isReduced ? FadeIn : FadeInDown).duration(DURATION.enter).easing(EASE)}
            exiting={FadeOut.duration(DURATION.change)}
            accessibilityLiveRegion="polite"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#1E1B16', borderWidth: 1, borderColor: palette.line }}
          >
            <T color="#FFFFFF" style={{ flex: 1, paddingVertical: 8 }}>{message.text}</T>
            {message.onUndo && <TextButton label="Undo" color="#FFB300" onPress={undo} />}
          </Animated.View>
        </View>
      )}
    </SnackbarContext.Provider>
  );
};

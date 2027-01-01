import React, { useCallback, useEffect, useRef } from 'react';
import { BackHandler, KeyboardAvoidingView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DURATION, fade, move } from './motion';
import { usePalette } from './palette';

const CLOSE_DISTANCE = 120;
const CLOSE_SPEED = 900;

/** `close` asks first if `confirmClose` is set. `finish` is for when the work is saved. */
type SheetActions = { close: () => void; finish: () => void };

type Props = {
  /** Drawn at the top. The sheet can be dragged down by it. */
  header: (actions: SheetActions) => React.ReactNode;
  children: (actions: SheetActions) => React.ReactNode;
  /** Asked before closing. Call `proceed` to let it close. */
  confirmClose?: (proceed: () => void) => void;
};

/** A screen that rises over the one below. Swipe down, back and the cross all close it. */
export const Sheet = ({ header, children, confirmClose }: Props) => {
  const navigation = useNavigation();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const isReduced = useReducedMotion();
  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  const isClosing = useRef(false);

  useEffect(() => { open.value = withTiming(1, fade(DURATION.enter)); }, [open]);

  const leave = useCallback(() => {
    if (isClosing.current) return;
    isClosing.current = true;
    open.value = withTiming(0, fade(DURATION.change));
    // A timer, not the animation's callback, so the sheet closes even if the animation is cut short
    setTimeout(() => navigation.goBack(), DURATION.change);
  }, [navigation, open]);

  const close = useCallback(() => {
    if (!confirmClose) { leave(); return; }
    drag.value = withTiming(0, move(DURATION.change));
    confirmClose(leave);
  }, [confirmClose, drag, leave]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => subscription.remove();
  }, [close]);

  const pan = Gesture.Pan()
    .activeOffsetY(12)
    .onUpdate((event) => { drag.value = Math.max(0, event.translationY); })
    .onEnd((event) => {
      if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_SPEED) runOnJS(close)();
      else drag.value = withTiming(0, move(DURATION.change));
    });

  const scrimStyle = useAnimatedStyle(() => ({ opacity: open.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: isReduced ? open.value : 1,
    transform: [{ translateY: (isReduced ? 0 : (1 - open.value) * height) + drag.value }],
  }));

  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, scrimStyle]} />
      <Animated.View
        accessibilityViewIsModal
        style={[{ flex: 1, marginTop: insets.top + 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', backgroundColor: palette.page }, sheetStyle]}
      >
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <GestureDetector gesture={pan}><View collapsable={false}>{header({ close, finish: leave })}</View></GestureDetector>
          {children({ close, finish: leave })}
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
};

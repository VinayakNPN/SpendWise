import React, { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextProps, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import Animated, { Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../components/PressableScale';
import { useTheme } from '../state/ThemeContext';
import { usePalette } from './palette';

export { usePalette } from './palette';

const FONTS = {
  500: 'AnekLatin_500Medium',
  600: 'AnekLatin_600SemiBold',
  700: 'AnekLatin_700Bold',
  800: 'AnekLatin_800ExtraBold',
} as const;

const GUTTER = 24;

type TProps = TextProps & { size?: number; weight?: keyof typeof FONTS; color?: string };

/** All text in the new design. Figures line up because digits share one width. */
export const T = ({ size = 17, weight = 500, color, style, ...rest }: TProps) => {
  const palette = usePalette();
  return (
    <Text
      {...rest}
      style={[{ fontFamily: FONTS[weight], fontSize: size, lineHeight: Math.round(size * (size > 28 ? 1.1 : 1.3)), color: color ?? palette.text, fontVariant: ['tabular-nums'] }, style]}
    />
  );
};

/** Rises into place once. Skipped when the phone is set to reduce motion. */
export const Rise = ({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) => (
  <Animated.View style={style} entering={FadeInDown.duration(420).delay(delay).reduceMotion(ReduceMotion.System)}>{children}</Animated.View>
);

/** A bar split by amount, which grows from the left when it appears. */
export const SplitBar = ({ parts }: { parts: { key: string; amount: number; color: string }[] }) => {
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.value = withDelay(100, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [grow]);
  const growStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: grow.value }] }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ flexDirection: 'row', gap: 3, height: 26, borderRadius: 8, overflow: 'hidden', transformOrigin: 'left' }, growStyle]}
    >
      {parts.filter((part) => part.amount > 0).map((part) => <View key={part.key} style={{ flex: part.amount, backgroundColor: part.color }} />)}
    </Animated.View>
  );
};

type ButtonProps = { label: string; onPress: () => void; kind?: 'marigold' | 'strong' | 'outline'; disabled?: boolean };

export const Button = ({ label, onPress, kind = 'strong', disabled = false }: ButtonProps) => {
  const palette = usePalette();
  const look = {
    marigold: { backgroundColor: palette.marigold, color: palette.onMarigold },
    strong: { backgroundColor: palette.strong, color: palette.onStrong },
    outline: { backgroundColor: 'transparent', color: palette.text },
  }[kind];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ minHeight: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: look.backgroundColor, borderWidth: kind === 'outline' ? 2 : 0, borderColor: palette.rule }}
    >
      <T size={19} weight={800} color={look.color} style={{ opacity: disabled ? 0.45 : 1 }}>{label}</T>
    </PressableScale>
  );
};

/** Underlined text action with a full-size touch area. */
export const TextButton = ({ label, onPress, color }: { label: string; onPress: () => void; color?: string }) => (
  <PressableScale accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
    <T weight={700} color={color} style={{ textDecorationLine: 'underline' }}>{label}</T>
  </PressableScale>
);

export const IconButton = ({ icon, label, onPress, color }: { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void; color?: string }) => {
  const palette = usePalette();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={icon} size={24} color={color ?? palette.text} />
    </PressableScale>
  );
};

export const Chip = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => {
  const palette = usePalette();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: selected ? palette.header : palette.soft }}
    >
      <T size={16} weight={700} color={selected ? palette.onHeader : palette.text}>{label}</T>
    </PressableScale>
  );
};

/** One labelled value per line, typed on the right. */
export const Field = ({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) => {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 12, borderBottomWidth: 2, borderBottomColor: palette.rule }}>
      <View style={{ flexShrink: 1 }}>
        <T size={18} weight={600}>{label}</T>
        {hint ? <T size={15} color={palette.muted}>{hint}</T> : null}
      </View>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={palette.muted}
        {...input}
        style={{ flex: 1, minWidth: 110, minHeight: 56, padding: 0, textAlign: 'right', color: palette.text, fontFamily: FONTS[800], fontSize: 24 }}
      />
    </View>
  );
};

type ScreenProps = {
  children: React.ReactNode;
  /** Drawn on green, up to the top edge. Without it the page colour is used. */
  header?: React.ReactNode;
  footer?: React.ReactNode;
  footerOnGreen?: boolean;
};

export const Screen = ({ children, header, footer, footerOnGreen = false }: ScreenProps) => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { isDark } = useTheme();
  const top = insets.top + 8;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: palette.page }}>
      {isFocused && <StatusBar style={header || isDark ? 'light' : 'dark'} />}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}>
        {header ? <View style={{ backgroundColor: palette.header, paddingTop: top, paddingHorizontal: GUTTER, paddingBottom: 20 }}>{header}</View> : null}
        <View style={{ paddingTop: header ? 8 : top, paddingHorizontal: GUTTER }}>{children}</View>
      </ScrollView>
      {footer ? (
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 16, gap: 12, backgroundColor: footerOnGreen ? palette.header : palette.page }}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
};

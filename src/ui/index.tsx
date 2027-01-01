import React, { useContext, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextProps, useWindowDimensions, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../components/PressableScale';
import { useTheme } from '../state/ThemeContext';
import { DURATION, fade, move, useLargeText } from './motion';
import { usePalette } from './palette';

export { usePalette } from './palette';

const FONTS = {
  500: 'AnekLatin_500Medium',
  600: 'AnekLatin_600SemiBold',
  700: 'AnekLatin_700Bold',
  800: 'AnekLatin_800ExtraBold',
} as const;

const GUTTER = 24;

/** The only text sizes in the design. */
type Size = 88 | 48 | 30 | 22 | 18 | 16 | 14;

type TProps = TextProps & { size?: Size; weight?: keyof typeof FONTS; color?: string };

/** All text in the new design. Figures line up because digits share one width. */
export const T = ({ size = 16, weight = 500, color, style, ...rest }: TProps) => {
  const palette = usePalette();
  return (
    <Text
      {...rest}
      style={[{ fontFamily: FONTS[weight], fontSize: size, lineHeight: Math.round(size * (size > 28 ? 1.1 : 1.3)), color: color ?? palette.text, fontVariant: ['tabular-nums'] }, style]}
    />
  );
};

/** Fades up into place once. With reduced motion it only fades. */
export const Rise = ({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) => {
  const isReduced = useReducedMotion();
  const shown = useSharedValue(0);
  useEffect(() => { shown.value = withDelay(delay, withTiming(1, fade(DURATION.enter)), ReduceMotion.Never); }, [delay, shown]);
  const riseStyle = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: isReduced ? 0 : (1 - shown.value) * 8 }] }));
  return <Animated.View style={[style, riseStyle]}>{children}</Animated.View>;
};

const SplitPart = ({ amount, color }: { amount: number; color: string }) => {
  const size = useSharedValue(amount);
  useEffect(() => { size.value = withTiming(amount, move(DURATION.change)); }, [amount, size]);
  const style = useAnimatedStyle(() => ({ flexGrow: size.value }));
  return <Animated.View style={[{ flexBasis: 0, backgroundColor: color }, style]} />;
};

/** A bar split by amount. It grows from the left when it appears, and its parts resize when they change. */
export const SplitBar = ({ parts, height = 16 }: { parts: { key: string; amount: number; color: string }[]; height?: number }) => {
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.value = withDelay(100, withTiming(1, move(DURATION.moment)));
  }, [grow]);
  const growStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: grow.value }] }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ flexDirection: 'row', gap: 3, height, borderRadius: 8, overflow: 'hidden', transformOrigin: 'left' }, growStyle]}
    >
      {parts.filter((part) => part.amount > 0).map((part) => <SplitPart key={part.key} amount={part.amount} color={part.color} />)}
    </Animated.View>
  );
};

type ButtonProps = { label: string; onPress: () => void; kind?: 'marigold' | 'strong' | 'outline' | 'onMarigold' | 'onMarigoldOutline' | 'outlineOnLeaf'; disabled?: boolean };

export const Button = ({ label, onPress, kind = 'strong', disabled = false }: ButtonProps) => {
  const palette = usePalette();
  const look: { backgroundColor: string; color: string; borderColor?: string } = {
    marigold: { backgroundColor: palette.marigold, color: palette.onMarigold },
    strong: { backgroundColor: palette.strong, color: palette.onStrong },
    outline: { backgroundColor: 'transparent', color: palette.text, borderColor: palette.rule },
    onMarigold: { backgroundColor: palette.onMarigold, color: '#FFFFFF' },
    onMarigoldOutline: { backgroundColor: 'transparent', color: palette.onMarigold, borderColor: palette.onMarigold },
    outlineOnLeaf: { backgroundColor: 'transparent', color: palette.onLeaf, borderColor: palette.onLeaf },
  }[kind];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ minHeight: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: look.backgroundColor, borderWidth: look.borderColor ? 2 : 0, borderColor: look.borderColor }}
    >
      <T size={18} weight={600} color={look.color} style={{ opacity: disabled ? 0.45 : 1, textAlign: 'center' }}>{label}</T>
    </PressableScale>
  );
};

/** Underlined text action with a full-size touch area. */
export const TextButton = ({ label, onPress, color }: { label: string; onPress: () => void; color?: string }) => (
  <PressableScale accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
    <T weight={600} color={color} style={{ textDecorationLine: 'underline' }}>{label}</T>
  </PressableScale>
);

export const IconButton = ({ icon, label, onPress, color, end = false }: { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void; color?: string; end?: boolean }) => {
  const palette = usePalette();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 48, height: 48, [end ? 'marginRight' : 'marginLeft']: -12, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={icon} size={24} color={color ?? palette.text} />
    </PressableScale>
  );
};

export const Chip = ({ label, selected, onPress, icon }: { label: string; selected: boolean; onPress: () => void; icon?: keyof typeof Feather.glyphMap }) => {
  const palette = usePalette();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: selected ? palette.strong : palette.soft }}
    >
      {icon && <Feather name={icon} size={20} color={selected ? palette.onStrong : palette.text} />}
      <T weight={600} color={selected ? palette.onStrong : palette.text}>{label}</T>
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
        {hint ? <T size={14} color={palette.muted}>{hint}</T> : null}
      </View>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={palette.muted}
        {...input}
        style={{ flex: 1, minWidth: 110, minHeight: 56, padding: 0, textAlign: 'right', color: palette.text, fontFamily: FONTS[600], fontSize: 22 }}
      />
    </View>
  );
};

/** How much of a limit is used: ink on sand, full when it is passed. */
export const LimitBar = ({ used }: { used: number }) => {
  const palette = usePalette();
  const width = useSharedValue(0);
  useEffect(() => { width.value = withTiming(Math.max(0, Math.min(1, used)), move(DURATION.enter)); }, [used, width]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: width.value }] }));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: palette.soft }}>
      <Animated.View style={[{ height: 8, borderRadius: 8, backgroundColor: palette.strong, transformOrigin: 'left' }, style]} />
    </View>
  );
};

/** Opens a group of rows, with at most one action for it. */
export const SectionTitle = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, minHeight: 48 }}>
    <T size={18} weight={700} accessibilityRole="header">{title}</T>
    {action && onAction ? <TextButton label={action} onPress={onAction} /> : null}
  </View>
);

/** The start of every screen opened over the tabs. */
export const PageTitle = ({ title, detail, icon = 'arrow-left', onBack, action }: { title: string; detail?: string; icon?: 'arrow-left' | 'x'; onBack: () => void; action?: React.ReactNode }) => {
  const palette = usePalette();
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton icon={icon} label={icon === 'x' ? 'Close' : 'Back'} onPress={onBack} />
        {action}
      </View>
      <T size={30} weight={700} accessibilityRole="header">{title}</T>
      {detail ? <T color={palette.muted} style={{ marginTop: 4 }}>{detail}</T> : null}
    </View>
  );
};

/** A tappable or plain line: what it is on the left, how much on the right. */
type RowProps = { icon?: keyof typeof Feather.glyphMap; swatch?: string; title: string; detail?: string; amount?: string; note?: string; noteColor?: string; amountColor?: string; onPress?: () => void; isLast?: boolean };

export const Row = ({ icon, swatch, title, detail, amount, note, noteColor, amountColor, onPress, isLast = false }: RowProps) => {
  const palette = usePalette();
  const isLarge = useLargeText();
  const hasTwoLines = Boolean(detail || note);
  const content = (
    <>
      {icon && <Feather name={icon} size={20} color={palette.muted} />}
      {swatch && <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: swatch }} />}
      <View style={{ flex: 1, flexDirection: isLarge ? 'column' : 'row', gap: isLarge ? 4 : 12, alignItems: isLarge ? 'flex-start' : 'center' }}>
        <View style={{ flex: isLarge ? undefined : 1 }}>
          <T weight={600}>{title}</T>
          {detail ? <T size={14} color={palette.muted}>{detail}</T> : null}
        </View>
        {amount ? (
          <View style={{ alignItems: isLarge ? 'flex-start' : 'flex-end' }}>
            <T weight={600} color={amountColor}>{amount}</T>
            {note ? <T size={14} color={noteColor ?? palette.muted}>{note}</T> : null}
          </View>
        ) : null}
      </View>
    </>
  );
  const style = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: hasTwoLines ? 72 : 56, paddingVertical: 8, borderBottomWidth: isLast ? 0 : 1, borderBottomColor: palette.line } as const;
  return onPress
    ? <PressableScale accessibilityRole="button" onPress={onPress} style={style}>{content}</PressableScale>
    : <View accessible style={style}>{content}</View>;
};

/** One thing worth knowing or doing. At most one per screen. */
export const Note = ({ title, body, onPress }: { title: string; body?: string; onPress?: () => void }) => {
  const palette = usePalette();
  const style = { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: palette.soft, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16 } as const;
  const content = (
    <>
      <View style={{ flex: 1 }}>
        <T weight={600}>{title}</T>
        {body ? <T>{body}</T> : null}
      </View>
      {onPress && <Feather name="chevron-right" size={20} color={palette.text} />}
    </>
  );
  return onPress
    ? <PressableScale accessibilityRole="button" onPress={onPress} style={style}>{content}</PressableScale>
    : <View accessible style={style}>{content}</View>;
};

/** A number that counts from its last value to the new one, so a change can be followed. */
export const RollingNumber = ({ value, from, duration = DURATION.enter, format, ...text }: Omit<TProps, 'children'> & { value: number; from?: number; duration?: number; format: (value: number) => string }) => {
  const isReduced = useReducedMotion();
  const [shown, setShown] = useState(from ?? value);
  const current = useRef(shown);
  useEffect(() => {
    const start = current.current;
    if (start === value || isReduced) {
      current.current = value;
      setShown(value);
      return undefined;
    }
    const startedAt = Date.now();
    let frame = 0;
    const step = () => {
      const progress = Math.min(1, (Date.now() - startedAt) / duration);
      current.current = progress === 1 ? value : start + (value - start) * (1 - (1 - progress) ** 4);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, isReduced]);
  return <T {...text} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>{format(shown)}</T>;
};

/** The plus button reaches above the tab bar, so tab screens keep this much free at the end. */
const PLUS_OVERLAP = 32;

type ScreenProps = {
  children: React.ReactNode;
  /** The one bright area of the screen, drawn up to the top edge. Without it the page colour is used. */
  header?: React.ReactNode;
  headerTone?: 'today' | 'marigold' | 'leaf';
  /** Edge to edge, between the header and the padded content. */
  belowHeader?: React.ReactNode;
  footer?: React.ReactNode;
  footerTone?: 'page' | 'marigold' | 'leaf';
  /** Colours the whole screen, for the few that are one bright moment. */
  tone?: 'page' | 'marigold' | 'leaf';
};

export const Screen = ({ children, header, headerTone = 'leaf', belowHeader, footer, footerTone = 'page', tone = 'page' }: ScreenProps) => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const isInTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const { isDark } = useTheme();
  const { width } = useWindowDimensions();
  const gutter = width < 380 ? 16 : GUTTER;
  const top = insets.top + 8;
  const bottom = isInTabs ? 0 : insets.bottom;
  const tones = { today: palette.today.background, marigold: palette.marigold, leaf: palette.leaf, page: palette.page };
  const hasLightText = header ? headerTone === 'leaf' || (headerTone === 'today' && isDark) : tone === 'leaf' || (tone === 'page' && isDark);
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: tones[tone] }}>
      {isFocused && <StatusBar style={hasLightText ? 'light' : 'dark'} />}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 + (footer ? 0 : bottom) + (isInTabs ? PLUS_OVERLAP : 0) }}>
        {header ? <View style={{ backgroundColor: tones[headerTone], paddingTop: top, paddingHorizontal: gutter, paddingBottom: 20 }}>{header}</View> : null}
        {belowHeader}
        <View style={{ paddingTop: header ? (belowHeader ? 20 : 8) : top, paddingHorizontal: gutter }}>{children}</View>
      </ScrollView>
      {footer ? (
        <View style={{ paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 16 + bottom, gap: 12, backgroundColor: tones[footerTone] }}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
};

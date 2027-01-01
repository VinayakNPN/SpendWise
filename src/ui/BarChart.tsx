import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptics } from './haptics';
import { T, usePalette } from './index';
import { DURATION, move } from './motion';

const HEIGHT = 168;
const QUIET = '#8DB79E';

export type Bar = { key: string; label: string; value: number; /** Where it is heading, drawn as an outline above. */ projected?: number | null };

type Props = {
  bars: Bar[];
  selected: number;
  onSelect: (index: number) => void;
  line?: { value: number; label: string };
  /** Only these indexes get a label under the bar. Without it, all do. */
  labelEvery?: number;
  /** The whole chart in one sentence, for screen readers. */
  summary: string;
  /** Grows from the base on the first look only. */
  isFirstLook: boolean;
};

const BarShape = ({ bar, index, count, scale, grow, isSelected }: { bar: Bar; index: number; count: number; scale: number; grow: SharedValue<number>; isSelected: boolean }) => {
  const palette = usePalette();
  // Left to right: each bar starts a little later, and all are done together at the end
  const start = (index / count) * 0.5;
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0, Math.min(1, (grow.value - start) / (1 - start))) }] }));
  const height = Math.max(bar.value > 0 ? 4 : 2, bar.value * scale);
  const ghost = bar.projected && bar.projected > bar.value ? bar.projected * scale : 0;
  const radius = count > 12 ? 4 : 8;
  return (
    <View style={{ flex: 1, height: HEIGHT, justifyContent: 'flex-end' }}>
      {ghost > 0 && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: ghost, borderTopLeftRadius: radius, borderTopRightRadius: radius, borderWidth: 2, borderBottomWidth: 0, borderStyle: 'dashed', borderColor: isSelected ? palette.marigold : QUIET }} />}
      <Animated.View style={[{ height, borderTopLeftRadius: radius, borderTopRightRadius: radius, backgroundColor: isSelected ? palette.marigold : QUIET, transformOrigin: 'bottom' }, style]} />
    </View>
  );
};

/** One series of bars on a leaf header. A tap anywhere picks the bar above or below the finger. */
export const BarChart = ({ bars, selected, onSelect, line, labelEvery = 1, summary, isFirstLook }: Props) => {
  const palette = usePalette();
  const [width, setWidth] = useState(0);
  const grow = useSharedValue(isFirstLook ? 0 : 1);
  useEffect(() => { grow.value = withTiming(1, move(DURATION.moment)); }, [grow]);

  const top = Math.max(1, line?.value ?? 0, ...bars.map((bar) => Math.max(bar.value, bar.projected ?? 0)));
  const scale = (HEIGHT - 24) / top;
  const pick = (index: number) => {
    const next = Math.max(0, Math.min(bars.length - 1, index));
    if (next === selected) return;
    haptics.tick();
    onSelect(next);
  };
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel={summary}
      accessibilityValue={{ text: bars[selected]?.label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => pick(selected + (nativeEvent.actionName === 'increment' ? 1 : -1))}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={(event) => { if (width > 0) pick(Math.floor((event.nativeEvent.locationX / width) * bars.length)); }}
    >
      <View pointerEvents="none">
        <View style={{ flexDirection: 'row', gap: bars.length > 12 ? 2 : 8, height: HEIGHT }}>
          {bars.map((bar, index) => <BarShape key={bar.key} bar={bar} index={index} count={bars.length} scale={scale} grow={grow} isSelected={index === selected} />)}
        </View>
        {line && line.value > 0 && (
          <View style={{ position: 'absolute', left: 0, right: 0, top: HEIGHT - line.value * scale - 22 }}>
            <T size={14} weight={600} color={palette.onLeaf} maxFontSizeMultiplier={1.3}>{line.label}</T>
            <View style={{ height: 2, backgroundColor: palette.onLeaf }} />
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: bars.length > 12 ? 2 : 8, marginTop: 4 }}>
          {bars.map((bar, index) => {
            const isShown = index === selected || (index % labelEvery === 0 && Math.abs(index - selected) >= labelEvery / 2);
            return (
              <View key={bar.key} style={{ flex: 1, alignItems: 'center' }}>
                <T size={14} weight={index === selected ? 700 : 500} color={palette.onLeaf} maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ width: bars.length > 12 ? 24 : undefined, textAlign: 'center' }}>{isShown ? bar.label : ''}</T>
              </View>
            );
          })}
        </View>
      </View>
    </Pressable>
  );
};

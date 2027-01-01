import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { DURATION, move } from './motion';
import { usePalette } from './palette';

/** A marigold head: three rings of petals around a centre. */
const FlowerArt = React.memo(({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 40 40">
    <Circle cx={20} cy={20} r={14} fill="#E56A00" />
    <Circle cx={20} cy={20} r={14.5} fill="none" stroke="#E56A00" strokeWidth={9} strokeLinecap="round" strokeDasharray="0 7.592" />
    <Circle cx={20} cy={20} r={10} fill="none" stroke="#FF9100" strokeWidth={8} strokeLinecap="round" strokeDasharray="0 6.283" />
    <Circle cx={20} cy={20} r={5} fill="none" stroke="#FFC233" strokeWidth={6} strokeLinecap="round" strokeDasharray="0 5.236" />
    <Circle cx={20} cy={20} r={2.6} fill="#E56A00" />
  </Svg>
));

/** Opens once when it appears. */
export const Flower = ({ size, delay = 0 }: { size: number; delay?: number }) => {
  const open = useSharedValue(0);
  useEffect(() => { open.value = withDelay(delay, withTiming(1, move(DURATION.moment))); }, [delay, open]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, open.value * 2), transform: [{ scale: 0.4 + open.value * 0.6 }, { rotate: `${(1 - open.value) * -40}deg` }] }));
  return <Animated.View style={style}><FlowerArt size={size} /></Animated.View>;
};

const WIDTH = 390;
const HEIGHT = 84;
/** Top left corner and size of each flower along the cord, oldest day first. */
const PLACES = [[22, 1, 34], [74, 17, 34], [126, 26, 34], [178, 29, 34], [230, 26, 34], [282, 17, 34], [327, -5, 46]];
const BUD = 10;

/** The last seven days on a cord. A day without an entry is a small bud, never a cross. */
export const Garland = ({ days }: { days: boolean[] }) => {
  const palette = usePalette();
  const [width, setWidth] = useState(WIDTH);
  const scale = width / WIDTH;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height: HEIGHT * scale }}
    >
      <Svg width={width} height={HEIGHT * scale} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <Path d="M0 0 Q195 92 390 0" fill="none" stroke={palette.cord} strokeWidth={2.5} />
      </Svg>
      {PLACES.map(([left, top, size], index) => {
        const isToday = index === PLACES.length - 1;
        const shown = days[index] ? size : isToday ? 20 : BUD;
        const offset = (size - shown) / 2;
        return (
          <View key={left} style={{ position: 'absolute', left: (left + offset) * scale, top: (top + offset) * scale }}>
            {days[index]
              ? <Flower size={size * scale} delay={100 + index * 40} />
              : <View style={{ width: shown * scale, height: shown * scale, borderRadius: shown, backgroundColor: isToday ? palette.page : palette.cord, borderWidth: 2, borderColor: isToday ? '#E56A00' : palette.cord }} />}
          </View>
        );
      })}
    </View>
  );
};

import React from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../components/PressableScale';
import { T, usePalette } from './index';

const ICONS: Record<string, keyof typeof Feather.glyphMap> = { Today: 'home', Insights: 'bar-chart-2', Plan: 'flag', Invest: 'trending-up' };
const PLUS_SIZE = 68;
const RISE = 24;

/** Four places to go, and one button that does something. They look different because they are. */
export const TabBar = ({ state, navigation }: BottomTabBarProps) => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ marginTop: -RISE, paddingTop: RISE }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingLeft: 8, paddingRight: PLUS_SIZE + 24, paddingBottom: insets.bottom, backgroundColor: palette.page, borderTopWidth: 1, borderTopColor: palette.line }}>
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const open = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={route.name} accessibilityState={{ selected }} onPress={open} style={{ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? palette.soft : 'transparent' }}>
                <Feather name={ICONS[route.name]} size={24} color={selected ? palette.text : palette.muted} />
              </View>
              <T size={14} weight={selected ? 700 : 500} color={selected ? palette.text : palette.muted} numberOfLines={1} maxFontSizeMultiplier={1.2}>{route.name}</T>
            </Pressable>
          );
        })}
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, right: 16 }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Add a spend"
          onPress={() => navigation.getParent()?.navigate('Add')}
          style={{ width: PLUS_SIZE, height: PLUS_SIZE, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.plus, borderWidth: 4, borderColor: palette.page }}
        >
          <Feather name="plus" size={30} color="#FFB300" />
        </PressableScale>
      </View>
    </View>
  );
};

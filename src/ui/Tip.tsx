import React from 'react';
import { View } from 'react-native';
import { useAppStore } from '../state/AppStore';
import type { TipId } from '../state/types';
import { IconButton, Rise, T, usePalette } from './index';

const TIPS: Record<TipId, { title: string; body: string }> = {
  Today: { title: 'One number for today', body: 'Bills, investments and goals are already taken out. What you see is yours to spend.' },
  Insights: { title: 'See what changed', body: 'Tap a bar to open that month or day. Below it, your own spending says why.' },
  Plan: { title: 'Your month in parts', body: 'Plan gives your pay a job. Limits show what is left, and goals show when you will get there.' },
  Invest: { title: 'Everything you are building', body: 'Keep funds, shares, PF, FDs and RDs together. It is a record, so nothing is bought or sold here.' },
};

/** Shown the first time a tab is opened, until it is closed. Settings can bring them back. */
export const Tip = ({ id }: { id: TipId }) => {
  const palette = usePalette();
  const { preferences, setPreferences } = useAppStore();
  const seen = preferences.tipsSeen ?? [];
  if (seen.includes(id)) return null;
  return (
    <Rise>
      <View style={{ flexDirection: 'row', gap: 12, backgroundColor: palette.soft, borderRadius: 16, paddingLeft: 16, paddingRight: 16 }}>
        <View accessible style={{ flex: 1, paddingVertical: 12 }}>
          <T weight={700}>{TIPS[id].title}</T>
          <T>{TIPS[id].body}</T>
        </View>
        <IconButton icon="x" label="Close this tip" end onPress={() => setPreferences({ ...preferences, tipsSeen: [...seen, id] })} />
      </View>
    </Rise>
  );
};

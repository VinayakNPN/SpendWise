import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAppStore } from '../state/AppStore';
import { Button, T, usePalette } from '../ui';

/** Covers the app until the phone's own fingerprint or PIN prompt says yes, and whenever it is not in front. */
export const AppLock = ({ children }: { children: React.ReactNode }) => {
  const { preferences: { biometricLock } } = useAppStore();
  const palette = usePalette();
  const [isLocked, setIsLocked] = useState(biometricLock);
  const [isAway, setIsAway] = useState(false);
  // The PIN prompt is a screen of its own, so the app goes to the background while it is open
  const isAsking = useRef(false);
  const hasLeft = useRef(false);

  const unlock = useCallback(async () => {
    if (isAsking.current) return;
    isAsking.current = true;
    try {
      // With no screen lock on the phone there is nothing to ask for, and refusing would lock the person out for good
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      const isOpen = level === LocalAuthentication.SecurityLevel.NONE
        || (await LocalAuthentication.authenticateAsync({ promptMessage: 'Open your money', cancelLabel: 'Cancel', disableDeviceFallback: false })).success;
      if (isOpen) setIsLocked(false);
    } catch (error) {
      console.error('The phone could not check who it is:', error);
    } finally {
      isAsking.current = false;
    }
  }, []);

  // Turning the lock on must not lock the person who just turned it on
  const wasOnAtStart = useRef(biometricLock);
  useEffect(() => { if (wasOnAtStart.current) unlock(); }, [unlock]);

  useEffect(() => {
    if (!biometricLock) { setIsLocked(false); setIsAway(false); return undefined; }
    const subscription = AppState.addEventListener('change', (state) => {
      if (isAsking.current) return;
      if (state === 'background') { hasLeft.current = true; setIsLocked(true); }
      setIsAway(state !== 'active');
      if (state === 'active' && hasLeft.current) { hasLeft.current = false; unlock(); }
    });
    return () => subscription.remove();
  }, [biometricLock, unlock]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={isLocked}>{children}</View>
      {(isLocked || isAway) && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.page, justifyContent: 'center', padding: 24, gap: 12 }]}>
          <Feather name="lock" size={24} color={palette.text} />
          <T size={30} weight={700}>Locked</T>
          <T color={palette.muted}>Use your fingerprint or the phone's PIN.</T>
          <View style={{ marginTop: 12 }}><Button kind="marigold" label="Open" onPress={unlock} /></View>
        </View>
      )}
    </View>
  );
};

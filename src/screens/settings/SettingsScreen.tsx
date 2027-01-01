import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useQueryClient } from '@tanstack/react-query';
import { pickAndRestoreBackup, shareBackup } from '../../services/backup';
import { useAppStore } from '../../state/AppStore';
import { loadEverything } from '../../state/queries';
import { useTheme } from '../../state/ThemeContext';
import type { ThemeMode, UserPreferences } from '../../state/types';
import { PageTitle, Row, Screen, SectionTitle, T } from '../../ui';
import { Segments, ToggleRow } from '../../ui/inputs';
import { useSnackbar } from '../../ui/Snackbar';
import { CURRENCIES } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';
import { ordinal } from '../invest/shared';

const MODES: { id: ThemeMode; label: string }[] = [{ id: 'system', label: 'Like the phone' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }];

export const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const showMessage = useSnackbar();
  const { mode, setMode } = useTheme();
  const { formatMoney, currency } = useFinance();
  const { budget, setBudget, preferences, setPreferences } = useAppStore();
  const [isWorking, setIsWorking] = useState(false);
  const change = (patch: Partial<UserPreferences>) => setPreferences({ ...preferences, ...patch });

  const setLock = async (on: boolean) => {
    if (!on) { change({ biometricLock: false }); return; }
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      Alert.alert('Set a screen lock first', 'The app uses your phone\'s own fingerprint or PIN. Add one in the phone\'s settings, then turn this on.');
      return;
    }
    change({ biometricLock: true });
  };

  const backUp = async () => {
    if (isWorking) return;
    setIsWorking(true);
    try {
      const savedTo = await shareBackup({ budget, preferences });
      if (savedTo) Alert.alert('Backup saved', `The file is at ${savedTo}`);
    } catch (error) {
      Alert.alert('The backup was not made', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setIsWorking(false);
    }
  };
  const restore = async () => {
    if (isWorking) return;
    setIsWorking(true);
    try {
      const settings = await pickAndRestoreBackup();
      if (!settings) return;
      if (settings.budget) setBudget({ ...budget, ...settings.budget });
      // The lock stays as it is on this phone: a backup from another one must not open or close it
      if (settings.preferences) setPreferences({ ...preferences, ...settings.preferences, biometricLock: preferences.biometricLock });
      loadEverything(queryClient);
      showMessage({ text: 'Your backup is restored' });
    } catch (error) {
      Alert.alert('The backup was not restored', `${error instanceof Error ? error.message : 'The file could not be read.'}\n\nNothing on this phone was changed.`);
    } finally {
      setIsWorking(false);
    }
  };
  const confirmRestore = () => Alert.alert('Replace what is on this phone?', 'Everything here now is replaced by the backup you pick.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Pick a backup', onPress: restore }]);

  return (
    <Screen>
      <PageTitle title="Settings" onBack={() => navigation.goBack()} />
      <View style={{ gap: 20 }}>
        <View>
          <SectionTitle title="You and your money" />
          <Row icon="user" title="Name and currency" detail={`${preferences.name?.trim() || 'No name yet'}, ${CURRENCIES[currency].name}`} onPress={() => navigation.navigate('Profile')} />
          <Row icon="briefcase" title="Pay and payday" detail={budget.monthlyIncome ? `${formatMoney(budget.monthlyIncome)} on the ${ordinal(budget.paycheckDate ?? 1)}` : 'Not added yet'} onPress={() => navigation.navigate('Pay')} />
          <Row icon="tag" title="Categories and limits" onPress={() => navigation.navigate('Categories')} />
          <Row icon="inbox" title="Accounts" detail="Banks, wallets and cash" onPress={() => navigation.navigate('Accounts')} isLast />
        </View>
        <View>
          <SectionTitle title="Reminders and touch" />
          <ToggleRow icon="bell" title="Evening reminder" detail="At 9 pm, only when nothing is logged that day" value={preferences.dailyReminder} onChange={(dailyReminder) => change({ dailyReminder })} />
          <ToggleRow icon="smartphone" title="Vibration" detail="A short one when something is saved" value={preferences.vibration !== false} onChange={(vibration) => change({ vibration })} isLast />
        </View>
        <View>
          <SectionTitle title="Privacy" />
          <ToggleRow icon="eye-off" title="Hide amounts" detail="On every screen and in reminders" value={preferences.isPrivacyEnabled} onChange={(isPrivacyEnabled) => change({ isPrivacyEnabled })} />
          <ToggleRow icon="lock" title="App lock" detail="Opens with your fingerprint or the phone's PIN" value={preferences.biometricLock} onChange={setLock} isLast />
        </View>
        <View style={{ gap: 8 }}>
          <SectionTitle title="Light or dark" />
          <Segments options={MODES} selected={mode} onPick={setMode} />
        </View>
        <View>
          <SectionTitle title="Your data" />
          <T style={{ marginBottom: 4 }}>Everything stays on this phone. A backup is the only copy, so make one now and then.</T>
          <Row icon="upload" title="Back up" detail="Makes a file you can keep in Drive or send to yourself" onPress={backUp} />
          <Row icon="download" title="Restore a backup" onPress={confirmRestore} />
          <Row icon="help-circle" title="Show the tips again" onPress={() => { change({ tipsSeen: [] }); showMessage({ text: 'Tips are back on each tab' }); }} isLast />
        </View>
      </View>
    </Screen>
  );
};

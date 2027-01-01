import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Reminder } from '../utils/reminders';

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Asks once. If the user says no, they can still turn it on in the phone's settings. */
const ensurePermission = async (mayAsk: boolean): Promise<boolean> => {
  if (Platform.OS === 'android') {
    // Android shows its permission prompt only after a channel exists
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!mayAsk || current.status !== Notifications.PermissionStatus.UNDETERMINED) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
};

const replaceSchedule = async (reminders: Reminder[], mayAsk: boolean) => {
  if (!(await ensurePermission(mayAsk))) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const { id, title, body, date } of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
};

let queue: Promise<void> = Promise.resolve();

/** Replaces all queued reminders. Calls run one after another, so two quick edits can't leave a mixture. */
export const syncReminders = (reminders: Reminder[], mayAsk: boolean): Promise<void> => {
  queue = queue
    .then(() => replaceSchedule(reminders, mayAsk))
    .catch((error) => console.error('Could not schedule reminders:', error));
  return queue;
};

export const notifyNow = async (title: string, body: string) => {
  if (!(await ensurePermission(false))) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null });
};

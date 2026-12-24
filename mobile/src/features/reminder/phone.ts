import * as Notifications from 'expo-notifications';
import { IosAuthorizationStatus } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { ReminderPhone, SavedReminder } from './reminder';

/** iPhone only, like the app. The web preview has no notifications to schedule. */
export const canRemind = () => Platform.OS === 'ios';

const PREFIX = 'check-in-reminder.';
export const isReminder = (identifier: string) => identifier.startsWith(PREFIX);

// It can show on a locked screen, so it says nothing about health, and nothing about missed days.
const content: Notifications.NotificationContentInput = {
  title: 'Time for your check-in',
  body: 'A few taps, and you can skip anything.',
  sound: true,
};

const replace: ReminderPhone['replace'] = async (reminders) => {
  const wanted = new Set<string>();
  for (const { day, hour, minute } of reminders) {
    const identifier = PREFIX + day;
    wanted.add(identifier);
    // A date and a clock time, not a moment, so it follows the phone to another time zone. The year
    // is left out because iOS would read it in the phone's own calendar, which may not be Gregorian.
    await Notifications.scheduleNotificationAsync({
      identifier,
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
        month: Number(day.slice(5, 7)),
        day: Number(day.slice(8, 10)),
        hour,
        minute,
        repeats: false,
      },
    });
  }
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (isReminder(identifier) && !wanted.has(identifier)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
};

/** Used when the app opens with nobody logged in, such as after the session ran out. */
export const clearReminders = async () => {
  if (canRemind()) await replace([]);
};

/** One note per account, so a second person logging in on this phone starts with it off. */
export const reminderNoteKey = (userId: string) => `check-in-reminder.${userId.replace(/[^\w.-]/g, '_')}`;

export function reminderPhone(userId: string): ReminderPhone {
  const key = reminderNoteKey(userId);
  return {
    permission: async () => {
      const { ios } = await Notifications.getPermissionsAsync();
      const { NOT_DETERMINED, DENIED } = IosAuthorizationStatus;
      if (!ios || ios.status === NOT_DETERMINED) return 'undetermined';
      return ios.status === DENIED ? 'denied' : 'granted';
    },
    ask: () =>
      Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    replace,
    dismiss: () => Notifications.dismissAllNotificationsAsync(),
    load: async () => {
      const saved = await SecureStore.getItemAsync(key);
      return saved ? (JSON.parse(saved) as SavedReminder) : null;
    },
    store: (saved) =>
      saved ? SecureStore.setItemAsync(key, JSON.stringify(saved)) : SecureStore.deleteItemAsync(key),
  };
}

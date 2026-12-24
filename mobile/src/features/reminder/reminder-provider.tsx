import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { canRemind, isReminder, reminderPhone } from './phone';
import { CheckInReminder, type ReminderState } from './reminder';

const ReminderContext = createContext<{ reminder: CheckInReminder | null; taps: number }>({
  reminder: null,
  taps: 0,
});

/** Keeps the daily reminder in step while someone is logged in. Does nothing in the web preview. */
export function ReminderProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [reminder] = useState(() => (canRemind() ? new CheckInReminder(reminderPhone(userId)) : null));
  const [taps, setTaps] = useState(0);

  useEffect(() => {
    if (!reminder) return;
    void reminder.refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reminder.refresh();
    });
    return () => {
      subscription.remove();
      void reminder.stop();
    };
  }, [reminder]);

  return (
    <ReminderContext value={{ reminder, taps }}>
      {children}
      {reminder ? <OpenOnTap onTap={() => setTaps((n) => n + 1)} /> : null}
    </ReminderContext>
  );
}

/** Tapping the reminder opens the check-in, also when that's what started the app. */
function OpenOnTap({ onTap }: { onTap: () => void }) {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || !isReminder(response.notification.request.identifier)) return;
    // Handled once, so logging in again doesn't open it a second time.
    Notifications.clearLastNotificationResponse();
    onTap();
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/check-in');
  }, [response, router, onTap]);
  return null;
}

/** Goes up each time the reminder is tapped. */
export const useReminderTaps = () => useContext(ReminderContext).taps;

const nothing = () => () => {};
const none = () => null;

/** The reminder and its state, or nulls where the phone can't show one. */
export function useReminder(): { reminder: CheckInReminder | null; state: ReminderState | null } {
  const { reminder } = useContext(ReminderContext);
  const state = useSyncExternalStore<ReminderState | null>(
    reminder?.subscribe ?? nothing,
    reminder?.getState ?? none,
    none
  );
  return { reminder, state };
}

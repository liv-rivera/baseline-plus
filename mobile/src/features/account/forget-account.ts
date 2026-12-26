import * as SecureStore from 'expo-secure-store';

import { phoneFiles } from '@/features/check-in/phone-files';
import { setUpSeenKey } from '@/features/devices/set-up-card';
import { plansOnPhone } from '@/features/events/plans-on-phone';
import { healthNoteKey } from '@/features/health/health-provider';
import { seenPatternsKey } from '@/features/progress/seen-patterns';
import { reminderNoteKey } from '@/features/reminder/phone';

/**
 * Clears what this phone kept for an account that no longer exists: its notes in the Keychain,
 * which outlives the app, its event plans, and its check-ins, sent or not.
 */
export async function forgetAccount(userId: string) {
  for (const key of [healthNoteKey(userId), seenPatternsKey(userId), reminderNoteKey(userId), setUpSeenKey(userId)])
    await SecureStore.deleteItemAsync(key).catch(() => {});
  plansOnPhone.write(userId, null);
  const files = phoneFiles(userId);
  for (const clear of [() => files.writeUnsent(null), () => files.writeCopy(null)]) {
    try {
      clear();
    } catch {
      // The account is already gone, so a file that can't be deleted must not stop the rest.
    }
  }
}

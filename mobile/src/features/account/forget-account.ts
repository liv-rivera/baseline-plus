import * as SecureStore from 'expo-secure-store';

import { healthNoteKey } from '@/features/health/health-provider';
import { seenPatternsKey } from '@/features/progress/seen-patterns';

/** Clears what this phone noted for an account that no longer exists. The Keychain outlives the app. */
export async function forgetAccount(userId: string) {
  for (const key of [healthNoteKey(userId), seenPatternsKey(userId)])
    await SecureStore.deleteItemAsync(key).catch(() => {});
}
